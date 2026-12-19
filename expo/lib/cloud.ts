// The cloud library's device parts: choosing a video file and sending it to the person's private storage.
import { File } from "expo-file-system";
import { fetch as nativeFetch } from "expo/fetch";
import { Platform } from "react-native";

import { createVideoUpload, deleteVideo, finishVideoUpload, type ListVideosOutput } from "./api.gen";
import { MAX_VIDEO_BYTES, videoTitle } from "./files";
import { Picker } from "./voice";

export type CloudVideo = ListVideosOutput["videos"][number];

export interface PickedVideo {
  uri: string;
  name: string;
  size: number;
  type: string;
}

export class TooLargeError extends Error {}

/** Lets the person choose a video file on this phone. Null when they back out. */
export async function chooseVideoFile(): Promise<PickedVideo | null> {
  if (!Picker) return null;
  const result = await Picker.getDocumentAsync({ type: "video/*", copyToCacheDirectory: true, multiple: false });
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return null;
  const type = asset.mimeType && asset.mimeType.startsWith("video/") ? asset.mimeType : "video/mp4";
  return { uri: asset.uri, name: asset.name, size: asset.size ?? 0, type };
}

async function sendFile(url: string, uri: string, type: string): Promise<void> {
  const init = { method: "PUT", headers: { "Content-Type": type } };
  const response =
    Platform.OS === "web"
      ? await fetch(url, { ...init, body: await (await fetch(uri)).blob() })
      : await nativeFetch(url, { ...init, body: new File(uri) as unknown as Blob });
  if (!response.ok) throw new Error(`Upload failed (${response.status})`);
}

/** Saves a chosen video in the person's cloud library and returns it as the library lists it. */
export async function saveToCloud(
  file: PickedVideo,
  from: { origin?: "youtube" | "tiktok" | "device"; sourceUrl?: string } = {},
): Promise<CloudVideo> {
  if (file.size > MAX_VIDEO_BYTES) throw new TooLargeError("Video is over 500 MB");
  const { video, uploadUrl, contentType } = await createVideoUpload({
    title: videoTitle(file.name),
    origin: from.origin ?? "device",
    ...(from.sourceUrl ? { sourceUrl: from.sourceUrl } : {}),
    contentType: file.type,
    sizeBytes: Math.max(1, file.size),
  });
  try {
    await sendFile(uploadUrl, file.uri, contentType);
    return await finishVideoUpload({ id: video.id });
  } catch (error) {
    await deleteVideo({ id: video.id }).catch(() => {});
    throw error;
  }
}
