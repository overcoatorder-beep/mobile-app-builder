// What a clip is made from, and how a cloud video becomes one. Pure, so the rules can be tested.
import type { Platform } from "./links";

export interface Source {
  id: string;
  title: string;
  /** Empty when the video's maker isn't known. */
  creator: string;
  origin: Platform | "device";
  /** Seconds. */
  duration: number;
  /** A picture of the clip: a bundled example, the cloud video's picture, or none. */
  frame: number | { uri: string; cacheKey: string } | null;
  /** The cloud video this clip plays from; missing for the example pictures. */
  videoId?: string;
}

/** Just the fields of a cloud video a clip is made from. */
export interface CloudVideoLike {
  id: string;
  title: string;
  origin: string;
  durationSeconds: number;
  thumbnailUrl: string | null;
}

/** A cloud video as a clip the editor can use. A video that doesn't say how long it runs gets ten seconds. */
export function cloudSource(video: CloudVideoLike): Source {
  return {
    id: `cloud-${video.id}`,
    title: video.title,
    creator: "",
    origin: video.origin === "youtube" || video.origin === "tiktok" ? video.origin : "device",
    duration: video.durationSeconds > 0 ? video.durationSeconds : 10,
    frame: video.thumbnailUrl ? { uri: video.thumbnailUrl, cacheKey: `thumb-${video.id}` } : null,
    videoId: video.id,
  };
}

export const originLabel: Record<Source["origin"], string> = { youtube: "YouTube", tiktok: "TikTok", device: "This phone" };

/** "Tokyo Bites on YouTube", "From TikTok", "This phone". */
export function sourceByline(source: Source): string {
  if (source.videoId && source.origin === "device") return "From your cloud";
  if (source.origin === "device") return originLabel.device;
  return source.creator ? `${source.creator} on ${originLabel[source.origin]}` : `From ${originLabel[source.origin]}`;
}
