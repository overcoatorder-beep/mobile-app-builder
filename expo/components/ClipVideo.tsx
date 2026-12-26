// A cloud video playing inside a frame. The player is an optional native part, so an app installed before it was
// added still opens and shows the clip's picture instead.
import { requireOptionalNativeModule } from "expo";
import { Image } from "expo-image";
import type * as VideoModule from "expo-video";
import { useEffect, useState } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";

import { getVideoPlayback } from "@/lib/api.gen";
import type { Source } from "@/lib/sources";

const Video: typeof VideoModule | null =
  Platform.OS === "web" || requireOptionalNativeModule("ExpoVideo") ? require("expo-video") : null;

// Links to a video's file last a few hours; one is reused until shortly before it runs out.
const links = new Map<string, { url: string; until: number }>();

async function playbackUrl(videoId: string): Promise<string> {
  const known = links.get(videoId);
  if (known && known.until - Date.now() > 10 * 60_000) return known.url;
  const fresh = await getVideoPlayback({ id: videoId });
  links.set(videoId, { url: fresh.url, until: new Date(fresh.expiresAt).getTime() });
  return fresh.url;
}

/** Seconds into the video to show, read whenever it changes without drawing the screen again. */
export interface VideoClock {
  get(): number;
  subscribe(listener: () => void): () => void;
}

/** While the playhead is dragged, the video is asked for a new picture at most this often. */
const SEEK_EVERY = 66;

interface Props {
  source: Source;
  /** Where in the video the playhead is. Ignored with `controls`. */
  clock?: VideoClock;
  playing?: boolean;
  /** Shows the phone's own play controls instead of following `at` and `playing`. */
  controls?: boolean;
}

export function ClipVideo({ source, clock, playing = false, controls = false }: Props) {
  const videoId = source.videoId;
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!videoId || !Video) return;
    let stale = false;
    setUrl(null);
    setFailed(false);
    playbackUrl(videoId)
      .then((found) => !stale && setUrl(found))
      .catch(() => !stale && setFailed(true));
    return () => {
      stale = true;
    };
  }, [videoId]);

  const note = !videoId ? null : !Video ? "Update the app to play this video" : failed ? "Sign in to your cloud to play this video" : null;

  return (
    <View style={StyleSheet.absoluteFill}>
      {source.frame ? <Image source={source.frame} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} /> : null}
      {Video && url ? <Player module={Video} url={url} clock={clock} playing={playing} controls={controls} /> : null}
      {note ? (
        <View pointerEvents="none" className="absolute inset-x-stack top-stack rounded-control bg-background/80 px-stack py-inline">
          <Text className="text-center text-[13px] text-foreground">{note}</Text>
        </View>
      ) : null}
    </View>
  );
}

function Player({
  module,
  url,
  clock,
  playing,
  controls,
}: {
  module: typeof VideoModule;
  url: string;
  clock?: VideoClock;
  playing: boolean;
  controls: boolean;
}) {
  const player = module.useVideoPlayer(url);

  // Paused, the picture follows the playhead as it is dragged or stepped. Every move is not sent to the video:
  // it gets the newest position a few times a second, and always the one the playhead stops on.
  useEffect(() => {
    if (controls || playing || !clock) return;
    let sent = 0;
    let waiting: ReturnType<typeof setTimeout> | undefined;
    const show = () => {
      waiting = undefined;
      sent = Date.now();
      try {
        player.currentTime = clock.get();
      } catch {}
    };
    try {
      player.pause();
      // Android draws pictures faster while this is on, and holds playback back.
      player.scrubbingModeOptions = { scrubbingModeEnabled: true };
    } catch {}
    show();
    const stop = clock.subscribe(() => {
      if (waiting) return;
      const wait = SEEK_EVERY - (Date.now() - sent);
      if (wait <= 0) show();
      else waiting = setTimeout(show, wait);
    });
    return () => {
      stop();
      clearTimeout(waiting);
    };
  }, [player, controls, playing, clock]);

  // Playing, the video runs by itself and is pulled back only when it drifts from the timeline.
  useEffect(() => {
    if (controls || !playing || !clock) return;
    try {
      player.scrubbingModeOptions = { scrubbingModeEnabled: false };
      player.currentTime = clock.get();
      player.play();
    } catch {}
    const timer = setInterval(() => {
      try {
        if (Math.abs(player.currentTime - clock.get()) > 0.5) player.currentTime = clock.get();
      } catch {}
    }, 500);
    return () => {
      clearInterval(timer);
      try {
        player.pause();
      } catch {}
    };
  }, [player, controls, playing, clock]);

  return <module.VideoView player={player} style={StyleSheet.absoluteFill} contentFit="cover" nativeControls={controls} />;
}
