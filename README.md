# DE Practice Tool (static copy)

Static, browser-only copy of the Muse-hosted DE Practice Tool — the same 233
exercises, for GitHub Pages. No build step, no server, no code execution.

## What's in here

- `index.html` — the app shell (Today / Library / Resume / Concepts / Session / Log)
- `app.js` — all the logic; fetches the JSON files below and renders everything
- `styles.css` — plain CSS, no dependencies
- `data/*.json` — one file per track (sql, python, spark, modeling, design,
  stories, dsa), `generator.json` (shared script-composition material:
  anchor closes, framing/hint templates, concept-boundary paragraph), and
  `resume.json` (the 14 resume bullets — separate from the 233 exercises),
  and `concepts.json` (the 27 concept cards — also separate from the 233)

233 exercises, 95 Top-tier (difficulty level 3), **plus 14 resume bullets**
in the Resume tab and **27 concepts** in the Concepts tab. Neither the
bullets nor the concepts are part of the 233 exercise count. Top-tier is defined by
**level**, not by the literal `"top-tier"` tag — only 56 exercises carry that
tag (the 36 top-tier-set exercises use `"top-tier-set"` / `"netflix-airbnb-bar"`
instead, and `sql-cdc-merge` has no such tag). The ★ Top-tier filter keys off
level 3, so the counts agree.

## Features (mirrors the Muse version, minus auto-run)

- **Today** — daily matched plan: SQL warm-up → Python/Spark → modeling &
  design → story. Weak spots (Rough, then Getting there) come first;
  exercises rated Solid graduate out. Plan is saved for the day; re-roll
  rebuilds it. Focuses: Mixed, ★ Top-tier prep (level 3 only), DSA focus.
  Sizes 4 / 6 / 8 / 10. A Resume deep-dive entry at the top shows
  bullets-solid progress (x/14) and the next bullet to drill, and a Concepts
  card below it shows concepts-solid progress (x/27) and the next concept
  to learn.
- **Library** — all 233 exercises with search, track/topic/level filters, and
  a ★ Top-tier filter.
- **Resume** — every bullet across all three resume versions: 14 unique
  bullets, grouped by role, each verbatim (with cross-version wordings).
  Say it out loud first, then reveal the deep-dive at three lengths —
  high-level (~35–45s, "say this, then stop and let them probe"), standard
  (~2 min), really deep — plus the technical reference (queries/code
  visualized), a "Memorize this — exact details" sheet, the hardest probes
  with exact answers, and links to related drills. Rough / Getting there /
  Solid rating and a specifics note per bullet, both saved in localStorage.
  Filters: All bullets / Not solid yet / Needs specifics, plus a random
  bullet drill weighted toward rough and never-tried bullets. 6 bullets are
  ready to defend now; 8 are marked "needs your specifics" with bracketed
  slots (baselines/names only Shawn knows) rather than invented details.
  No company names in the resume data.
- **Concepts** — 27 concept cards across Spark & distributed compute,
  Snowflake & SQL, Pipelines & reliability, Modeling, and Streaming &
  system design (broadcast join, shuffle, skew/salting, VARIANT
  extract-once, clustering/pruning, grain/fan-out, CDC/MERGE, DECIMAL vs
  FLOAT, idempotency, watermarks/late data, CAP, Lambda/Kappa, star vs
  one-big-table vs Data Vault, Kafka partitions, and more). Each card:
  plain English first, how it works, a mental model, a small code example
  with walkthrough, when to use it and when it breaks, a ~30-second say-it
  version, the interview probe with its exact answer hidden until reveal,
  and links back to the story, resume bullet, and drills where it appears.
  CAP is marked "learn it, don't claim it"; Lambda/Kappa is a deep
  textbook-style card (plain-English intuition anchored to the real
  LiveRamp story, mechanism, memorizable rehearsal spine, tradeoff
  comparison, whiteboard sequence, probes last) labeled "considered in
  your work — batch chosen; Kappa design is practice" — the LiveRamp
  story is considered Lambda/Kappa and chose batch (daily partner SLA,
  strict dedup/privacy, cost; volumes bracketed slots, no streaming
  build claimed), and the Netflix ad-tier prompt is a separate,
  clearly-labeled hypothetical design drill (Kappa core:
  Kafka → Flink → Iceberg + KV store, batch as a consumer). Story/exercise and resume-bullet pages show
  "Concepts behind this" chips that open the concept as an overlay without
  losing your place. Rough / Getting there / Solid rating and a practice
  note per concept, both saved in localStorage. Search, group and status
  filters, plus a random concept drill weighted toward rough and
  never-tried concepts.
