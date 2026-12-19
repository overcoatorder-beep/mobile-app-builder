import { expect, test } from "bun:test";

import { type Clip, clipAt, splitAt, timecode, totalDuration, trimEnd, trimStart } from "./editor";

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
