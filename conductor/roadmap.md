# Conductor Roadmap

<!-- next-rm-id: 19 -->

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
| RM-13 | Restore orphaned tests to the running suite and delete dead mirrors | chore | medium | — | — | user |
| RM-14 | Parallelize the unit test project | chore | low | RM-15 | — | user |
| RM-15 | Move wall-clock perf budgets out of the gating verify path | chore | low | — | — | user |

## Later

| id | title | type | priority | depends_on | track | origin |
| --- | --- | --- | --- | --- | --- | --- |
| RM-10 | Translucent alpha mode (version-gated per-layer alpha) | feature | low | — | — | user |
| RM-11 | Interactive editor spike: decide whether a GUI earns its keep | feature | low | — | — | user |
| RM-12 | Re-align product.md personas and non-goals with private-tool reality | chore | low | 20261210-product-realignment | — | user |
| RM-16 | Widen coverage measurement to cli, mcp, and render sources | chore | low | — | — | user |
| RM-17 | Slim heavy test fixtures and move artifact generation out of tests | chore | low | — | — | user |
| RM-18 | Audit and trim cross-layer test duplication | chore | low | RM-13 | — | user |

## Dropped

| id | title | reason |
| --- | --- | --- |
