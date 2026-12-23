<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->
- The root TanStack Start app is only the phone app's backend on Lovable Cloud; shared data and server work go through routes under `src/routes/api/public/` that the phone calls, never direct table access from phone code. Why: installed phone builds keep calling the routes they shipped with.
- Cloud videos live in the private `videos` storage bucket under `<user id>/`, with one row each in `public.videos`; the phone gets a signed upload URL from `createVideoUpload` and never writes storage or tables itself. Why: per-user privacy is enforced by RLS, and installed builds only depend on the API operations.
- Videos from YouTube and TikTok links are fetched on the server by `importVideoLink` through SocialKit (`SOCIALKIT_ACCESS_KEY`) and streamed into the caller's `videos` folder; the phone only sends the link and plays the result through `getVideoPlayback`. Why: the access key stays off the phone and each fetch costs credits.
