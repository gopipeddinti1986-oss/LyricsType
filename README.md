# LyricsType — Music-based typing practice

Practice typing with synchronized text, original instrumental demos, and authorized YouTube video links. This is the React / Vite / TypeScript frontend for LyricsType.

## Current release scope

- Guest practice: original instrumental demos with English, Telugu, Hindi, Tamil and Spanish text.
- Catalog: search, language/difficulty/genre filters, favorites, recent practice, user-provided YouTube link and practice text/LRC.
- Typing: normal, rhythm, challenge and practice modes; Unicode grapheme comparison, live WPM, accuracy, errors, corrections and progression.
- Lyrics Studio: timestamp alignment, LRC and text parsing, local editing.
- Results: measured WPM samples, session history, per-character errors, coaching fallback and locally stored preferences.
- Theme: Deep Purple and Lavender Light, plus alternate palettes.
- Cloud authentication and session persistence code requires an active, configured Supabase database and verified policies. Live multiplayer remains gated until actual backend race services are implemented and tested. No fake opponents or leaderboard values.
- Groq requests use the Supabase Edge Function; a browser-accessible Groq secret is prohibited. Local coaching remains usable without the cloud.

Only submit media and lyrics/text you have permission to use. The bundled demo music is an original instrumental; timed original practice passages are not sung lyric transcriptions. There is no automatic scraping or redistribution of external lyrics.

## Development

```sh
npm ci
npm run dev
npm run typecheck
npm test
npm run build
```

Browser smoke test:

```sh
npx playwright install chromium
npm run preview -- --port 4173
npm run test:smoke
```

Set `BASE_URL` to test another accessible guest deployment.

## Cloud configuration

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (publishable or legacy anon key) in Vercel only once the LyricsType database is active and its schema/RLS have been audited. Do not use a service-role, secret, or Groq key in the Vite client. Configure `GROQ_API_KEY` directly in the Supabase Edge Function secret manager and deploy `supabase/functions/groq-coach`. Configure auth callback and password recovery URLs for the intended deployment.

The existing Supabase project was paused at this audit, and restoration was blocked by the active free-project quota. Do not pause or modify unrelated projects without explicit approval. The SQL migration in the repository is an existing baseline, not evidence that the production schema is initialized or secure.

## Release gate

Guest preview may be deployed independently. Full release requires live signup, confirmation and password reset, private account data, session sync, secure RLS, genuine multiplayer room/race flows, server-side validation, Groq function verification, and successful browser tests against the intended production environment.

## Offline use

After the first successful online visit, the service worker caches the application shell, route bundles, and original demo audio. Local practice, settings, history, and coaching do not require a cloud database. YouTube playback still requires internet access. Browser storage is device-local, can be cleared by the browser, and is not a substitute for cloud backup.
