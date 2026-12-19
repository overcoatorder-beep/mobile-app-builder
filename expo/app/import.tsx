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
import { originLabel, type Source, sources } from "@/lib/library";
import { videoPlatform } from "@/lib/links";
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
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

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

  const findLink = () => {
    const platform = videoPlatform(link);
    setFound(null);
    if (!platform) {
      setLinkError("That doesn't look like a YouTube or TikTok video link.");
      return;
    }
    setLinkError(null);
    setLooking(true);
    timer.current = setTimeout(() => {
      setLooking(false);
      setFound(sources.find((s) => s.origin === platform) ?? null);
    }, 700);
  };

  const note =
    mode === "search"
      ? "Example results. Searching YouTube and TikTok isn't connected yet."
      : mode === "device"
        ? "Example clips. Choosing from your phone's library isn't connected yet."
        : found
          ? "Example match. Fetching the real video from a link isn't connected yet."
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
            onSubmitEditing={findLink}
            accessibilityLabel="Video link"
          />
          {linkError ? <Text className="text-[15px] text-destructive">{linkError}</Text> : null}
          <PrimaryButton label="Find video" onPress={findLink} disabled={link.trim().length === 0 || looking} />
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
            accessibilityLabel={`${item.title}, ${item.creator}, ${timecode(item.duration)}`}
            style={{ width }}
            className="gap-stack active:opacity-70"
            onPress={() => router.push({ pathname: "/clip/[id]", params: project ? { id: item.id, project } : { id: item.id } })}
          >
            <View className="overflow-hidden rounded-card border-hairline border-foreground/10 bg-secondary">
              <Image source={item.frame} style={{ width: "100%", aspectRatio: 9 / 16 }} contentFit="cover" transition={200} />
              <View className="absolute bottom-stack right-stack rounded-[6px] bg-background/80 px-[6px] py-[2px]">
                <Text style={{ fontFamily: mono, fontVariant: ["tabular-nums"] }} className="text-[13px] text-foreground">
                  {timecode(item.duration)}
                </Text>
              </View>
            </View>
            <View>
              <Text className="text-[15px] font-semibold text-foreground">{item.title}</Text>
              <Text className="text-[13px] text-muted-foreground">
                {item.origin === "device" ? originLabel.device : `${item.creator} on ${originLabel[item.origin]}`}
              </Text>
            </View>
          </Pressable>
        )}
      />
    </KeyboardAvoidingView>
  );
}
