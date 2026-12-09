# Conductor Roadmap

<!-- next-rm-id: 13 -->

> Planned and future work. The roadmap stores **intent** — ordering, priority,
> and dependencies — not live state. `conductor-status` joins every entry whose
> `track` column is filled to that track's real metadata and registry state, so
> this file never has to be kept in sync by hand. Reorder rows within a bucket
> to set sequence. The roadmap is forward-looking: when a track completes, the
> completion commit removes its row — there is no Done bucket. Abandoned tracks
> move to `Dropped` with an `abandoned after <track-id>` reason. Use
> `conductor-roadmap` to add, refine, promote, or drop items; do not hand-edit
> the `id` or `track` columns.

## Now

| id | title | type | priority | depends_on | track | origin |
| --- | --- | --- | --- | --- | --- | --- |
| RM-1 | Split lint findings into correctness errors vs craft warnings; strict gate opt-in per profile | feature | high | — | — | user |
| RM-2 | Animated preview surface: HTML player honoring timeline/duration | feature | high | — | — | user |
| RM-3 | Quality-gate hygiene: grow the personal corpus; report authoring/inspection call split | chore | high | — | 20261209-quality-gate-hygiene | user |

## Next

| id | title | type | priority | depends_on | track | origin |
| --- | --- | --- | --- | --- | --- | --- |
| RM-4 | GIF/APNG animated export encoders honoring frame durations | feature | high | — | — | user |
| RM-5 | Recipe portability: bundle or embed the style reference so moved recipes keep their design | chore | medium | — | — | user |
| RM-6 | Godot export hardening: empty-trim assets, GUI import, second Godot version validation | chore | medium | — | — | user |
| RM-7 | Personal runbook: daily-loop commands, MCP registration, gotchas | chore | low | — | — | user |
| RM-8 | Type the calibration scripts (checkJs) and bring scripts/ into pnpm verify | refactor | low | — | — | user |

## Later

| id | title | type | priority | depends_on | track | origin |
| --- | --- | --- | --- | --- | --- | --- |
| RM-9 | Tilemap authoring and auto-tiling rules | feature | medium | — | — | user |
| RM-10 | Translucent alpha mode (version-gated per-layer alpha) | feature | low | — | — | user |
| RM-11 | Interactive editor spike: decide whether a GUI earns its keep | feature | low | — | — | user |
| RM-12 | Re-align product.md personas and non-goals with private-tool reality | chore | low | — | — | user |

## Dropped

| id | title | reason |
| --- | --- | --- |
