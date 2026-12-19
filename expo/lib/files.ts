/** The largest video the cloud takes. */
export const MAX_VIDEO_BYTES = 500 * 1024 * 1024;

/** "clip-01.mp4" reads as "clip-01". */
export function videoTitle(name: string): string {
  const title = name.replace(/\.[a-z0-9]{2,5}$/i, "").trim();
  return (title || "Video").slice(0, 120);
}

/** "12.4 MB", "830 KB". */
export function fileSize(bytes: number): string {
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024 / 1024).toFixed(1)} GB`;
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
