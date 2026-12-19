import { expect, test } from "bun:test";

import { type Clip, clipAt, speechSeconds, splitAt, timecode, totalDuration, trimEnd, trimStart, voiceAt } from "./editor";

const clip = (id: string, duration: number, start = 0): Clip => ({
  id,
  sourceId: "s",
  start,
  duration,
  filter: "none",
  transition: "none",
});

test("splitting keeps the total length and continues the source where the cut fell", () => {
  const out = splitAt([clip("a", 4), clip("b", 6, 2)], 7, "c");
  expect(out?.map((c) => [c.id, c.start, c.duration])).toEqual([
    ["a", 0, 4],
    ["b", 2, 3],
    ["c", 5, 3],
  ]);
  expect(totalDuration(out ?? [])).toBe(10);
});

test("a split that would leave a sliver is refused", () => {
  expect(splitAt([clip("a", 4)], 0.2, "c")).toBeNull();
  expect(splitAt([clip("a", 4)], 3.9, "c")).toBeNull();
});

test("trimming removes only the part before or after the playhead", () => {
  expect(trimStart([clip("a", 4), clip("b", 6, 1)], 6)?.[1]).toMatchObject({ start: 3, duration: 4 });
  expect(trimEnd([clip("a", 4), clip("b", 6, 1)], 6)?.[1]).toMatchObject({ start: 1, duration: 2 });
});

test("the playhead finds the clip beneath it", () => {
  const clips = [clip("a", 4), clip("b", 6)];
  expect(clipAt(clips, 3.9)?.clip.id).toBe("a");
  expect(clipAt(clips, 4)?.clip.id).toBe("b");
  expect(clipAt(clips, 10)?.clip.id).toBe("b");
  expect(clipAt([], 0)).toBeNull();
});

test("timecode reads minutes, seconds and tenths", () => {
  expect(timecode(7.46)).toBe("0:07.5");
  expect(timecode(75)).toBe("1:15.0");
});

test("a voice speaks only between its start and its end, and the later one wins an overlap", () => {
  const voices = [
    { id: "a", text: "hej", uri: "a.mp3", at: 2, duration: 4 },
    { id: "b", text: "då", uri: "b.mp3", at: 5, duration: 2 },
  ];
  expect(voiceAt(voices, 1.9)).toBeNull();
  expect(voiceAt(voices, 2)?.id).toBe("a");
  expect(voiceAt(voices, 5.5)?.id).toBe("b");
  expect(voiceAt(voices, 7)).toBeNull();
});

test("a script's length is guessed at 2.5 words a second and never under a second", () => {
  expect(speechSeconds("ett två tre fyra fem")).toBe(2);
  expect(speechSeconds("hej")).toBe(1);
});
