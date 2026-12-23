import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SegmentedControl } from "@/components/native";
import { PrimaryButton } from "@/components/PrimaryButton";
import { Input } from "@/components/ui/Input";
import { timecode } from "@/lib/editor";
import { useColumns } from "@/lib/layout";
import { ApiError, importVideoLink } from "@/lib/api.gen";
import { cloudSource, type Source, sourceByline, sources } from "@/lib/library";
import { videoPlatform } from "@/lib/links";
import { isBackendAvailable } from "@/lib/lovable-api";
import { useProjects } from "@/lib/store";
import { useSession } from "@/lib/supabase-auth";
import { mono, space } from "@/lib/theme";
import { cn } from "@/lib/utils";

type Mode = "search" | "link" | "device";
type Where = "all" | "youtube" | "tiktok";

const wheres: { label: string; value: Where }[] = [
  { label: "All", value: "all" },
  { label: "YouTube", value: "youtube" },
  { label: "TikTok", value: "tiktok" },
];

export default function ImportScreen() {
  const { project } = useLocalSearchParams<{ project?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { columns, width } = useColumns(150);

  const [mode, setMode] = useState<Mode>("search");
  const [query, setQuery] = useState("");
  const [where, setWhere] = useState<Where>("all");
  const [link, setLink] = useState("");
  const [linkError, setLinkError] = useState<string | null>(null);
  const [looking, setLooking] = useState(false);
  const [found, setFound] = useState<Source | null>(null);
  const { keepSource } = useProjects();
  const { session } = useSession();
  const alive = useRef(true);
  useEffect(() => () => void (alive.current = false), []);

  const words = query.trim().toLowerCase();
  const data =
    mode === "search"
      ? sources.filter(
          (s) =>
            s.origin !== "device" &&
            (where === "all" || s.origin === where) &&
            (!words || `${s.title} ${s.creator}`.toLowerCase().includes(words)),
        )
      : mode === "device"
        ? sources.filter((s) => s.origin === "device")
        : found
          ? [found]
          : [];

  const findLink = async () => {
    if (looking) return;
    setFound(null);
    if (!videoPlatform(link)) {
      setLinkError("That doesn't look like a YouTube or TikTok video link.");
      return;
    }
    if (!isBackendAvailable()) {
      setLinkError("Fetching videos isn't reachable in this preview.");
      return;
    }
    setLinkError(null);
    setLooking(true);
    try {
      const source = cloudSource(await importVideoLink({ url: link.trim() }));
      keepSource(source);
      if (alive.current) setFound(source);
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 0;
      if (alive.current) {
        setLinkError(
          status === 404
            ? "That video isn't available. It may be private, removed or still live."
            : status === 413
              ? "That video is too large to fetch."
              : status === 429
                ? "You've fetched a lot of videos this hour. Try again a little later."
                : status === 401
                  ? "Sign in to your cloud first, then try again."
                  : "The video couldn't be fetched. Try again.",
        );
      }
    } finally {
      if (alive.current) setLooking(false);
    }
  };

  const note =
    mode === "search"
      ? "Example results. Searching YouTube and TikTok isn't connected yet."
      : mode === "device"
        ? "Example clips. Choosing from your phone's library isn't connected yet."
        : found
          ? "Saved to your cloud. Only add videos you made or have permission to use."
          : null;

  const header = (
    <View className="gap-inset pb-inset pt-stack">
      <SegmentedControl
        options={[
          { label: "Search", value: "search" },
          { label: "Paste link", value: "link" },
          { label: "My phone", value: "device" },
        ]}
        value={mode}
        onChange={setMode}
      />
      {mode === "search" ? (
        <View className="gap-item">
          <Input
            value={query}
            onChangeText={setQuery}
            placeholder="Search videos"
            returnKeyType="search"
            autoCorrect={false}
            accessibilityLabel="Search videos"
          />
          <View className="flex-row gap-stack">
            {wheres.map((w) => {
              const selected = w.value === where;
              return (
                <Pressable
                  key={w.value}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => setWhere(w.value)}
                  className={cn(
                    "min-h-[44px] justify-center rounded-full px-inset active:opacity-70",
                    selected ? "bg-foreground" : "bg-secondary",
                  )}
                >
                  <Text className={cn("text-[15px] font-medium", selected ? "text-background" : "text-foreground")}>
                    {w.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}
      {mode === "link" ? (
        <View className="gap-item">
          <Input
            value={link}
            onChangeText={(text) => {
              setLink(text);
              setLinkError(null);
            }}
            placeholder="youtube.com/… or tiktok.com/…"
            keyboardType="url"
            textContentType="URL"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="go"
            onSubmitEditing={() => void (session && findLink())}
            accessibilityLabel="Video link"
          />
          {linkError ? <Text className="text-[15px] text-destructive">{linkError}</Text> : null}
          {session ? (
            <PrimaryButton
              label={looking ? "Fetching the video…" : "Find video"}
              onPress={() => void findLink()}
              disabled={link.trim().length === 0 || looking}
            />
          ) : (
            <View className="gap-stack">
              <Text className="text-[15px] text-muted-foreground">
                Videos fetched from a link are saved to your private cloud, so sign in first.
              </Text>
              <PrimaryButton label="Sign in to your cloud" onPress={() => router.push("/cloud")} />
            </View>
          )}
          {looking ? (
            <View style={{ width, aspectRatio: 9 / 16 }} className="rounded-card bg-muted" accessibilityLabel="Looking for the video" />
          ) : null}
        </View>
      ) : null}
      {note ? <Text className="text-[13px] text-muted-foreground">{note}</Text> : null}
    </View>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <FlatList
        key={columns}
        className="bg-background"
        data={data}
        keyExtractor={(s) => s.id}
        numColumns={columns}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        columnWrapperStyle={columns > 1 ? { gap: space.item } : undefined}
        contentContainerStyle={{
          paddingHorizontal: space.margin,
          paddingBottom: insets.bottom + space.group,
          gap: space.inset,
        }}
        ListHeaderComponent={header}
        ListEmptyComponent={
          mode === "search" ? (
            <Text className="pt-group text-center text-[17px] text-muted-foreground">
              No videos match “{query.trim()}”.
            </Text>
          ) : undefined
        }
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${item.title}, ${sourceByline(item)}, ${timecode(item.duration)}`}
            style={{ width }}
            className="gap-stack active:opacity-70"
            onPress={() => router.push({ pathname: "/clip/[id]", params: project ? { id: item.id, project } : { id: item.id } })}
          >
            <View className="overflow-hidden rounded-card border-hairline border-foreground/10 bg-secondary">
              <Image source={item.frame ?? undefined} style={{ width: "100%", aspectRatio: 9 / 16 }} contentFit="cover" transition={200} />
              <View className="absolute bottom-stack right-stack rounded-[6px] bg-background/80 px-[6px] py-[2px]">
                <Text style={{ fontFamily: mono, fontVariant: ["tabular-nums"] }} className="text-[13px] text-foreground">
                  {timecode(item.duration)}
                </Text>
              </View>
            </View>
            <View>
              <Text className="text-[15px] font-semibold text-foreground">{item.title}</Text>
              <Text className="text-[13px] text-muted-foreground">
                {sourceByline(item)}
              </Text>
            </View>
          </Pressable>
        )}
      />
    </KeyboardAvoidingView>
  );
}
