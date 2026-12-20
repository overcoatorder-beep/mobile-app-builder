import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod/v4";

import type { Database } from "@/integrations/supabase/types";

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
  /** A picture of the video, readable for a week; null when it has none. */
  thumbnailUrl: z.string().nullable(),
  createdAt: z.iso.datetime({ offset: true }),
});

export const VIDEO_COLUMNS = "id, title, origin, source_url, size_bytes, duration_seconds, thumbnail_path, created_at" as const;

export interface VideoRow {
  id: string;
  title: string;
  origin: string;
  source_url: string | null;
  size_bytes: number;
  duration_seconds: number;
  thumbnail_path: string | null;
  created_at: string;
}

const THUMBNAIL_SECONDS = 7 * 24 * 60 * 60;

function toVideo(row: VideoRow, thumbnailUrl: string | null): z.input<typeof Video> {
  return {
    id: row.id,
    title: row.title,
    origin: row.origin === "youtube" || row.origin === "tiktok" ? row.origin : "device",
    sourceUrl: row.source_url,
    sizeBytes: Number(row.size_bytes),
    durationSeconds: Number(row.duration_seconds),
    thumbnailUrl,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

/** Rows as the phone reads them, each with a link to its picture that the caller is allowed to open. */
export async function toVideos(
  supabase: SupabaseClient<Database>,
  rows: readonly VideoRow[],
): Promise<z.input<typeof Video>[]> {
  const paths = rows.flatMap((row) => (row.thumbnail_path ? [row.thumbnail_path] : []));
  const links = new Map<string, string>();
  if (paths.length > 0) {
    const signed = await supabase.storage.from("videos").createSignedUrls(paths, THUMBNAIL_SECONDS);
    for (const item of signed.data ?? []) {
      if (item.path && item.signedUrl && !item.error) links.set(item.path, item.signedUrl);
    }
  }
  return rows.map((row) => toVideo(row, (row.thumbnail_path && links.get(row.thumbnail_path)) || null));
}

/** The file ending a stored video gets, from its type. */
export function videoExtension(contentType: string): string {
  const sub = contentType.split("/")[1]?.split(";")[0]?.toLowerCase() ?? "";
  if (sub === "quicktime") return "mov";
  if (sub === "x-matroska") return "mkv";
  return /^[a-z0-9]{2,5}$/.test(sub) ? sub : "mp4";
}
