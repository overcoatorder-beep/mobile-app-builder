// The cut itself: pure rules for a project's clips, with no React or device code, so they can be tested.

export type FilterId = "none" | "warm" | "cool" | "dusk" | "fade" | "noir";
export type TransitionId = "none" | "fade" | "slide" | "zoom";

export interface Clip {
  id: string;
  sourceId: string;
  /** Seconds into the source where this piece begins. */
  start: number;
  /** Seconds this piece runs on the timeline. */
  duration: number;
  filter: FilterId;
  /** How this clip hands over to the next one. */
  transition: TransitionId;
}

export interface TextItem {
  id: string;
  text: string;
  /** Seconds on the timeline. */
  at: number;
  duration: number;
}

export interface Project {
  id: string;
  name: string;
  clips: Clip[];
  texts: TextItem[];
  musicId: string | null;
  /** Where the person left the playhead, in seconds. */
  playhead: number;
  updatedAt: number;
  example?: boolean;
}

/** The shortest piece a split or trim may leave behind. */
export const MIN_CLIP = 0.5;

export function totalDuration(clips: readonly Clip[]): number {
  return clips.reduce((sum, clip) => sum + clip.duration, 0);
}

export interface ClipHit {
  index: number;
  clip: Clip;
  /** Timeline second where the clip begins. */
  begins: number;
}

/** The clip under a timeline second; the last clip owns the very end. */
export function clipAt(clips: readonly Clip[], time: number): ClipHit | null {
  let begins = 0;
  for (let index = 0; index < clips.length; index++) {
    const clip = clips[index];
    const last = index === clips.length - 1;
    if (time < begins + clip.duration || last) return { index, clip, begins };
    begins += clip.duration;
  }
  return null;
}

/** Cuts the clip under `time` in two. Null when either piece would be shorter than MIN_CLIP. */
export function splitAt(clips: readonly Clip[], time: number, newId: string): Clip[] | null {
  const hit = clipAt(clips, time);
  if (!hit) return null;
  const into = time - hit.begins;
  if (into < MIN_CLIP || hit.clip.duration - into < MIN_CLIP) return null;
  const first: Clip = { ...hit.clip, duration: into, transition: "none" };
  const second: Clip = { ...hit.clip, id: newId, start: hit.clip.start + into, duration: hit.clip.duration - into };
  return [...clips.slice(0, hit.index), first, second, ...clips.slice(hit.index + 1)];
}

/** Drops everything in the clip under `time` that comes before it. */
export function trimStart(clips: readonly Clip[], time: number): Clip[] | null {
  const hit = clipAt(clips, time);
  if (!hit) return null;
  const into = time - hit.begins;
  if (into <= 0 || hit.clip.duration - into < MIN_CLIP) return null;
  return clips.map((clip, i) =>
    i === hit.index ? { ...clip, start: clip.start + into, duration: clip.duration - into } : clip,
  );
}

/** Drops everything in the clip under `time` that comes after it. */
export function trimEnd(clips: readonly Clip[], time: number): Clip[] | null {
  const hit = clipAt(clips, time);
  if (!hit) return null;
  const into = time - hit.begins;
  if (into < MIN_CLIP || into >= hit.clip.duration) return null;
  return clips.map((clip, i) => (i === hit.index ? { ...clip, duration: into } : clip));
}

/** 0:07.5 — minutes, seconds and tenths, the way an editor reads it. */
export function timecode(seconds: number): string {
  const tenths = Math.max(0, Math.round(seconds * 10));
  const m = Math.floor(tenths / 600);
  const s = Math.floor((tenths % 600) / 10);
  return `${m}:${String(s).padStart(2, "0")}.${tenths % 10}`;
}

export function newId(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}
