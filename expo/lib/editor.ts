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

/** A spoken line placed on the timeline. */
export interface VoiceItem {
  id: string;
  /** What the voice says. */
  text: string;
  /** Where the sound file is kept on this phone. */
  uri: string;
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
  /** Missing in projects saved before voices existed. */
  voices?: VoiceItem[];
  /** A voice script typed but not yet turned into a voice. */
  voiceDraft?: string;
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

/** Frames in a second of the cut; the playhead rests on whole frames. */
export const FPS = 30;

/** 0:07:15 — minutes, seconds and frames. */
export function frameTimecode(seconds: number): string {
  const frames = Math.max(0, Math.round(seconds * FPS));
  const m = Math.floor(frames / (60 * FPS));
  const s = Math.floor(frames / FPS) % 60;
  return `${m}:${String(s).padStart(2, "0")}:${String(frames % FPS).padStart(2, "0")}`;
}

/** The playhead moved by whole frames, kept inside the cut. */
export function stepFrames(time: number, frames: number, total: number): number {
  const last = Math.floor(total * FPS + 1e-6);
  const next = Math.round(time * FPS) + frames;
  if (next > last) return total;
  return Math.max(0, next) / FPS;
}

/** Timeline seconds where one clip hands over to the next. */
export function cuts(clips: readonly Clip[]): number[] {
  const out: number[] = [];
  let at = 0;
  for (let i = 0; i < clips.length - 1; i++) {
    at += clips[i].duration;
    out.push(at);
  }
  return out;
}

/** Whether moving the playhead from one second to another passes over a cut. */
export function crossesCut(clips: readonly Clip[], from: number, to: number): boolean {
  return cuts(clips).some((cut) => (from < cut && to >= cut) || (from >= cut && to < cut));
}

/** The cut closest to `time`, when one lies within `within` seconds. */
export function nearestCut(clips: readonly Clip[], time: number, within: number): number | null {
  let found: number | null = null;
  for (const cut of cuts(clips)) {
    if (Math.abs(cut - time) <= within && (found === null || Math.abs(cut - time) < Math.abs(found - time))) found = cut;
  }
  return found;
}

/** Where a dragged playhead rests: on a cut when it is within half a frame of one, otherwise on the nearest whole frame. */
export function scrubTime(clips: readonly Clip[], raw: number, total: number): number {
  const time = Math.max(0, Math.min(total, raw));
  if (total - time < 0.5 / FPS) return total;
  return nearestCut(clips, time, 0.5 / FPS) ?? Math.min(total, Math.round(time * FPS) / FPS);
}

/** The text shown at a timeline second. */
export function textAt(texts: readonly TextItem[], time: number): TextItem | null {
  return texts.find((t) => time >= t.at && time < t.at + t.duration) ?? null;
}

/** The voice speaking at a timeline second; the one that started last wins when two overlap. */
export function voiceAt(voices: readonly VoiceItem[], time: number): VoiceItem | null {
  let found: VoiceItem | null = null;
  for (const voice of voices) {
    if (time >= voice.at && time < voice.at + voice.duration && (!found || voice.at >= found.at)) found = voice;
  }
  return found;
}

/** Roughly how long a script takes to say, for when the sound file can't tell us: 2.5 words a second, at least one second. */
export function speechSeconds(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round((words / 2.5) * 10) / 10);
}

export function newId(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}
