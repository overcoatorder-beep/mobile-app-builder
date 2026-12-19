import { expect, test } from "bun:test";

import { videoPlatform } from "./links";

test("YouTube and TikTok links are recognised however they are pasted", () => {
  expect(videoPlatform("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe("youtube");
  expect(videoPlatform("  youtu.be/dQw4w9WgXcQ ")).toBe("youtube");
  expect(videoPlatform("https://m.youtube.com/shorts/abc123")).toBe("youtube");
  expect(videoPlatform("https://vm.tiktok.com/ZMabc123/")).toBe("tiktok");
  expect(videoPlatform("https://www.tiktok.com/@amara.moves/video/7300000000")).toBe("tiktok");
});

test("other sites, bare domains and plain words are refused", () => {
  expect(videoPlatform("https://vimeo.com/12345")).toBeNull();
  expect(videoPlatform("youtube.com")).toBeNull();
  expect(videoPlatform("skate video")).toBeNull();
  expect(videoPlatform("https://notyoutube.com/watch?v=1")).toBeNull();
});
