# Lernhof Study (Android)

An offline study app in the style of a driving-licence practice app, for decks made by the
`@GenDeck` skill in a Claude project (deck schema v1). It also reads Lernhof course packs
(multiple choice and one-gap fill-in questions; flashcards and code tasks are skipped).

- **Library**: import a `.json` file (file picker: Downloads, Drive, …) or paste Claude's ```json block.
  Re-importing the same `deck.id` keeps progress by question id and says what was added, changed, removed.
- **Per deck**: overview with progress, study by topic (all / not learned / wrong, two rings),
  "wrong now", bookmarks, critical questions, new questions.
- **Mock exams**: from `examTemplates` (or a default one): a random draw by topic quota, or fixed sets
  (Đề 1…n, always the same draw), timer, pass score, critical rule, graded at the end or at once,
  auto-advance, question grid; result with reason, filters and review with explanations.
- **Results**: learned / right / wrong, "ready" = right twice in a row, exam history.
- **Settings**: backup to one JSON file (share sheet), restore from it, wipe everything.

## Security and privacy

- No `INTERNET` permission (removed with `tools:node="remove"`): nothing can leave the phone.
- Deck files are untrusted input: strict Zod schema (unknown keys refused), 25 MB file cap, 1 MB per
  picture (`data:image/png|jpeg|webp` only), sources only `https://` (opened in the phone's browser),
  text rendered as text (no HTML), Content-Security-Policy in `index.html`.
- No cloud backup or device transfer of app data (`allowBackup=false`, data extraction rules);
  the file provider exposes only the cache folder (the backup file being shared).
- Release build, not debuggable, signed with a key outside the repo (see below).

## Build

```bash
pnpm install
pnpm test          # engine and schema tests
./build-apk.sh     # tests → web bundle → cap sync → signed release APK: lernhof-study-<version>.apk
```

Needs `~/Android/jdk` (JDK 21) and `~/Android/Sdk` (platform 36, build-tools 36.0.0).

**Signing key:** `~/Android/keys/lernhof-study.jks` and its passwords in
`~/Android/keys/lernhof-study.properties`. Keep a copy of both somewhere safe. Android installs an
update over the app only when it is signed with the same key; with another key the old app must be
uninstalled first, and its data goes with it (export a backup first).

For a new version: raise `version` in `package.json` and `versionCode` / `versionName` in
`android/app/build.gradle`, then `./build-apk.sh`.

## Install on a phone

1. Copy the APK to the phone (USB, Drive, Telegram, e-mail to yourself), or `adb install -r <apk>`.
2. Open it; allow "Install unknown apps" for the app that opens it (Files, Drive, …).
3. Play Protect may warn about an unknown developer: "Install anyway".

iPhone: needs a Mac with Xcode (`npx cap add ios`), not possible from Linux.
