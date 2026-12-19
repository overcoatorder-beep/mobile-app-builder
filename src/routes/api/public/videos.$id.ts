import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiError, apiHandlers, apiPatch } from "@/lib/api-route";
import { toVideo, Video, VIDEO_COLUMNS } from "@/lib/api-schemas/video";

export const Route = createFileRoute("/api/public/videos/$id")({
  server: {
    handlers: apiHandlers(
      apiPatch({
        name: "finishVideoUpload",
        summary: "Marks a video as saved once its file has arrived.",
        input: z.object({ id: z.uuid() }),
        output: Video,
        handler: async ({ input, supabase, userId }) => {
          const found = await supabase.from("videos").select("storage_path").eq("id", input.id).single();
          if (found.error) throw found.error;
          const name = found.data.storage_path.split("/").pop() ?? "";
          const files = await supabase.storage.from("videos").list(userId, { search: name, limit: 1 });
          if (files.error) throw files.error;
          const file = files.data.find((f) => f.name === name);
          if (!file) throw apiError(409, "The video file has not arrived yet");
          const size = Number((file.metadata as { size?: number } | null)?.size ?? 0);
          const { data, error } = await supabase
            .from("videos")
            .update(size > 0 ? { uploaded: true, size_bytes: size } : { uploaded: true })
            .eq("id", input.id)
            .select(VIDEO_COLUMNS)
            .single();
          if (error) throw error;
          return toVideo(data);
        },
      }),
      apiDelete({
        name: "deleteVideo",
        summary: "Removes a video and its file from the cloud.",
        input: z.object({ id: z.uuid() }),
        output: z.object({ id: z.uuid() }),
        handler: async ({ input, supabase }) => {
          const found = await supabase.from("videos").select("storage_path").eq("id", input.id).single();
          if (found.error) throw found.error;
          const removed = await supabase.storage.from("videos").remove([found.data.storage_path]);
          if (removed.error) throw removed.error;
          const { error } = await supabase.from("videos").delete().eq("id", input.id);
          if (error) throw error;
          return { id: input.id };
        },
      }),
    ),
  },
});
