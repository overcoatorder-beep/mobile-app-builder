import { Image } from "expo-image";
import { memo } from "react";
import { View } from "react-native";

import type { Clip } from "@/lib/editor";
import { sourceById } from "@/lib/library";

const FRAME = 9 / 16;

/** One clip drawn as a run of its own frames, `width` points long. */
export const ClipFrames = memo(function ClipFrames({ clip, width, height }: { clip: Clip; width: number; height: number }) {
  const source = sourceById(clip.sourceId);
  const tile = height * FRAME;
  const count = Math.max(1, Math.ceil(width / tile));
  return (
    <View style={{ width, height, flexDirection: "row", overflow: "hidden" }} className="bg-secondary">
      {source?.frame
        ? Array.from({ length: count }, (_, i) => (
            <Image key={i} source={source.frame ?? undefined} style={{ width: tile, height }} contentFit="cover" />
          ))
        : null}
    </View>
  );
});

/** A whole cut as one strip, each clip taking its share of the width. */
export function Filmstrip({ clips, width, height }: { clips: readonly Clip[]; width: number; height: number }) {
  const total = clips.reduce((sum, c) => sum + c.duration, 0) || 1;
  const gaps = Math.max(0, clips.length - 1) * 2;
  return (
    <View
      style={{ width, height, flexDirection: "row", gap: 2, overflow: "hidden" }}
      className="rounded-control border-hairline border-foreground/10 bg-secondary"
    >
      {clips.map((clip) => (
        <ClipFrames key={clip.id} clip={clip} width={((width - gaps) * clip.duration) / total} height={height} />
      ))}
    </View>
  );
}
