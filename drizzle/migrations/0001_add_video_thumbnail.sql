ALTER TABLE public.videos ADD COLUMN thumbnail_path text;
CREATE INDEX videos_user_source_idx ON public.videos (user_id, source_url) WHERE source_url IS NOT NULL;