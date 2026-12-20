import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { MAX_VIDEO_BYTES, toVideos, Video, VIDEO_COLUMNS, videoExtension, VideoOrigin } from "@/lib/api-schemas/video";

export const Route = createFileRoute("/api/public/videos")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listVideos",
        summary: "The signed-in person's videos saved in the cloud, newest first.",
        input: z.object({ before: z.iso.datetime({ offset: true }).optional() }),
        output: z.object({ videos: z.array(Video), more: z.boolean() }),
        handler: async ({ input, supabase }) => {
          const page = 50;
          let query = supabase
            .from("videos")
            .select(VIDEO_COLUMNS)
            .eq("uploaded", true)
            .order("created_at", { ascending: false })
            .order("id", { ascending: false })
            .limit(page + 1);
          if (input.before) query = query.lt("created_at", input.before);
          const { data, error } = await query;
          if (error) throw error;
          return { videos: await toVideos(supabase, data.slice(0, page)), more: data.length > page };
        },
      }),
      apiPost({
        name: "createVideoUpload",
        summary: "Reserves a place for a video and returns where to send its file.",
        input: z.object({
          title: z.string().trim().min(1).max(120),
          origin: VideoOrigin.default("device"),
          sourceUrl: z.url().max(500).optional(),
          contentType: z.string().regex(/^video\/[a-z0-9.+-]+$/i).max(60),
          sizeBytes: z.number().int().positive().max(MAX_VIDEO_BYTES),
          durationSeconds: z.number().min(0).max(86_400).default(0),
        }),
        output: z.object({ video: Video, uploadUrl: z.string(), contentType: z.string() }),
        handler: async ({ input, supabase, userId }) => {
          const id = crypto.randomUUID();
          const path = `${userId}/${id}.${videoExtension(input.contentType)}`;
          const signed = await supabase.storage.from("videos").createSignedUploadUrl(path);
          if (signed.error) throw signed.error;
          const { data, error } = await supabase
            .from("videos")
            .insert({
              id,
              title: input.title,
              origin: input.origin,
              source_url: input.sourceUrl ?? null,
              storage_path: path,
              content_type: input.contentType,
              size_bytes: input.sizeBytes,
              duration_seconds: input.durationSeconds,
            })
            .select(VIDEO_COLUMNS)
            .single();
          if (error) throw error;
          const [video] = await toVideos(supabase, [data]);
          if (!video) throw apiError(500, "The video could not be read back");
          return { video, uploadUrl: signed.data.signedUrl, contentType: input.contentType };
        },
      }),
    ),
  },
});
