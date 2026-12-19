import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { FlatList, Pressable, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Filmstrip } from "@/components/Filmstrip";
import { EmptyState, HeaderActions } from "@/components/native";
import { PrimaryButton } from "@/components/PrimaryButton";
import { useToast, useToastClearance } from "@/components/ui/Toast";
import { clipAt, type Project, timecode, totalDuration } from "@/lib/editor";
import { READABLE_WIDTH } from "@/lib/layout";
import { sourceById } from "@/lib/library";
import { edited, useProjects } from "@/lib/store";
import { symbolProps } from "@/lib/symbols";
import { mono, space, useThemeColors } from "@/lib/theme";

const BAR = 54 + space.inset;

export default function ProjectsScreen() {
  const { projects, clearExamples } = useProjects();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const c = useThemeColors();
  const toast = useToast();
  const { width: windowWidth } = useWindowDimensions();
  const width = Math.min(windowWidth, READABLE_WIDTH);
  useToastClearance(BAR);

  const sorted = [...projects].sort((a, b) => b.updatedAt - a.updatedAt);
  const latest = sorted[0];
  const rest = sorted.slice(1);
  const hasExamples = projects.some((p) => p.example);

  const open = (project: Project) => router.push(`/editor/${project.id}`);

  const header = latest ? (
    <View>
      <Latest project={latest} width={width} onPress={() => open(latest)} />
      {rest.length > 0 || hasExamples ? (
        <View className="mt-group min-h-[44px] flex-row items-center justify-between px-margin">
          <Text className="text-[22px] font-bold text-foreground">{rest.length > 0 ? "Earlier" : "Examples"}</Text>
          {hasExamples ? (
            <Pressable
              accessibilityRole="button"
              className="min-h-[44px] justify-center active:opacity-60"
              onPress={() => {
                const restore = clearExamples();
                toast.show({ message: "Examples cleared", action: { label: "Undo", onPress: restore } });
              }}
            >
              <Text className="text-[15px] text-muted-foreground">Clear examples</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  ) : undefined;

  return (
    <View className="flex-1 bg-background">
      <HeaderActions actions={[{ label: "Cloud videos", icon: "icloud.and.arrow.up", onPress: () => router.push("/cloud") }]} />
      <FlatList
        data={rest}
        keyExtractor={(p) => p.id}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{
          width: "100%",
          maxWidth: READABLE_WIDTH,
          alignSelf: "center",
          flexGrow: 1,
          paddingBottom: insets.bottom + BAR + space.group,
        }}
        ListHeaderComponent={header}
        ListEmptyComponent={
          latest ? undefined : (
            <View className="flex-1 justify-center px-margin">
              <EmptyState
                title="No videos yet"
                description="Find a clip or bring your own, and your cut will wait for you here."
                action={{ label: "New video", onPress: () => router.push("/import") }}
              />
            </View>
          )
        }
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${item.name}, ${timecode(totalDuration(item.clips))}`}
            onPress={() => open(item)}
            className="px-margin py-item active:opacity-70"
          >
            <Filmstrip clips={item.clips} width={width - space.margin * 2} height={56} />
            <View className="mt-stack flex-row items-baseline justify-between gap-item">
              <Text className="flex-1 text-[17px] font-semibold text-foreground">{item.name}</Text>
              <Text style={{ fontFamily: mono, fontVariant: ["tabular-nums"] }} className="text-[13px] text-foreground">
                {timecode(totalDuration(item.clips))}
              </Text>
            </View>
            <Text className="text-[13px] text-muted-foreground">
              {edited(item.updatedAt)}
              {item.example ? " (example)" : ""}
            </Text>
          </Pressable>
        )}
      />

      {latest ? (
        <View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, bottom: 0 }}>
          <LinearGradient
            pointerEvents="none"
            colors={["transparent", c.background]}
            style={{ height: space.group }}
          />
          <View className="bg-background px-margin" style={{ paddingBottom: insets.bottom + space.inset }}>
            <PrimaryButton
              label="New video"
              icon="plus"
              onPress={() => router.push("/import")}
              className="w-full max-w-[600px] self-center"
            />
          </View>
        </View>
      ) : null}
    </View>
  );
}

/** The cut you were last in, as its own frame, bleeding to the screen's edges. */
function Latest({ project, width, onPress }: { project: Project; width: number; onPress: () => void }) {
  const c = useThemeColors();
  const total = totalDuration(project.clips);
  const at = Math.min(project.playhead, total);
  const hit = clipAt(project.clips, at);
  const frame = hit ? sourceById(hit.clip.sourceId)?.frame : undefined;
  const height = Math.round(Math.min(width * 1.05, 440));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Continue ${project.name} at ${timecode(at)}`}
      onPress={onPress}
      className="active:opacity-90"
    >
      <View style={{ height }} className="bg-secondary">
        {frame ? <Image source={frame} style={{ width: "100%", height }} contentFit="cover" contentPosition="center" transition={200} /> : null}
        <LinearGradient
          pointerEvents="none"
          colors={["transparent", "rgba(11,12,14,0.7)", c.background]}
          locations={[0, 0.6, 1]}
          style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: height * 0.62 }}
        />
      </View>
      <View className="-mt-hero flex-row items-end gap-item px-margin">
        <View className="flex-1 gap-inline">
          <Text className="text-[28px] font-extrabold leading-[34px] tracking-tight text-foreground">{project.name}</Text>
          <View className="flex-row items-baseline gap-stack">
            <Text style={{ fontFamily: mono, fontVariant: ["tabular-nums"] }} className="text-[17px] text-primary">
              {timecode(at)}
            </Text>
            <Text style={{ fontFamily: mono, fontVariant: ["tabular-nums"] }} className="text-[13px] text-foreground/80">
              of {timecode(total)}
            </Text>
          </View>
        </View>
        <View className="h-[56px] w-[56px] items-center justify-center rounded-full bg-primary">
          <SymbolView {...symbolProps("play.fill")} size={26} tintColor={c.primaryForeground} />
        </View>
      </View>
      <View className="mt-inset px-margin">
        <Filmstrip clips={project.clips} width={width - space.margin * 2} height={44} />
        <Text className="mt-stack text-[13px] text-muted-foreground">
          {edited(project.updatedAt)}
          {project.example ? " (example)" : ""}
        </Text>
      </View>
    </Pressable>
  );
}
