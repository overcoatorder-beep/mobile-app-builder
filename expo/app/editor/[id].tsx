import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { type AndroidSymbol, type SFSymbol, SymbolView } from "expo-symbols";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  type LayoutChangeEvent,
  Platform,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ClipFrames } from "@/components/Filmstrip";
import { ClipVideo } from "@/components/ClipVideo";
import { EmptyState } from "@/components/native";
import { PrimaryButton } from "@/components/PrimaryButton";
import { Input } from "@/components/ui/Input";
import { useToast, useToastClearance } from "@/components/ui/Toast";
import { clipAt, newId, type Project, splitAt, timecode, totalDuration, trimEnd, trimStart, voiceAt } from "@/lib/editor";
import { impact, tick } from "@/lib/haptics";
import { filters, music, sourceById, transitions } from "@/lib/library";
import { useProjects } from "@/lib/store";
import { symbolProps } from "@/lib/symbols";
import { mono, space, track, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { Audio } from "@/lib/voice";

/** Points of timeline per second of video. */
const PX = 44;
const CLIP_HEIGHT = 56;
const TOOLBAR = 72;

type Panel = "text" | "music" | "voice" | "filter" | "transition" | null;

export default function EditorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { projects, update } = useProjects();
  const router = useRouter();
  const project = projects.find((p) => p.id === id);

  if (!project) {
    return (
      <View className="flex-1 justify-center bg-background px-margin">
        <EmptyState title="This project is gone" action={{ label: "Back to projects", onPress: () => router.dismissTo("/") }} />
      </View>
    );
  }
  return <Editor project={project} update={update} />;
}

