# DE Practice Tool (static copy)

Static, browser-only copy of the Muse-hosted DE Practice Tool — the same 231
exercises, for GitHub Pages. No build step, no server, no code execution.

## What's in here

- `index.html` — the app shell (Today / Library / Random Session / Log)
- `app.js` — all the logic; fetches the JSON files below and renders everything
- `styles.css` — plain CSS, no dependencies
- `data/*.json` — one file per track (sql, python, spark, modeling, design,
  stories, dsa) plus `generator.json` (shared script-composition material:
  anchor closes, framing/hint templates, concept-boundary paragraph)

231 exercises, 93 Top-tier (difficulty level 3). Top-tier is defined by
**level**, not by the literal `"top-tier"` tag — only 56 exercises carry that
tag (the 36 top-tier-set exercises use `"top-tier-set"` / `"netflix-airbnb-bar"`
instead, and `sql-cdc-merge` has no such tag). The ★ Top-tier filter keys off
level 3, so the counts agree.

## Features (mirrors the Muse version, minus auto-run)

- **Today** — daily matched plan: SQL warm-up → Python/Spark → modeling &
  design → story. Weak spots (Rough, then Getting there) come first;
  exercises rated Solid graduate out. Plan is saved for the day; re-roll
  rebuilds it. Focuses: Mixed, ★ Top-tier prep (level 3 only), DSA focus.
  Sizes 4 / 6 / 8 / 10.
- **Library** — all 231 exercises with search, track/topic/level filters, and
  a ★ Top-tier filter.
- **Random Session** — pick a pool (all, Top-tier, weak spots, per-track) and
  a size; exercises come one at a time.
- **Log** — streak, per-track coverage, weak spots, full history. Stored in
  the browser's localStorage only; nothing leaves the device.
- **Each exercise** — schema/context inline, answer box (draft saved as you
  type), hint, revealable interview script ("say it like this": open, talk,
  answer, call-outs, follow-ups, close), self-grading checklist, Rough /
  Getting there / Solid rating, practice note that resurfaces.
- **Interview scripts** are composed at runtime from the stored material
  using the same rules as the Muse version (FNV-1a hash picks the opening and
  rotates the two follow-ups). The 24 real-work exercises keep their bespoke
  scripts verbatim, with the actual specifics on record (Snowflake VARIANT
  extract-once 80→250 GB/day and 60→15 min, Databricks shipment >2h→~40 min,
  DECIMAL(10,2) vs FLOAT, DAG Factory counts at every stage, CDC
  land-dedupe-merge-flag-deletes, Medallion-style layers≠environments).
  Concept exercises are labeled "learn, don't claim". Stories are rehearsal,
  not scaffolds: each of the 19 Stories items is an interviewer question, and
  Reveal sample STAR answer shows the entire first-person story (Situation,
  Task, Action, Result) ready to tell verbatim, with "Same story also
  answers" links reusing the same story across questions. A few STARs contain
  a bracketed "make it yours" slot only Shawn can fill.

## No auto-run, by design

This copy never runs code — no SQLite WASM, no Python runner, no server
calls. Self-grading only. The in-browser SQLite bundle previously caused
loading trouble in the hosted version, and Shawn chose the GitHub copy
without it.

## Publish (GitHub Pages)

```bash
cd de-practice-tool
git init
git add .
git commit -m "DE Practice Tool — static copy (231 exercises)"
git remote add origin https://github.com/antarescrane/de-practice-tool.git
git push -u origin main
```

Then in the repo: **Settings → Pages → Branch `main`, folder `/(root)`**.
Live at `https://antarescrane.github.io/de-practice-tool/`.

To test locally: `python3 -m http.server` in this folder, then open
`http://localhost:8000`. (Plain `file://` may fail to load the JSON files in
some browsers.)

## Editing the data

Add an exercise to the matching `data/<track>.json` file: `id`, `track`,
`topic`, `level` (1 Basics / 2 Core / 3 Top-tier), `title`, `prompt`,
`context` (or `null`), `hint`, `solution`, `checks[]`, `minutes`, `tags[]`,
`anchor` (`Your work` / `Concept` / `Module 1` / `Story scaffold`),
`scriptKind` (`bespoke` with a `script: {open, talk[], close}`, `composed`
with `script: null`, or `star` for Stories), `followUp` (prompt-embedded
interviewer follow-up for timed top-tier exercises, or `null`). Stories
entries also carry `story` (the tell-this-story label), `storySections[]`
(`{heading, paragraphs[]}` — the full STAR answer), `verify` ("make it
yours" text or `null`), and `alsoFits[]` (`{label, id}` same-story links).
Generator material per track lives in the same file under `generator`
(`trackOpen`, `topicTalk`, `followUps`). Shared material lives in
`data/generator.json`.
