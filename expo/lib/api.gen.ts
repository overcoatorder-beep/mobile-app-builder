// lovable-skill: expo-backend-api@14. Generated from src/routes/api/public/ by `bun run gen:api`; do not edit.
import { api, setTokenProvider } from "./lovable-api";
import { getAccessToken } from "./api-auth";

export { ApiError } from "./lovable-api";

setTokenProvider(getAccessToken);

// An enum value in a response that this build was not generated with reaches screens as this literal.
export const UNKNOWN_ENUM_VALUE = "__unknown__";

interface EnumShape {
  enum?: unknown[];
  props?: Record<string, EnumShape>;
  items?: EnumShape;
  anyOf?: Record<string, EnumShape>;
}

function _knownEnums(value: unknown, shape: EnumShape): unknown {
  if (shape.enum) return shape.enum.includes(value) ? value : UNKNOWN_ENUM_VALUE;
  if (shape.anyOf) {
    const branch = shape.anyOf[value === null ? "null" : Array.isArray(value) ? "array" : typeof value];
    return branch ? _knownEnums(value, branch) : value;
  }
  if (Array.isArray(value)) {
    const items = shape.items;
    return items ? value.map((item) => _knownEnums(item, items)) : value;
  }
  if (value !== null && typeof value === "object" && shape.props) {
    const record = value as Record<string, unknown>;
    for (const [key, prop] of Object.entries(shape.props)) {
      if (Object.prototype.hasOwnProperty.call(record, key)) record[key] = _knownEnums(record[key], prop);
    }
  }
  return value;
}

export interface CreateVideoUploadInput {
  title: string;
  origin?: "youtube" | "tiktok" | "device";
  sourceUrl?: string;
  contentType: string;
  sizeBytes: number;
  durationSeconds?: number;
}
export interface CreateVideoUploadOutput {
  video: {
    id: string;
    title: string;
    origin: "youtube" | "tiktok" | "device" | "__unknown__";
    sourceUrl: string | null;
    sizeBytes: number;
    durationSeconds: number;
    thumbnailUrl: string | null;
    createdAt: string;
  };
  uploadUrl: string;
  contentType: string;
}
/** Reserves a place for a video and returns where to send its file. */
export function createVideoUpload(input: CreateVideoUploadInput): Promise<CreateVideoUploadOutput> {
  return api.post<CreateVideoUploadOutput>(`/api/public/videos`, input).then((data) => _knownEnums(data, {"props":{"video":{"props":{"origin":{"enum":["youtube","tiktok","device"]}}}}}) as CreateVideoUploadOutput);
}

export interface DeleteVideoInput {
  id: string;
}
export interface DeleteVideoOutput {
  id: string;
}
/** Removes a video and its file from the cloud. */
export function deleteVideo(input: DeleteVideoInput): Promise<DeleteVideoOutput> {
  const { id, ...rest } = input;
  return api.delete<DeleteVideoOutput>(`/api/public/videos/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface FinishVideoUploadInput {
  id: string;
}
export interface FinishVideoUploadOutput {
  id: string;
  title: string;
  origin: "youtube" | "tiktok" | "device" | "__unknown__";
  sourceUrl: string | null;
  sizeBytes: number;
  durationSeconds: number;
  thumbnailUrl: string | null;
  createdAt: string;
}
/** Marks a video as saved once its file has arrived. */
export function finishVideoUpload(input: FinishVideoUploadInput): Promise<FinishVideoUploadOutput> {
  const { id, ...rest } = input;
  return api.patch<FinishVideoUploadOutput>(`/api/public/videos/${encodeURIComponent(String(id))}`, rest).then((data) => _knownEnums(data, {"props":{"origin":{"enum":["youtube","tiktok","device"]}}}) as FinishVideoUploadOutput);
}

export interface GetVideoPlaybackInput {
  id: string;
}
export interface GetVideoPlaybackOutput {
  url: string;
  expiresAt: string;
}
/** A short-lived link the signed-in person can play one of their cloud videos from. */
export function getVideoPlayback(input: GetVideoPlaybackInput): Promise<GetVideoPlaybackOutput> {
  const { id, ...rest } = input;
  return api.get<GetVideoPlaybackOutput>(`/api/public/videos/${encodeURIComponent(String(id))}/playback` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface ImportVideoLinkInput {
  url: string;
}
export interface ImportVideoLinkOutput {
  id: string;
  title: string;
  origin: "youtube" | "tiktok" | "device" | "__unknown__";
  sourceUrl: string | null;
  sizeBytes: number;
  durationSeconds: number;
  thumbnailUrl: string | null;
  createdAt: string;
}
/** Fetches the video behind a YouTube or TikTok link into the signed-in person's cloud videos. */
export function importVideoLink(input: ImportVideoLinkInput): Promise<ImportVideoLinkOutput> {
  return api.post<ImportVideoLinkOutput>(`/api/public/videos/import`, input).then((data) => _knownEnums(data, {"props":{"origin":{"enum":["youtube","tiktok","device"]}}}) as ImportVideoLinkOutput);
}

export interface ListVideosInput {
  before?: string;
}
export interface ListVideosOutput {
  videos: {
    id: string;
    title: string;
    origin: "youtube" | "tiktok" | "device" | "__unknown__";
    sourceUrl: string | null;
    sizeBytes: number;
    durationSeconds: number;
    thumbnailUrl: string | null;
    createdAt: string;
  }[];
  more: boolean;
}
/** The signed-in person's videos saved in the cloud, newest first. */
export function listVideos(input: ListVideosInput = {}): Promise<ListVideosOutput> {
  return api.get<ListVideosOutput>(`/api/public/videos` + "?input=" + encodeURIComponent(JSON.stringify(input))).then((data) => _knownEnums(data, {"props":{"videos":{"items":{"props":{"origin":{"enum":["youtube","tiktok","device"]}}}}}}) as ListVideosOutput);
}
