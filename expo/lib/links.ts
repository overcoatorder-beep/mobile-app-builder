export type Platform = "youtube" | "tiktok";

/** Which supported platform a pasted link points at, or null when it is not a video link we take. */
export function videoPlatform(input: string): Platform | null {
  const match = /^(?:https?:\/\/)?([a-z0-9.-]+)(\/\S*)?$/i.exec(input.trim());
  if (!match) return null;
  const host = match[1].toLowerCase().replace(/^(www|m|vm|vt|music)\./, "");
  const path = match[2] ?? "";
  if (path.length < 2) return null;
  if (host === "youtube.com" || host === "youtu.be") return "youtube";
  if (host === "tiktok.com") return "tiktok";
  return null;
}
