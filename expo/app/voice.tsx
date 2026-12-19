import * as WebBrowser from "expo-web-browser";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { EmptyState } from "@/components/native";
import { PrimaryButton } from "@/components/PrimaryButton";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { newId, timecode } from "@/lib/editor";
import { success } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { useProjects } from "@/lib/store";
import { space } from "@/lib/theme";
import { chooseVoiceFile, Clipboard, keepVoiceFile, Picker, SPEECHMA_URL, voiceSeconds } from "@/lib/voice";

export default function VoiceScreen() {
  const { project: projectId, at } = useLocalSearchParams<{ project: string; at?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { projects, update } = useProjects();
  const project = projects.find((p) => p.id === projectId);

  const [opened, setOpened] = useState(false);
  const [adding, setAdding] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  if (!project) {
    return (
      <View className="flex-1 justify-center bg-background px-margin">
        <EmptyState title="This project is gone" action={{ label: "Back to projects", onPress: () => router.dismissTo("/") }} />
      </View>
    );
  }

  const script = project.voiceDraft ?? "";
  const text = script.trim();
  const start = Math.max(0, Number(at) || 0);

  const openSpeechma = async () => {
    setProblem(null);
    const copied = Clipboard ? await Clipboard.setStringAsync(text).catch(() => false) : false;
    setOpened(true);
    if (!copied) setProblem("Couldn't copy your text. Select and copy it here before pasting it in Speechma.");
    await WebBrowser.openBrowserAsync(SPEECHMA_URL).catch(() =>
      setProblem("Couldn't open Speechma. Check your connection and try again."),
    );
  };

  const addVoice = async () => {
    setProblem(null);
    setAdding(true);
    try {
      const file = await chooseVoiceFile();
      if (!file) return;
      const id = newId();
      const uri = keepVoiceFile(file.uri, id);
      const duration = await voiceSeconds(uri, text);
      update(project.id, (p) => ({
        ...p,
        voices: [...(p.voices ?? []), { id, text, uri, at: start, duration }],
        voiceDraft: "",
        updatedAt: Date.now(),
      }));
      success();
      toast.show({ message: `Voice added at ${timecode(start)}` });
      router.back();
    } catch {
      setProblem("Couldn't add that file. Choose the MP3 you downloaded from Speechma.");
    } finally {
      setAdding(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <View className="flex-1 bg-background">
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={{ ...readable, paddingHorizontal: space.margin, paddingTop: space.stack, paddingBottom: space.group }}
        >
          <Input
            value={script}
            onChangeText={(value) => update(project.id, (p) => ({ ...p, voiceDraft: value }))}
            placeholder="Paste or type what the voice should say"
            multiline
            textAlignVertical="top"
            className="min-h-[180px] text-[17px]"
            accessibilityLabel="Voice script"
          />
          <Text className="mt-stack text-[13px] text-muted-foreground">The voice starts at {timecode(start)} in your video.</Text>

          <View className="mt-group gap-item">
            <Step n="1" text="Your text is copied and Speechma opens in your browser." />
            <Step n="2" text="Paste the text there, pick a voice, generate and download the MP3." />
            <Step n="3" text="Come back here and add the downloaded file to your video." />
          </View>

          {problem ? <Text className="mt-inset text-[15px] text-destructive">{problem}</Text> : null}
          {Picker ? null : (
            <Text className="mt-inset text-[15px] text-muted-foreground">
              Adding a voice file needs the latest version of the app. Update it, then try again.
            </Text>
          )}
        </ScrollView>

        <View className="w-full max-w-[600px] gap-stack self-center px-margin pt-item" style={{ paddingBottom: insets.bottom + space.inset }}>
          {opened ? (
            <>
              <PrimaryButton
                label={adding ? "Adding…" : "Add downloaded voice"}
                icon="waveform"
                onPress={addVoice}
                disabled={adding || !Picker}
              />
              <Button variant="ghost" onPress={openSpeechma} disabled={text.length === 0}>
                Open Speechma again
              </Button>
            </>
          ) : (
            <>
              <PrimaryButton label="Copy text and open Speechma" onPress={openSpeechma} disabled={text.length === 0} />
              <Button variant="ghost" onPress={addVoice} disabled={adding || !Picker}>
                I already have the voice file
              </Button>
            </>
          )}
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

function Step({ n, text }: { n: string; text: string }) {
  return (
    <View className="flex-row gap-item">
      <Text className="w-[20px] text-[15px] font-semibold text-foreground">{n}</Text>
      <Text className="flex-1 text-[15px] text-muted-foreground">{text}</Text>
    </View>
  );
}
