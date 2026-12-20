// Fetching a video from a YouTube or TikTok link through SocialKit. Server-only: it reads the access key.
import { apiError } from "./api-route";
import type { LinkPlatform } from "./video-link";

/** The quality videos are fetched in. Up to 480p costs 1 credit per started minute; above that, 4. */
const QUALITY = "480p";

export interface FetchedVideo {
  title: string;
  durationSeconds: number;
  thumbnail: string | null;
  /** Where the file can be read for the next hour. */
  downloadUrl: string;
  sizeBytes: number;
}

function httpsUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    return new URL(value).protocol === "https:" ? value : null;
  } catch {
    return null;
  }
}

export async function fetchFromPlatform(platform: LinkPlatform, url: string): Promise<FetchedVideo> {
  const key = process.env["SOCIALKIT_ACCESS_KEY"];
  if (!key) throw apiError(503, "Fetching videos isn't set up");

  let response: Response;
  try {
    response = await fetch(`https://api.socialkit.dev/${platform}/download`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-access-key": key },
      body: JSON.stringify({ url, format: "mp4", quality: QUALITY }),
    });
  } catch {
    throw apiError(502, "The video service didn't answer");
  }

  const body = (await response.json().catch(() => null)) as {
    success?: boolean;
    errorCode?: string;
    data?: Record<string, unknown>;
  } | null;
  const data = body?.data;
  const downloadUrl = httpsUrl(data?.["downloadUrl"]);

  if (!response.ok || !body?.success || !data || !downloadUrl) {
    const code = body?.errorCode ?? "";
    console.error("socialkit download failed", platform, response.status, code);
    if (response.status === 404 || code === "content_unavailable") throw apiError(404, "That video isn't available");
    if (code === "file_too_large") throw apiError(413, "That video is too large");
    if (code === "media_not_ready") throw apiError(404, "That video isn't ready yet");
    if (response.status === 400 || response.status === 422) throw apiError(404, "That video couldn't be read");
    throw apiError(502, "The video couldn't be fetched");
  }

  const seconds = Number(data["durationSeconds"]);
  const size = Number(data["fileSize"]);
  const title = typeof data["title"] === "string" ? data["title"].trim() : "";
  return {
    title: (title || "Video").slice(0, 120),
    durationSeconds: Number.isFinite(seconds) && seconds > 0 ? seconds : 0,
    thumbnail: httpsUrl(data["thumbnail"]),
    downloadUrl,
    sizeBytes: Number.isFinite(size) && size > 0 ? size : 0,
  };
}
