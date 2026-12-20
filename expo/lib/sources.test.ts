import { expect, test } from "bun:test";

import { cloudSource, sourceByline } from "./sources";

test("a video fetched from a link becomes a clip of its real length that plays from the cloud", () => {
  const clip = cloudSource({ id: "abc", title: "Me at the zoo", origin: "youtube", durationSeconds: 19, thumbnailUrl: "https://x/y.jpg" });
  expect(clip.id).toBe("cloud-abc");
  expect(clip.videoId).toBe("abc");
  expect(clip.duration).toBe(19);
  expect(clip.origin).toBe("youtube");
  expect(sourceByline(clip)).toBe("From YouTube");
});

test("a cloud video that doesn't say how long it runs still makes a usable clip", () => {
  const clip = cloudSource({ id: "abc", title: "Clip", origin: "device", durationSeconds: 0, thumbnailUrl: null });
  expect(clip.duration).toBe(10);
  expect(clip.frame).toBeNull();
  expect(sourceByline(clip)).toBe("From your cloud");
});
