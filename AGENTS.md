# Project rules

- The app is a phone app (Expo) under `expo/`; there is no web app. Why: the user asked for an iPhone and Android app.
- Editing rules (split, trim, timecode, link checks) live as pure functions in `expo/lib/editor.ts` and `expo/lib/links.ts`, tested with `bun test` from `expo/`. Why: they must be testable without a device.
- Projects are kept on the phone through `expo/lib/store.tsx` (AsyncStorage) and footage comes from the example library in `expo/lib/library.ts` until cloud storage and real video import are connected. Why: the user asked for demo content first.
- The AI voice is a hand-off: `expo/app/voice.tsx` copies the script, opens Speechma in the system browser and takes the downloaded sound file back through `expo/lib/voice.ts`; never embed or script their page. Why: Speechma's terms forbid framing and automated access outside their API; replace the hand-off with their API once a key exists.
