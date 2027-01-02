# LyricsType

A responsive, music-based typing practice app with a cloud-connected account dashboard, private multiplayer racing and an optional Groq coach. The original instrumental and original practice passages support English, Telugu, Hindi, Tamil and Spanish.

## Getting started

```sh
npm ci
npm run dev
npm run typecheck
npm test
npm run test:server-runtime
npm run build
```

Guest practice remains usable without any secrets or external services. For local cloud development, run Vercel's local API environment and configure a **development** Neon branch. The Vite dev server alone serves only the frontend.

## Architecture

- React/Vite/TypeScript; original audio and practice passages, four solo typing modes, Unicode-aware metrics, local keyboard sounds, custom authorized YouTube tracks/LRC, themes, history and favorites.
- Neon Managed Better Auth provides email/password login, persistent sessions and email-code password recovery. Existing Supabase identities cannot be transferred from the paused project; users register in the new provider.
- A same-origin Vercel Node.js API verifies signed Neon JWTs against the branch-specific JWKS, issuer and audience. Database queries are parameterized and account-scoped. The runtime role has read/write permissions only on the dedicated app schema, not the managed auth schema.
- Account sessions, preferences, profile and favorites synchronize through the API. Guest history is kept separate. Offline account changes retry on reconnect. Custom practice tracks/lyrics stay on the device.
- Private multiplayer rooms support up to eight real players, a server-defined countdown, shared original practice passage, server-calculated standings and completion times. Updates are polled about every 1.2 seconds while a room is open (not WebSocket push). This is a casual race, not a tamper-proof competition.
- The Groq API is called from the server for an authenticated account's saved session. Results are validated and cached. There is a per-account and global rate limit; if Groq is unavailable, the app labels its local coaching fallback honestly.

## Configuration

Provision a dedicated Neon project, enable Managed Better Auth, register the site's origin as a trusted domain, and run `database/neon.sql` followed by `database/002_coach_rate_limits.sql` on development and production using the database owner. Provision a restricted read/write runtime role on the `lyrictype` schema.

Configure the following Vercel environment variables for the intended environment:

| Variable | Visibility |
|---|---|
| VITE_NEON_AUTH_URL | Public Auth URL |
| NEON_AUTH_BASE_URL | Server Auth URL |
| NEON_AUTH_JWKS_URL | Server JWKS URL |
| DATABASE_URL | Server-only pooled database connection string |
| GROQ_API_KEY | Sensitive server-only secret |
| GROQ_MODEL | Optional model override; defaults to openai/gpt-oss-20b |

Keep secrets out of Vite-prefixed variables, Git and logs. Use separate development credentials and Auth branch. The old Supabase folder is retained as historical documentation only; it is not used at runtime.

With the default Neon email configuration, registration does not require email verification. For wider public traffic, configure a production SMTP sender and verification requirements (with corresponding verification UI) and monitor hosting and provider quotas. Do not assume password-reset delivery works without verifying an actual mailbox.

## Tests

```sh
npm run typecheck
npm test
npm run test:server-runtime
npm run build
# In a separate terminal, or a single shell with preview running in background:
npm run preview -- --port 4173
npm run test:smoke
```

The native server runtime test compiles the Vercel handler to JavaScript and imports it in Node (without a Vite/Vitest resolver), then checks controlled HTTP 503 and 401 responses with no database configuration or authorization. The automated suite also validates real JWT signatures, account isolation, race access/capacity/expiry, and simulated Groq success/failure.

The guest smoke test covers catalog filters, audio playback, a completed session, stats, local preferences, mobile layout and an already-cached offline visit. Set BASE_URL to an accessible deployment for browser testing.

For cloud acceptance testing, run `BASE_URL=https://your-deployment.example REQUIRE_GROQ=1 node scripts/cloud-smoke.mjs`. This creates two explicitly named disposable test accounts, signs in on another browser context, and completes a real race. Do not run it against an occupied production database without permission to create test accounts.

## Offline, music and privacy

After the first successful online visit, the service worker caches the application shell, route bundles and original backing track. Guest practice and the local coach do not require cloud services; online authentication, multiplayer, history sync, Groq and YouTube playback do. Browser data may be cleared by the device and should not be treated as a backup. Custom media or text must be supplied or authorized by the user; no automatic commercial lyric scraping is provided.
