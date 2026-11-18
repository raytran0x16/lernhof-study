# Lernhof Study (Android + web)

A study app in the style of a driving-licence practice app, for decks made by the `@GenDeck` skill in
a Claude project (deck schema v1). It also reads Lernhof course packs (multiple choice and one-gap
fill-in questions; flashcards and code tasks are skipped).

The same app runs in two places:

- **Web** at <https://lernhof-study.vercel.app>: the owner's library. Sign in with the owner's
  password, import decks there, see the progress made on the phone.
- **Android app**: paired once with the web, it downloads every deck, works fully offline, and sends
  its answers to the server whenever it has a network.

## What it does

- **Library**: import a `.json` file (file picker: Downloads, Drive, …) or paste Claude's ```json block.
  Re-importing the same `deck.id` keeps progress by question id and says what was added, changed, removed.
- **Per deck**: overview with progress, study by topic (all / not learned / wrong, two rings),
  "wrong now", bookmarks, critical questions, new questions.
- **Mock exams**: from `examTemplates` (or a default one): a random draw by topic quota, or fixed sets
  (Đề 1…n, always the same draw), timer, pass score, critical rule, graded at the end or at once,
  auto-advance, question grid; result with reason, filters and review with explanations.
- **Results**: learned / right / wrong, "ready" = right twice in a row, exam history.
- **Sync** (1.1): at start, after an import, 15 s after answers, when the app comes back, when the
  network returns, and again by itself after a failure (20 s, 40 s, … up to 5 min).
  Progress is merged per question (the later answer wins, bookmarks by when they changed, exams
  are a union), never overwritten. A deck removed on one device is removed everywhere.
- **Settings**: pairing (phone) or pairing codes, devices and sign-out (web); backup to one JSON file,
  restore from it, wipe this device's copy.

## How the pieces fit

| Part | Where | Notes |
| --- | --- | --- |
| Web app + API | Vercel project `lernhof-study` (team Ray), region `sin1` | Build Output API v3 from `scripts/vercel-build.mjs`: `dist/` as static files, `server/` as one Node.js function for `/api/*` |
| Database | Neon project `lernhof-study` (Singapore), database `study`, branch `main`; branch `dev` for `pnpm dev` and the server tests | Tables `decks` (with tombstones), `progress` (rev for merge-and-retry), `devices` (token SHA-256), `pair_codes`, `hits` (rate limits) |
| Code | private GitHub `raytran0x16/lernhof-study` | Production deploys build from `main` |
| Secrets | Vercel env `DATABASE_URL`, `OWNER_PASSWORD_HASH` (sensitive); laptop `~/.config/lernhof-study/` (password), `.env.local` (dev branch) | never in git |

## Security and privacy

- One owner. The web signs in with a password whose scrypt hash (N=2^15, r=8, p=3) is the only copy
  on the server; the session is a `__Host-` cookie (HttpOnly, Secure, SameSite=Strict, 30 days), and
  a change sent with it must come from the site itself (Origin). 5 wrong passwords per address and
  30 in total per 15 minutes, then 429.
- A phone pairs with a code made on the web: 8 characters, 10 minutes, once; 10 wrong codes per
  address per 15 minutes. It then holds a 256-bit token; the database keeps only its SHA-256. The web
  lists devices and removes any of them; a removed phone keeps its copy and says so.
- The server checks every deck and every progress with the app's own strict schema; decks up to 4 MB
  (Vercel's request limit), 200 decks, 400 MB in all. CORS only for the app's WebView origin, without
  credentials. Security headers (HSTS, nosniff, no frames, no referrer) on every response.
- The page's Content-Security-Policy allows requests only to itself and `lernhof-study.vercel.app`.
  The APK has `INTERNET` only for that; studying never needs it.
- Deck files are untrusted input: strict Zod schema (unknown keys refused), 25 MB file cap, 1 MB per
  picture (`data:image/png|jpeg|webp` only), sources only `https://` (opened in the phone's browser),
  text rendered as text (no HTML).
- No cloud backup or device transfer of app data (`allowBackup=false`, data extraction rules);
  the file provider exposes only the cache folder (the backup file being shared).
- Release build, not debuggable, signed with a key outside the repo (see below).

## Develop

```bash
pnpm install
pnpm dev           # the app with /api on the Neon "dev" branch (needs .env.local)
pnpm test          # engine, schema, sync and server tests (server tests need .env.local)
pnpm typecheck
```

`.env.local` (git-ignored): `DATABASE_URL` and `TEST_DATABASE_URL` = the Neon `dev` branch,
`OWNER_PASSWORD_HASH` = the hash in `~/.config/lernhof-study/owner-password.hash`.

## Deploy the web

Vercel builds `main` with `pnpm run build:vercel` (typecheck, tests, then the build output). The
project is not linked to the repository yet, so a push does not deploy by itself: deploy from Claude
(Vercel connector, `create_deployment` with the repository as source), or link it once in the Vercel
dashboard (Project → Settings → Git → Connect) to deploy on every push.

Change the owner's password: make a new hash (see `server/auth.ts` for the format), put it in Vercel's
`OWNER_PASSWORD_HASH`, redeploy.

## Build the APK

```bash
./build-apk.sh     # tests → web bundle → cap sync → signed release APK: lernhof-study-<version>.apk
```

Needs `~/Android/jdk` (JDK 21) and `~/Android/Sdk` (platform 36, build-tools 36.0.0).

**Signing key:** `~/Android/keys/lernhof-study.jks` and its passwords in
`~/Android/keys/lernhof-study.properties`. Keep a copy of both somewhere safe. Android installs an
update over the app only when it is signed with the same key; with another key the old app must be
uninstalled first, and its data goes with it (sync or export a backup first).

For a new version: raise `version` in `package.json` and `versionCode` / `versionName` in
`android/app/build.gradle`, then `./build-apk.sh`.

## Install on a phone

Over a USB cable, step by step: `./install-phone.sh` (Developer options → USB debugging → plug in →
allow → it installs and opens the app). Or copy the APK to the phone (Drive, Telegram, e-mail), open
it, allow "Install unknown apps", and "Install anyway" if Play Protect asks.

Then pair once: on the web, Settings → **Tạo mã ghép nối**; on the phone, Settings → **Đồng bộ với
web** → type the code → **Kết nối**.

iPhone: needs a Mac with Xcode (`npx cap add ios`), not possible from Linux. The web works in Safari,
but it needs the network.
