# RESUME: handoff for the next assistant

Bayni Studio: offline Lebanese-Arabic media studio. Node >= 22.13, **zero npm dependencies**, `node:sqlite`, vanilla ES modules (no build), external FFmpeg. UI text is Lebanese dialect, RTL.

## Run
`npm start` (http://localhost:4365), `npm run lan`, `npm test`, `npm run e2e` (needs Playwright; set `LC_ALL=C.UTF-8`, `NODE_PATH=$(npm root -g)` if global, `SHOTS=dir` for screenshots). Env: `BAYNI_DATA`, `PORT`, `FFMPEG`, `FFPROBE`. Never test against the real `DATABASE/`.

## Map
- `server/schema.js` single source of truth: tables, validation, generic UI, roles. Add a field here and it appears everywhere (new columns on an existing DB: check `db.js` `open()` for migration handling first).
- `server/db.js` CRUD, versions, soft delete. `server/index.js` routes: `route(method, path, 'group:r|w', fn)`.
- `server/render.js` timeline -> FFmpeg graph and ASS captions. `effects.js` whitelisted numeric params only. `media.js` upload, probe, one-at-a-time job queue. `captions.js`, `directing.js` (rule-based generators), `services.js` (similarity, calendar, analytics, backup, project export).
- `public/js`: `core.js` helpers, `crud.js` generic list/form/picker, `content.js`, `studio.js` (editor), `manage.js`, `tele.js`, `main.js` router and shell.
- `content/raw/*.json` -> `tools/build_library.py` -> `content/library.json` + `365-EPISODES/`. Seeding happens only on an empty DB.
- `tools/make_tasks.py` generates `TASKS.md`; mark a task done only when it was verified.

## Rules worth keeping
- Mutations need header `X-Bayni: 1`. Never accept raw FFmpeg filter text from users. No paid services, no telemetry. The GitHub repository is public by the owner's choice: never commit personal data or `DATABASE/`.
- In the filter graph, every xfade/concat input needs equal size, `setsar=1` and `settb=AVTB` **after** `fps`. `gradients` coordinates must be inside the canvas or FFmpeg randomises them. `loudnorm` breaks on silence or very short audio.
- FFmpeg must include libass: Homebrew `ffmpeg` does not, `ffmpeg-full` does (`needText()` in `media.js`).
- FFmpeg < 7 uses `-filter_complex_script`, newer uses `-/filter_complex`.

## Open
1. `.github/workflows/devices.yml` passes on GitHub runners: launchers and `npm test` on Windows and macOS, `BROWSER=safari|ios node tests/webkit.mjs` on Safari and the iPhone simulator. It runs on every push that changes non-Markdown files. Still untested: double-clicking launchers (SmartScreen, Gatekeeper, firewall), camera and mic in Safari, a physical iPhone. WebKitGTK alone misplaces the Aref Ruqaa dots; Safari and iOS are fine.
2. A Lebanese human read-through. An AI assistant read all 365 and replaced 11 that repeated another episode's idea; the similarity check compares wording only, so read across themes when adding content. It also read the 1008 ideas and replaced 27.
3. An 11-minute HD render (152 s) and a 60-second 4K render (49 s) passed; longer 4K is untested.
4. `zip.js` has no ZIP64: exports and backups above 4 GB are refused.

## Packaging
`python3 tools/package.py` rebuilds `dist/` (clean seeded DATABASE, both zips, docs).
