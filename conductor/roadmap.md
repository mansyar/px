# Conductor Roadmap

<!-- next-rm-id: 30 -->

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

## Next

| id | title | type | priority | depends_on | track | origin |
| --- | --- | --- | --- | --- | --- | --- |
| RM-13 | Test suite speed and integrity: restore orphaned tests, delete dead mirrors, ungate perf budgets, and parallelize unit project | chore | high | — | — | user |
| RM-19 | Fix frame/tilemap validation and v1.5 version-downgrade bugs | bug | high | — | — | user |
| RM-20 | Tilemap v2: isolated tile prototypes, authoring verbs, and 4-way/47-blob auto-tiling | feature | high | RM-19 | — | user |
| RM-21 | Complete recipe authoring verbs (layers, parts, palette, px_synthesize MCP parity) | feature | high | — | — | user |
| RM-22 | Transform and reuse ops (translate, copy_part, rotate_90, scoped mirror) | feature | high | — | — | user |
| RM-23 | First-class frame 0 timing and --frame parity across inspect, render, diff, and critique | feature | medium | RM-19 | — | user |

## Later

| id | title | type | priority | depends_on | track | origin |
| --- | --- | --- | --- | --- | --- | --- |
| RM-16 | Widen coverage measurement to cli, mcp, and render sources | chore | medium | RM-13 | — | user |
| RM-24 | Unify diff/render-diff capabilities and generate CLI, MCP, and README docs from one schema | refactor | medium | — | — | user |
| RM-25 | Animation clips (tags), multi-row sheet packing, and trimmed export | feature | medium | RM-23 | — | user |
| RM-26 | Native engine exporters (Godot .tres SpriteFrames/TileSet and Aseprite JSON) | feature | medium | RM-20, RM-25 | — | user |
| RM-27 | Upgrade critique/fix accuracy and expand brief templates | feature | medium | — | — | user |
| RM-28 | Organic curve primitives and lighting/edge craft uplift targeting 4.0+ rubric | feature | low | — | — | user |
| RM-29 | PNG-to-recipe importer (px import with indexed quantization) | feature | low | — | — | user |
| RM-17 | Slim heavy test fixtures, move artifact generation out of tests, and trim cross-layer duplication | chore | low | RM-13 | — | user |
| RM-10 | Translucent alpha mode (version-gated per-layer alpha) | feature | low | — | — | user |
| RM-11 | Interactive editor spike: decide whether a GUI earns its keep | feature | low | — | — | user |

## Dropped

| id | title | reason |
| --- | --- | --- |
| RM-12 | Re-align product.md personas and non-goals with private-tool reality | superseded — already delivered in 20261210-product-realignment |
| RM-14 | Parallelize the unit test project | consolidated into RM-13 |
| RM-15 | Move wall-clock perf budgets out of the gating verify path | consolidated into RM-13 |
| RM-18 | Audit and trim cross-layer test duplication | consolidated into RM-17 |
