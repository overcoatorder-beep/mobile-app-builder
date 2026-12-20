import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers } from "@/lib/api-route";

/** How long a link to a video's file stays readable. */
const PLAY_SECONDS = 6 * 60 * 60;

export const Route = createFileRoute("/api/public/videos/$id/playback")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getVideoPlayback",
        summary: "A short-lived link the signed-in person can play one of their cloud videos from.",
        input: z.object({ id: z.uuid() }),
        output: z.object({ url: z.string(), expiresAt: z.iso.datetime({ offset: true }) }),
        handler: async ({ input, supabase }) => {
          const found = await supabase
            .from("videos")
            .select("storage_path")
            .eq("id", input.id)
            .eq("uploaded", true)
            .maybeSingle();
          if (found.error) throw found.error;
          if (!found.data) throw apiError(404, "Video not found");
          const signed = await supabase.storage.from("videos").createSignedUrl(found.data.storage_path, PLAY_SECONDS);
          if (signed.error) throw signed.error;
          return { url: signed.data.signedUrl, expiresAt: new Date(Date.now() + PLAY_SECONDS * 1000).toISOString() };
        },
      }),
    ),
  },
});
