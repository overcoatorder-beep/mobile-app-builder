import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { MAX_VIDEO_BYTES, toVideos, Video, VIDEO_COLUMNS } from "@/lib/api-schemas/video";
import { fetchFromPlatform } from "@/lib/socialkit.server";
import { parseVideoLink } from "@/lib/video-link";

/** How many videos one person may fetch from links in an hour; each fetch is paid for. */
const FETCHES_PER_HOUR = 20;
const MAX_THUMBNAIL_BYTES = 3 * 1024 * 1024;
const THUMBNAIL_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export const Route = createFileRoute("/api/public/videos/import")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "importVideoLink",
        summary: "Fetches the video behind a YouTube or TikTok link into the signed-in person's cloud videos.",
        input: z.object({ url: z.string().trim().min(1).max(500) }),
        output: Video,
        handler: async ({ input, supabase, userId }) => {
          const link = parseVideoLink(input.url);
          if (!link) throw apiError(400, "Not a YouTube or TikTok video link");

          const answer = async (row: Parameters<typeof toVideos>[1][number]) => {
            const [video] = await toVideos(supabase, [row]);
            if (!video) throw apiError(500, "The video could not be read back");
            return video;
          };

          // A link this person already fetched is answered from their cloud, without paying for it again.
          const saved = await supabase
            .from("videos")
            .select(VIDEO_COLUMNS)
            .eq("source_url", link.url)
            .eq("uploaded", true)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();
          if (saved.error) throw saved.error;
          if (saved.data) return answer(saved.data);

          const recent = await supabase
            .from("videos")
            .select("id", { count: "exact", head: true })
            .in("origin", ["youtube", "tiktok"])
            .gte("created_at", new Date(Date.now() - 60 * 60 * 1000).toISOString());
          if (recent.error) throw recent.error;
          if ((recent.count ?? 0) >= FETCHES_PER_HOUR) throw apiError(429, "Too many videos fetched this hour");

          const found = await fetchFromPlatform(link.platform, link.url);
          if (found.sizeBytes > MAX_VIDEO_BYTES) throw apiError(413, "That video is too large");

          const id = crypto.randomUUID();
          const path = `${userId}/${id}.mp4`;
          const stored: string[] = [];
          try {
            const file = await fetch(found.downloadUrl);
            if (!file.ok || !file.body) throw apiError(502, "The video file couldn't be read");

            // The file goes straight through to storage a piece at a time; it is never held whole in memory.
            let size = 0;
            const counted = file.body.pipeThrough(
              new TransformStream<Uint8Array, Uint8Array>({
                transform(chunk, controller) {
                  size += chunk.byteLength;
                  if (size > MAX_VIDEO_BYTES) controller.error(new Error("Video is over the size limit"));
                  else controller.enqueue(chunk);
                },
              }),
            );
            stored.push(path);
            const uploaded = await supabase.storage
              .from("videos")
              .upload(path, counted, { contentType: "video/mp4", duplex: "half" });
            if (uploaded.error) throw uploaded.error;
            if (size === 0) throw apiError(502, "The video file was empty");

            let thumbnailPath: string | null = null;
            if (found.thumbnail) {
              try {
                const picture = await fetch(found.thumbnail);
                const type = (picture.headers.get("content-type") ?? "").split(";")[0]?.trim().toLowerCase() ?? "";
                const ending = THUMBNAIL_TYPES[type];
                const bytes = picture.ok && ending ? await picture.arrayBuffer() : null;
                if (bytes && ending && bytes.byteLength > 0 && bytes.byteLength <= MAX_THUMBNAIL_BYTES) {
                  const picturePath = `${userId}/${id}.${ending}`;
                  const kept = await supabase.storage.from("videos").upload(picturePath, bytes, { contentType: type });
                  if (!kept.error) {
                    thumbnailPath = picturePath;
                    stored.push(picturePath);
                  }
                }
              } catch {
                // A video without its picture is still worth keeping.
              }
            }

            const { data, error } = await supabase
              .from("videos")
              .insert({
                id,
                title: found.title,
                origin: link.platform,
                source_url: link.url,
                storage_path: path,
                thumbnail_path: thumbnailPath,
                content_type: "video/mp4",
                size_bytes: size,
                duration_seconds: found.durationSeconds,
                uploaded: true,
              })
              .select(VIDEO_COLUMNS)
              .single();
            if (error) throw error;
            return answer(data);
          } catch (error) {
            if (stored.length > 0) await supabase.storage.from("videos").remove(stored).catch(() => {});
            throw error;
          }
        },
      }),
    ),
  },
});
