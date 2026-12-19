import { z } from "zod/v4";

/** The largest video the cloud library takes, matching the storage bucket's own limit. */
export const MAX_VIDEO_BYTES = 500 * 1024 * 1024;

export const VideoOrigin = z.enum(["youtube", "tiktok", "device"]);

export const Video = z.object({
  id: z.uuid(),
  title: z.string(),
  origin: VideoOrigin,
  sourceUrl: z.string().nullable(),
  sizeBytes: z.number(),
  durationSeconds: z.number(),
  createdAt: z.iso.datetime({ offset: true }),
});

export const VIDEO_COLUMNS = "id, title, origin, source_url, size_bytes, duration_seconds, created_at" as const;

export function toVideo(row: {
  id: string;
  title: string;
  origin: string;
  source_url: string | null;
  size_bytes: number;
  duration_seconds: number;
  created_at: string;
}): z.input<typeof Video> {
  return {
    id: row.id,
    title: row.title,
    origin: row.origin === "youtube" || row.origin === "tiktok" ? row.origin : "device",
    sourceUrl: row.source_url,
    sizeBytes: Number(row.size_bytes),
    durationSeconds: Number(row.duration_seconds),
    createdAt: new Date(row.created_at).toISOString(),
  };
}

/** The file ending a stored video gets, from its type. */
export function videoExtension(contentType: string): string {
  const sub = contentType.split("/")[1]?.split(";")[0]?.toLowerCase() ?? "";
  if (sub === "quicktime") return "mov";
  if (sub === "x-matroska") return "mkv";
  return /^[a-z0-9]{2,5}$/.test(sub) ? sub : "mp4";
}