function Editor({
  project,
  update,
}: {
  project: Project;
  update: (id: string, change: (p: Project) => Project) => void;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const c = useThemeColors();
  const toast = useToast();
  const { width } = useWindowDimensions();
  useToastClearance(TOOLBAR);

  const total = totalDuration(project.clips);
  const [time, setTime] = useState(() => Math.min(project.playhead, total));
  const [playing, setPlaying] = useState(false);
  const [panel, setPanel] = useState<Panel>(null);
  const [draft, setDraft] = useState("");
  const [history, setHistory] = useState<Project[]>([]);
  const [stage, setStage] = useState({ width: 0, height: 0 });

  const scroll = useRef<ScrollViewInstance>(null);
  const timeRef = useRef(time);
  const playingRef = useRef(false);
  playingRef.current = playing;

  const seek = useCallback((to: number) => {
    timeRef.current = to;
    setTime(to);
    scroll.current?.scrollTo({ x: to * PX, animated: false });
  }, []);

  // Playback moves the strip under the fixed playhead.
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let last = Date.now();
    const step = () => {
      const now = Date.now();
      const next = Math.min(total, timeRef.current + (now - last) / 1000);
      last = now;
      timeRef.current = next;
      setTime(next);
      scroll.current?.scrollTo({ x: next * PX, animated: false });
      if (next >= total) {
        setPlaying(false);
        return;
      }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [playing, total]);

  // The voice under the playhead speaks while the video plays, from the matching point in its sound file.
  const voices = project.voices;
  useEffect(() => {
    const audio = Audio;
    if (!playing || !audio || !voices?.length) return;
    let current: { id: string; player: ReturnType<typeof audio.createAudioPlayer> } | null = null;
    const stop = () => {
      if (!current) return;
      try {
        current.player.pause();
        current.player.remove();
      } catch {}
      current = null;
    };
    const sync = () => {
      const voice = voiceAt(voices, timeRef.current);
      if (voice?.id === current?.id) return;
      stop();
      if (!voice) return;
      try {
        const player = audio.createAudioPlayer(voice.uri);
        current = { id: voice.id, player };
        player
          .seekTo(Math.max(0, timeRef.current - voice.at))
          .catch(() => {})
          .finally(() => {
            if (current?.player === player) player.play();
          });
      } catch {}
    };
    sync();
    const timer = setInterval(sync, 100);
    return () => {
      clearInterval(timer);
      stop();
    };
  }, [playing, voices]);

  // The playhead is kept with the project, so the cut reopens where it was left.
  const projectId = project.id;
  useEffect(() => {
    if (playing) return;
    const timer = setTimeout(() => update(projectId, (p) => (p.playhead === time ? p : { ...p, playhead: time })), 400);
    return () => clearTimeout(timer);
  }, [time, playing, projectId, update]);

  const change = (next: (p: Project) => Project) => {
    setHistory((h) => [...h.slice(-30), project]);
    update(project.id, (p) => ({ ...next(p), updatedAt: Date.now() }));
  };

  const undo = () => {
    const before = history[history.length - 1];
    if (!before) return;
    setHistory((h) => h.slice(0, -1));
    update(project.id, () => ({ ...before, updatedAt: Date.now() }));
    const end = totalDuration(before.clips);
    if (timeRef.current > end) seek(end);
    tick();
  };

  const hit = clipAt(project.clips, time);
  const source = hit ? sourceById(hit.clip.sourceId) : undefined;
  const wash = filters.find((f) => f.id === hit?.clip.filter)?.wash ?? "transparent";
  const shownText = project.texts.find((t) => time >= t.at && time < t.at + t.duration);
  const shownVoice = voiceAt(project.voices ?? [], time);
  const addVoice = () => {
    setPlaying(false);
    router.push({ pathname: "/voice", params: { project: project.id, at: String(Math.round(time * 10) / 10) } });
  };
  const song = music.find((m) => m.id === project.musicId);
  const isLast = hit ? hit.index === project.clips.length - 1 : true;

  const refuse = (message: string) => toast.show({ message });

  const split = () => {
    const clips = splitAt(project.clips, time, newId());
    if (!clips) return refuse("Move further into the clip to split it");
    impact();
    change((p) => ({ ...p, clips }));
  };
  const trim = (side: "start" | "end") => {
    const clips = side === "start" ? trimStart(project.clips, time) : trimEnd(project.clips, time);
    if (!clips) return refuse("Move further into the clip to trim it");
    impact();
    change((p) => ({ ...p, clips }));
    if (side === "start" && hit) seek(hit.begins);
  };
  const removeClip = () => {
    if (!hit || project.clips.length < 2) return refuse("A video needs at least one clip");
    impact();
    const clips = project.clips.filter((clip) => clip.id !== hit.clip.id);
    change((p) => ({ ...p, clips }));
    seek(Math.min(hit.begins, totalDuration(clips)));
  };
  const addText = () => {
    const text = draft.trim();
    if (!text) return;
    change((p) => ({ ...p, texts: [...p.texts, { id: newId(), text, at: time, duration: Math.min(3, Math.max(1, total - time)) }] }));
    setDraft("");
    setPanel(null);
  };

  const toggle = (which: Exclude<Panel, null>) => {
    setPlaying(false);
    setPanel((open) => (open === which ? null : which));
  };

  const onStage = (e: LayoutChangeEvent) => {
    const { width: w, height: h } = e.nativeEvent.layout;
    setStage({ width: w, height: h });
  };
  const frameHeight = Math.max(0, Math.min(stage.height, (stage.width * 16) / 9));
  const side = width / 2;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <StatusBar style="light" />
      <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
        <View className="min-h-[48px] flex-row items-center px-stack">
          <IconButton icon="chevron.left" label="Back to projects" onPress={() => router.back()} />
          <Text numberOfLines={1} className="flex-1 px-stack text-center text-[17px] font-semibold text-foreground">
            {project.name}
          </Text>
          <IconButton icon="arrow.uturn.backward" label="Undo" onPress={undo} disabled={history.length === 0} />
        </View>

        <View className="flex-1 items-center justify-center px-margin py-stack" onLayout={onStage}>
          {frameHeight > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={playing ? "Pause" : "Play"}
              onPress={() => setPlaying((p) => !p)}
              style={{ height: frameHeight, aspectRatio: 9 / 16 }}
              className="overflow-hidden rounded-card border-hairline border-foreground/10 bg-secondary"
            >
              {source?.videoId && hit ? (
                <ClipVideo key={source.videoId} source={source} at={hit.clip.start + Math.max(0, time - hit.begins)} playing={playing} />
              ) : source?.frame ? (
                <Image source={source.frame} style={{ width: "100%", height: "100%" }} contentFit="cover" />
              ) : null}
              <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: wash }} />
              {shownText ? (
                <View pointerEvents="none" className="absolute inset-x-inset bottom-group items-center">
                  <Text
                    className="text-center text-[22px] font-extrabold text-foreground"
                    style={{ textShadowColor: "rgba(0,0,0,0.75)", textShadowRadius: 6, textShadowOffset: { width: 0, height: 1 } }}
                  >
                    {shownText.text}
                  </Text>
                </View>
              ) : null}
            </Pressable>
          ) : null}
        </View>

        <View className="flex-row items-center px-margin">
          <View className="flex-1 flex-row items-baseline gap-stack">
            <Text style={{ fontFamily: mono, fontVariant: ["tabular-nums"] }} className="text-[17px] text-foreground">
              {timecode(time)}
            </Text>
            <Text style={{ fontFamily: mono, fontVariant: ["tabular-nums"] }} className="text-[13px] text-muted-foreground">
              {timecode(total)}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={playing ? "Pause" : "Play"}
            onPress={() => {
              if (!playing && timeRef.current >= total) seek(0);
              setPlaying((p) => !p);
            }}
            className="h-[48px] w-[48px] items-center justify-center rounded-full bg-foreground active:opacity-80"
          >
            <SymbolView {...symbolProps(playing ? "pause.fill" : "play.fill")} size={24} tintColor={c.background} />
          </Pressable>
          <View className="flex-1 items-end">
            <Text className="text-[13px] text-muted-foreground">9:16</Text>
          </View>
        </View>

        <View className="mt-item">
          <ScrollView
            ref={scroll}
            horizontal
            showsHorizontalScrollIndicator={false}
            scrollEventThrottle={16}
            contentOffset={{ x: time * PX, y: 0 }}
            onLayout={() => scroll.current?.scrollTo({ x: timeRef.current * PX, animated: false })}
            onScrollBeginDrag={() => setPlaying(false)}
            onScroll={(e) => {
              if (playingRef.current) return;
              const next = Math.max(0, Math.min(total, e.nativeEvent.contentOffset.x / PX));
              timeRef.current = next;
              setTime(next);
            }}
            contentContainerStyle={{ paddingHorizontal: side }}
            accessibilityLabel="Timeline"
          >
            <View style={{ width: total * PX }} className="gap-inline">
              <View className="flex-row">
                {project.clips.map((clip, i) => {
                  const selected = hit?.clip.id === clip.id;
                  return (
                    <View
                      key={clip.id}
                      style={{ width: clip.duration * PX, height: CLIP_HEIGHT, paddingRight: i < project.clips.length - 1 ? 2 : 0 }}
                    >
                      <View
                        className={cn("flex-1 overflow-hidden rounded-[6px] border-2", selected ? "border-primary" : "border-transparent")}
                      >
                        <ClipFrames clip={clip} width={clip.duration * PX} height={CLIP_HEIGHT - 4} />
                      </View>
                      {clip.transition !== "none" && i < project.clips.length - 1 ? (
                        <View className="absolute -right-[9px] top-[18px] z-10 h-[20px] w-[20px] items-center justify-center rounded-full bg-foreground">
                          <SymbolView {...symbolProps("arrow.left.arrow.right", { android: "swap_horiz" })} size={12} tintColor={c.background} />
                        </View>
                      ) : null}
                    </View>
                  );
                })}
              </View>
              <View style={{ height: 22 }}>
                {project.texts.map((t) => (
                  <View
                    key={t.id}
                    style={{ position: "absolute", left: t.at * PX, width: t.duration * PX, height: 22, backgroundColor: track.text }}
                    className="justify-center rounded-[6px] px-[6px]"
                  >
                    <Text numberOfLines={1} style={{ color: track.ink }} className="text-[13px] font-semibold">
                      {t.text}
                    </Text>
                  </View>
                ))}
              </View>
              {project.voices?.length ? (
                <View style={{ height: 22 }}>
                  {project.voices.map((v) => (
                    <View
                      key={v.id}
                      style={{ position: "absolute", left: v.at * PX, width: v.duration * PX, height: 22, backgroundColor: track.voice }}
                      className="justify-center rounded-[6px] px-[6px]"
                    >
                      <Text numberOfLines={1} style={{ color: track.ink }} className="text-[13px] font-semibold">
                        {v.text || "Voice"}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}
              <View style={{ height: 22 }}>
                {song ? (
                  <View style={{ height: 22, backgroundColor: track.audio }} className="justify-center rounded-[6px] px-[6px]">
                    <Text numberOfLines={1} style={{ color: track.ink }} className="text-[13px] font-semibold">
                      {song.title}
                    </Text>
                  </View>
                ) : null}
              </View>
            </View>
          </ScrollView>
          <View
            pointerEvents="none"
            style={{ position: "absolute", left: side - 1, top: -6, bottom: -4, width: 2, borderRadius: 1 }}
            className="bg-foreground"
          />
        </View>

        {panel ? (
          <View className="mt-item px-margin">
            {panel === "text" ? (
              shownText ? (
                <View className="flex-row items-center gap-item">
                  <Text numberOfLines={1} className="flex-1 text-[17px] text-foreground">
                    “{shownText.text}”
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    className="min-h-[44px] justify-center rounded-full bg-secondary px-inset active:opacity-70"
                    onPress={() => change((p) => ({ ...p, texts: p.texts.filter((t) => t.id !== shownText.id) }))}
                  >
                    <Text className="text-[15px] font-medium text-destructive">Remove</Text>
                  </Pressable>
                </View>
              ) : (
                <View className="flex-row items-center gap-item">
                  <Input
                    autoFocus
                    value={draft}
                    onChangeText={setDraft}
                    placeholder={`Text at ${timecode(time)}`}
                    returnKeyType="done"
                    onSubmitEditing={addText}
                    className="flex-1"
                    accessibilityLabel="Text to add"
                  />
                  <PrimaryButton label="Add" onPress={addText} disabled={draft.trim().length === 0} className="min-h-[44px]" />
                </View>
              )
            ) : null}
            {panel === "voice" ? (
              <View className="flex-row items-center gap-item">
                <Text numberOfLines={1} className="flex-1 text-[17px] text-foreground">
                  {shownVoice ? `“${shownVoice.text || "Voice"}”` : `No voice at ${timecode(time)}`}
                </Text>
                {shownVoice ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Remove voice"
                    className="min-h-[44px] justify-center rounded-full bg-secondary px-inset active:opacity-70"
                    onPress={() => change((p) => ({ ...p, voices: (p.voices ?? []).filter((v) => v.id !== shownVoice.id) }))}
                  >
                    <Text className="text-[15px] font-medium text-destructive">Remove</Text>
                  </Pressable>
                ) : null}
                <PrimaryButton label="New voice" onPress={addVoice} className="min-h-[44px]" />
              </View>
            ) : null}
            {panel === "music" ? (
              <Chips
                options={[{ id: "", label: "No music" }, ...music.map((m) => ({ id: m.id, label: m.title }))]}
                selected={project.musicId ?? ""}
                onSelect={(value) => change((p) => ({ ...p, musicId: value || null }))}
              />
            ) : null}
            {panel === "filter" && hit ? (
              <Chips
                options={filters}
                selected={hit.clip.filter}
                onSelect={(value) =>
                  change((p) => ({ ...p, clips: p.clips.map((clip) => (clip.id === hit.clip.id ? { ...clip, filter: value } : clip)) }))
                }
              />
            ) : null}
            {panel === "transition" && hit ? (
              isLast ? (
                <Text className="min-h-[44px] text-[15px] text-muted-foreground">
                  Transitions sit between two clips. Move to a clip that has one after it.
                </Text>
              ) : (
                <Chips
                  options={transitions}
                  selected={hit.clip.transition}
                  onSelect={(value) =>
                    change((p) => ({
                      ...p,
                      clips: p.clips.map((clip) => (clip.id === hit.clip.id ? { ...clip, transition: value } : clip)),
                    }))
                  }
                />
              )
            ) : null}
          </View>
        ) : null}

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          style={{ flexGrow: 0, marginTop: space.item }}
          contentContainerStyle={{ paddingHorizontal: space.item, paddingBottom: insets.bottom + space.stack }}
        >
          <Tool icon="plus" label="Add clip" onPress={() => router.push({ pathname: "/import", params: { project: project.id } })} />
          <Tool icon="scissors" label="Split" onPress={split} />
          <Tool icon="arrow.right.to.line" android="first_page" label="Trim start" onPress={() => trim("start")} />
          <Tool icon="arrow.left.to.line" android="last_page" label="Trim end" onPress={() => trim("end")} />
          <Tool icon="textformat" android="title" label="Text" active={panel === "text"} onPress={() => toggle("text")} />
          <Tool
            icon="waveform"
            android="graphic_eq"
            label="AI voice"
            active={panel === "voice"}
            onPress={() => (project.voices?.length ? toggle("voice") : addVoice())}
          />
          <Tool icon="music.note" label="Music" active={panel === "music"} onPress={() => toggle("music")} />
          <Tool icon="camera.filters" android="filter_vintage" label="Filter" active={panel === "filter"} onPress={() => toggle("filter")} />
          <Tool icon="arrow.left.arrow.right" android="swap_horiz" label="Transition" active={panel === "transition"} onPress={() => toggle("transition")} />
          <Tool icon="trash" label="Delete" onPress={removeClip} />
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

function IconButton({ icon, label, onPress, disabled }: { icon: SFSymbol; label: string; onPress: () => void; disabled?: boolean }) {
  const c = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      className={cn("h-[44px] w-[44px] items-center justify-center rounded-full active:bg-secondary", disabled && "opacity-30")}
    >
      <SymbolView {...symbolProps(icon)} size={22} tintColor={c.foreground} />
    </Pressable>
  );
}

function Tool({
  icon,
  android,
  label,
  onPress,
  active,
}: {
  icon: SFSymbol;
  android?: AndroidSymbol;
  label: string;
  onPress: () => void;
  active?: boolean;
}) {
  const c = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      className="min-h-[56px] min-w-[68px] items-center justify-center gap-inline rounded-control px-stack active:bg-secondary"
    >
      <SymbolView {...symbolProps(icon, android ? { android } : {})} size={24} tintColor={active ? c.primary : c.foreground} />
      <Text className={cn("text-[13px]", active ? "font-semibold text-primary" : "text-foreground")}>{label}</Text>
    </Pressable>
  );
}

function Chips<T extends string>({
  options,
  selected,
  onSelect,
}: {
  options: readonly { id: T; label: string }[];
  selected: T;
  onSelect: (id: T) => void;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginHorizontal: -space.margin }} contentContainerStyle={{ paddingHorizontal: space.margin, gap: space.stack }}>
      {options.map((o) => {
        const on = o.id === selected;
        return (
          <Pressable
            key={o.id}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => {
              tick();
              onSelect(o.id);
            }}
            className={cn("min-h-[44px] justify-center rounded-full px-inset active:opacity-70", on ? "bg-primary" : "bg-secondary")}
          >
            <Text className={cn("text-[15px] font-medium", on ? "text-primary-foreground" : "text-foreground")}>{o.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
