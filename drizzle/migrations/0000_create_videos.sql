CREATE TABLE public.videos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  title text NOT NULL,
  origin text NOT NULL DEFAULT 'device',
  source_url text,
  storage_path text NOT NULL UNIQUE,
  content_type text NOT NULL DEFAULT 'video/mp4',
  size_bytes bigint NOT NULL DEFAULT 0,
  duration_seconds numeric NOT NULL DEFAULT 0,
  uploaded boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX videos_user_created_idx ON public.videos (user_id, created_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.videos TO authenticated;
GRANT ALL ON public.videos TO service_role;
ALTER TABLE public.videos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own videos" ON public.videos FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Users add own videos" ON public.videos FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users change own videos" ON public.videos FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users delete own videos" ON public.videos FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

CREATE POLICY "Users read own video files" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'videos' AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY "Users upload own video files" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'videos' AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY "Users delete own video files" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'videos' AND (storage.foldername(name))[1] = (select auth.uid())::text);