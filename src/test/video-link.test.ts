import { expect, test } from "vitest";

import { parseVideoLink } from "@/lib/video-link";

test("YouTube and TikTok links are taken, with or without https, and sent on with it", () => {
  expect(parseVideoLink("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toEqual({
    platform: "youtube",
    url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
  });
  expect(parseVideoLink("  youtu.be/dQw4w9WgXcQ ")).toEqual({ platform: "youtube", url: "https://youtu.be/dQw4w9WgXcQ" });
  expect(parseVideoLink("https://vm.tiktok.com/ZMabc123/")).toEqual({
    platform: "tiktok",
    url: "https://vm.tiktok.com/ZMabc123/",
  });
  expect(parseVideoLink("http://www.tiktok.com/@user/video/7522711492140059912")?.platform).toBe("tiktok");
});

test("links to anywhere else are refused, so no other address is ever fetched", () => {
  expect(parseVideoLink("https://example.com/watch?v=1")).toBeNull();
  expect(parseVideoLink("https://youtube.com.evil.io/watch?v=1")).toBeNull();
  expect(parseVideoLink("https://notyoutube.com/watch?v=1")).toBeNull();
  expect(parseVideoLink("youtube.com")).toBeNull();
  expect(parseVideoLink("just some words")).toBeNull();
});