- **Session** (random session) — pick a pool (all, Top-tier, weak spots, per-track) and
  a size; exercises come one at a time.
- **Log** — streak, per-track coverage plus resume-bullet coverage
  (x/14 solid, drilled count) and concepts coverage (x/27 solid, drilled
  count), weak spots, full history (resume drills show as
  "Resume: <bullet title>", concept drills as "Concept: <concept title>"). Stored in the browser's localStorage only;
  nothing leaves the device.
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
  not scaffolds: each of the 20 Stories items is an interviewer question, and
  Reveal sample STAR answer shows the entire first-person story (Situation,
  Task, Action, Result) ready to tell verbatim, with "Same story also
  answers" links reusing the same story across questions. A few STARs contain
  a bracketed "make it yours" slot only Shawn can fill.
- **Three lengths + technical reference** — all 20 Stories questions, all 19
  real-work exercises, and the Netflix ad-tier design drill, and all 14 resume bullets reveal at three lengths:
  High-level (~35–45 seconds, elevator telling), Standard (~2 min, the
  default), and Really deep (full ~5-minute telling written out in full —
  the claims story labels itself ~7 min from its actual word count). Under
  every length sits the technical reference: the actual queries/code
  visualized (raw claims JSON shape, slow re-parsing query vs dbt staging
  extract-once SQL with typed casts, LATERAL FLATTEN services, dbt tests,
  CDC MERGE, DECIMAL-vs-FLOAT reconciliation, DAG Factory config and
  gates, Spark skew/grain/prune/broadcast), labeled as reconstructed
  reference patterns to adapt, not verbatim production code. The four core
  stories also carry a "Memorize this — exact details" sheet: exact
  numbers, field/type names, steps in order, and exact answers to detail
  probes.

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
git commit -m "DE Practice Tool — static copy (233 exercises)"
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
entries also carry `story` (the tell-this-story label), `highLevel[]`
(elevator telling paragraphs), `storySections[]` (`{heading, paragraphs[]}`
— the standard STAR answer), `longSections[]` (the really-deep telling),
`tech[]` (`{title, lang, code, explain[]}` technical reference blocks),
optional `details` (memorize-this sheet: `{title, numbers[], names[],
steps[], probes[{q, a}]}`), `verify` ("make it yours" text or `null`), and
`alsoFits[]` (`{label, id}` same-story links). The 19 real-work exercises (plus the Netflix ad-tier design drill,
`kind: "design-drill"` with an honesty-boundary `verify`)
carry the same `highLevel[]` / `longSections[]` / `tech[]` / `details`
fields; their standard length is the composed interview script.
`data/resume.json` holds `bullets[]`: `id`, `role`, `title`, `bullet`
(verbatim), optional `variants[]`, `appearsIn`, `readiness`
(`deep` / `verify`), optional `verify`, `highLevel[]`, `standard[]`,
`long[]`, `tech[]`, `details`, `danger[]` (`{q, a}` hardest probes), and
`related[]` (`{id, label}` library drills).
`data/concepts.json` holds `groups[]` and `concepts[]`: `id`, `title`,
`group`, `plain`, `explain[]`, `mentalModel`, `example`
(`{lang, code, walkthrough[]}`), `useWhen[]`, `breaksWhen[]`,
`probes[]` (`{q, a}`), `sayIt`, `inYourWork` (false = "learn it, don't
claim it"), optional `workNote` (overrides that label, e.g.
Lambda/Kappa), optional `rehearsal[]` (`{label, script}` spine),
`tradeoffs[]` (`{dimension, options[{name, verdict}]}`) and
`whiteboard[]` (ordered steps; a learning-path box renders when
`rehearsal` is present), `drills[]` and `bullets[]` (`{id, label}` links; story links
are `story-*` drill ids), and `related[]` (read-next concept ids). The
"Concepts behind this" chips are the inverse index over `drills` +
`bullets`.
Generator material per track lives in the same file under `generator`
(`trackOpen`, `topicTalk`, `followUps`). Shared material lives in
`data/generator.json`.
