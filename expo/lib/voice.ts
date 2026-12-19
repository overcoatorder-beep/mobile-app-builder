// The AI voice's device parts: copying the script, choosing the downloaded sound file, keeping it and playing it.
// Each native part is optional, so an app installed before they were added still opens.
import { requireOptionalNativeModule } from "expo";
import type * as AudioModule from "expo-audio";
import type * as ClipboardModule from "expo-clipboard";
import type * as PickerModule from "expo-document-picker";
import { File, Paths } from "expo-file-system";
import { Platform } from "react-native";

import { speechSeconds } from "./editor";

const web = Platform.OS === "web";

export const Audio: typeof AudioModule | null = web || requireOptionalNativeModule("ExpoAudio") ? require("expo-audio") : null;
export const Clipboard: typeof ClipboardModule | null =
  web || requireOptionalNativeModule("ExpoClipboard") ? require("expo-clipboard") : null;
export const Picker: typeof PickerModule | null =
  web || requireOptionalNativeModule("ExpoDocumentPicker") ? require("expo-document-picker") : null;

/** Where the voice is made until the app has its own access to it. */
export const SPEECHMA_URL = "https://speechma.com/swedish";

/** Lets the person choose the sound file they downloaded. Null when they back out. */
export async function chooseVoiceFile(): Promise<{ uri: string; name: string } | null> {
  if (!Picker) return null;
  const result = await Picker.getDocumentAsync({ type: "audio/*", copyToCacheDirectory: true, multiple: false });
  const asset = result.canceled ? undefined : result.assets[0];
  return asset ? { uri: asset.uri, name: asset.name } : null;
}

/** Moves a chosen file into the app's own storage, so the project still has it after the phone clears its cache. */
export function keepVoiceFile(uri: string, id: string): string {
  if (web) return uri;
  try {
    const kept = new File(Paths.document, `voice-${id}.mp3`);
    new File(uri).copy(kept);
    return kept.uri;
  } catch {
    return uri;
  }
}

/** How long the sound file runs; a guess from the script when the file won't say. */
export async function voiceSeconds(uri: string, text: string): Promise<number> {
  const guess = speechSeconds(text);
  if (!Audio) return guess;
  try {
    const player = Audio.createAudioPlayer(uri);
    for (let tries = 0; tries < 30 && !(player.isLoaded && player.duration > 0); tries++) {
      await new Promise<void>((done) => setTimeout(() => done(), 100));
    }
    const seconds = player.isLoaded && Number.isFinite(player.duration) && player.duration > 0 ? player.duration : guess;
    player.remove();
    return Math.round(seconds * 10) / 10;
  } catch {
    return guess;
  }
}
