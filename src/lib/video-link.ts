// Which platform a pasted video link points at. Pure, so the rule can be tested.

export type LinkPlatform = "youtube" | "tiktok";

export interface VideoLink {
  platform: LinkPlatform;
  /** The link as it is sent on and remembered, always with https:// in front. */
  url: string;
}

/** A YouTube or TikTok video link, or null when the text is anything else. */
export function parseVideoLink(input: string): VideoLink | null {
  const match = /^(?:https?:\/\/)?([a-z0-9.-]+)(\/\S*)$/i.exec(input.trim());
  if (!match) return null;
  const fullHost = (match[1] ?? "").toLowerCase();
  const path = match[2] ?? "";
  if (path.length < 2) return null;
  const host = fullHost.replace(/^(www|m|vm|vt|music)\./, "");
  const platform: LinkPlatform | null =
    host === "youtube.com" || host === "youtu.be" ? "youtube" : host === "tiktok.com" ? "tiktok" : null;
  return platform ? { platform, url: `https://${fullHost}${path}` } : null;
}
