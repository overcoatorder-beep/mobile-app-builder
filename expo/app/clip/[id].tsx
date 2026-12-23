import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ScrollView, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ClipVideo } from "@/components/ClipVideo";
import { EmptyState } from "@/components/native";
import { PrimaryButton } from "@/components/PrimaryButton";
import { timecode } from "@/lib/editor";
import { success } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { sourceById, sourceByline } from "@/lib/library";
import { useProjects } from "@/lib/store";
import { mono, space } from "@/lib/theme";

export default function ClipPreviewScreen() {
  const { id, project: projectId } = useLocalSearchParams<{ id: string; project?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const { projects, create, addClip } = useProjects();
  const source = sourceById(id);
  const target = projectId ? projects.find((p) => p.id === projectId) : undefined;

  if (!source) {
    return (
      <View className="flex-1 justify-center bg-background px-margin">
        <EmptyState title="This clip is no longer available" action={{ label: "Back", onPress: () => router.back() }} />
      </View>
    );
  }

  const frameHeight = Math.round(Math.min(windowHeight * 0.52, 520));

  const add = () => {
    success();
    if (target) {
      addClip(target.id, source.id);
      router.dismissTo(`/editor/${target.id}`);
      return;
    }
    const created = create(source.id);
    router.dismissTo("/");
    router.push(`/editor/${created}`);
  };

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ ...readable, paddingHorizontal: space.margin, paddingTop: space.stack, paddingBottom: space.group }}
      >
        <View
          style={{ height: frameHeight, aspectRatio: 9 / 16 }}
          className="self-center overflow-hidden rounded-hero border-hairline border-foreground/10 bg-secondary"
        >
          {source.videoId ? (
            <ClipVideo source={source} controls />
          ) : source.frame ? (
            <Image source={source.frame} style={{ width: "100%", height: "100%" }} contentFit="cover" transition={200} />
          ) : null}
        </View>
        <View className="mt-group flex-row items-baseline justify-between gap-item">
          <Text className="flex-1 text-[22px] font-bold text-foreground">{source.title}</Text>
          <Text style={{ fontFamily: mono, fontVariant: ["tabular-nums"] }} className="text-[17px] text-foreground">
            {timecode(source.duration)}
          </Text>
        </View>
        <Text className="mt-inline text-[15px] text-muted-foreground">
          {sourceByline(source)}
        </Text>
        {source.origin === "device" ? null : (
          <Text className="mt-item text-[13px] text-muted-foreground">
            Only add videos you made or have permission to use.
          </Text>
        )}
      </ScrollView>
      <View className="px-margin pt-item" style={{ paddingBottom: insets.bottom + space.inset }}>
        <PrimaryButton
          label={target ? `Add to ${target.name}` : "Start editing"}
          onPress={add}
          className="w-full max-w-[600px] self-center"
        />
      </View>
    </View>
  );
}
