# Lernhof Study (Android + web)

A study app for decks made by the `@GenDeck` skill in a Claude project (deck schema v3, v1 and v2
still read; the skill itself is `skill/gendeck/SKILL.md`, uploaded to claude.ai). Decks are filed in
**projects**, one per subject (SAP, Blockchain…). A deck has three parts, one tab each: **Học** (the
course: chapters of visual lessons told in steps over an isometric drawing of the system, plus the
reading condensed to its core), **Thi thử** (questions checked by the app) and **Phỏng vấn** (real
scenarios answered like in an interview, kept apart from the test). The interface and the decks'
content come in **Vietnamese, English and German** (1.3). It also reads Lernhof course packs (each lesson's theory becomes the
module's reading; multiple choice and one-gap fill-in questions; flashcards and code tasks are
skipped).

The same app runs in two places:

- **Web** at <https://lernhof-study.vercel.app>: the owner's library. Sign in with the owner's
  password (asked once a year), import decks there, see the progress made on the phone.
- **Android app**: no account, it opens on the library and imports decks itself. Paired once with
  the web (an option in Settings), it downloads every deck, works fully offline, and sends its
  answers to the server whenever it has a network.

## What it does

- **Projects** (1.3): the home screen. A project is the root folder of one subject; its decks are the
  modules inside. Create, rename, delete (its decks move to "Unassigned", progress stays). A deck names
  its project itself (`deck.project`), so the filing syncs with the deck; an empty project lives on the
  device that made it (and in backups). On a wide screen a **sidebar** shows the tree projects → decks
  → chapters → lessons with each lesson's state; on a phone it is a drawer behind the menu button.
- **Import** into a chosen project (or a new one): a `.json` file (file picker: Downloads, Drive, …) or
  Claude's pasted ```json block. Re-importing the same `deck.id` keeps progress by id and says what was
  added, changed, removed. A deck can move to another project from its home screen.
- **Languages** (1.3): Tiếng Việt, English, Deutsch, one setting (sidebar or Settings, kept on the
  device) for the interface and for the content. A deck carries its translations (`translations` in
  schema v3, written by @GenDeck in an academic register); `src/deck/localize.ts` lays them over the deck
  by id, so answers, exams and progress are the same in every language. A deck without that translation
  is shown in its own language, with a note.
- **Per deck** (1.2): Tổng quan with how far the reading, the questions and the interview have come;
  tiles for reading, core knowledge, mock exams, interview, wrong now and bookmarks.
- **Học** (1.3: the whole GenDeck course): the deck's `overview`, then its chapters and lessons, each
  with its state (done, in progress at step n, not started, planned). A **lesson in steps**
  (`topic.visual`) runs problem → solution → new problem over an isometric drawing that changes with
  each step (things appear, packets travel the links, numbers turn red or green, a code panel), with
  the step's text, what changed, the goals ticked as they are reached, and ← → / R / Space on a
  keyboard; reaching the last step marks the lesson done (synced like a read mark). A lesson to read
  (`lesson`) works as in 1.2; a lesson still planned says how to have @GenDeck build it.
- **Kiến thức cốt lõi** (replaced "câu điểm liệt" in 1.2): every core idea of every lesson on one
  page (a lesson in steps gives the points of its recap), then the core questions (`critical: true`) to practise. A wrong core question no longer fails
  a mock exam; the result names them.
- **Mock exams**: from `examTemplates` (or a default one): a random draw by topic quota, or fixed sets
  (Đề 1…n, always the same draw), timer, pass score, graded at the end or at once, auto-advance,
  question grid; result with reason, filters and review with explanations.
- **Phỏng vấn** (1.2): scenarios by module: the situation, the interviewer's question, the learner's
  answer (typed, kept on the device until rated, or said aloud), then the model answer, the points it
  must contain (ticked by the learner, ~70 % to pass), follow-up questions, and the learner's own
  verdict. "Buổi phỏng vấn thử": 5 in a row, not yet passed first.
- **Results**: lessons done, questions learned / right / wrong, "ready" = right twice in a row,
  interview verdicts, exam history.
- **Sync** (1.1): at start, after an import, 15 s after answers, when the app comes back, when the
  network returns, and again by itself after a failure (20 s, 40 s, … up to 5 min).
  Progress is merged per question (the later answer wins, bookmarks by when they changed, exams
  are a union; read marks and interview verdicts by when they changed), never overwritten. A deck removed on one device is removed everywhere.
- **Settings**: language; pairing (phone) or pairing codes, devices and sign-out (web); backup to one
  JSON file (decks, progress, projects), restore from it, wipe this device's copy.

## How the pieces fit

| Part | Where | Notes |
| --- | --- | --- |
| Web app + API | Vercel project `lernhof-study` (team Ray), region `sin1` | Build Output API v3 from `scripts/vercel-build.mjs`: `dist/` as static files, `server/` as one Node.js function for `/api/*` |
| Database | Neon project `lernhof-study` (Singapore), database `study`, branch `main`; branch `dev` for `pnpm dev` and the server tests | Tables `decks` (with tombstones), `progress` (rev for merge-and-retry), `devices` (token SHA-256), `pair_codes`, `hits` (rate limits) |
| Code | private GitHub `raytran0x16/lernhof-study` | Production deploys build from `main` |
| Secrets | Vercel env `DATABASE_URL`, `OWNER_PASSWORD_HASH` (sensitive); laptop `~/.config/lernhof-study/` (password), `.env.local` (dev branch) | never in git |

## Security and privacy

- One owner. The web signs in with a password whose scrypt hash (N=2^15, r=8, p=3) is the only copy
  on the server; the session is a `__Host-` cookie (HttpOnly, Secure, SameSite=Strict, 365 days since
  1.2: the owner asked for no logins, and the web is public, so the password stays but is rare), and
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

## Deck content (@GenDeck)

`skill/gendeck/SKILL.md` is the skill that writes decks in a Claude project: it reads the
technology's official documentation, plans a curriculum (chapters → lessons, built one chapter at a
time), and writes visual lessons in steps, the condensed reading, questions, interview scenarios and
the translations into the other two languages; schema v3, and a Python validator that agrees with
`src/deck/schema.ts` (it also checks each translation and validates the translated deck). After
changing the schema, change the skill with it and upload it again to claude.ai (Settings →
Capabilities → Skills). `samples/sap-mm-demo.deck.json` (v2) and `samples/sap-odata.deck.json` (v3,
with English and German) are the decks the tests read.

The drawing (`src/ui/visual/scene.tsx`) is plain React SVG: the isometric projection
P(x, y) = (ox + (x − y)·A, oy + (x + y)·A/2), things drawn back to front, labels and marks placed
where they cover nothing, packets moved by `requestAnimationFrame` (still under reduced motion).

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

The app needs no account: it opens on the library, and decks can be imported on the phone itself.
To have decks imported on the web reach the phone, pair once: on the web, Settings → **Tạo mã ghép
nối**; on the phone, Settings → **Đồng bộ với web** → type the code → **Kết nối**.

iPhone: needs a Mac with Xcode (`npx cap add ios`), not possible from Linux. The web works in Safari,
but it needs the network.
