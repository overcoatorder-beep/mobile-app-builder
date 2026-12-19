import { expect, test } from "bun:test";

import { fileSize, videoTitle } from "./files";

test("a video is named after its file, without the ending", () => {
  expect(videoTitle("beach day.mp4")).toBe("beach day");
  expect(videoTitle("clip.final.MOV")).toBe("clip.final");
  expect(videoTitle(".mp4")).toBe("Video");
});

test("file sizes read in the unit that fits", () => {
  expect(fileSize(830 * 1024)).toBe("830 KB");
  expect(fileSize(12.4 * 1024 * 1024)).toBe("12.4 MB");
  expect(fileSize(2 * 1024 * 1024 * 1024)).toBe("2.0 GB");
});
