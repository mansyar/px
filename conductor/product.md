# Product Definition — px

## Vision

px is a **deterministic pixel-art rendering engine for AI agents**. Generative image models fail at production game art for structural reasons: anti-aliased edges, inconsistent pixel grids ("mixels"), and invented detail that cannot be corrected one pixel at a time. px replaces prompting with authoring — agents compose sprites from declarative drawing operations, and the engine compiles those operations to exact, reproducible pixels.

The organizing principle is that **the recipe is the source of truth and the canvas is indexed, not colored**. Every pixel knows which palette slot painted it, so palette swaps are free, shading and outlining are exact, and byte-identical output is provable rather than hoped for.

## Personas

| Persona | Need |
|---|---|
| **AI coding/creative agent** (primary) | A tool surface it can operate reliably with few round-trips, precise symbolic feedback, and errors that tell it how to self-correct |
| **Single operator** (the human user) | The solo developer who directs and reviews agent work: hand-editable, diff-friendly recipes with clean git diffs, and engine-ready output |

## Core Use Cases

1. **Agent-authored sprite production** — an LLM builds a 32×32 sword from ops, inspects the result as an ASCII matrix, and fixes individual pixels.
2. **Palette exploration** — one recipe, many palette swaps (PICO-8 vs Endesga-32) with zero re-authoring.
3. **Template families** — a humanoid base recipe varied by offset and slot substitution to produce a character set.
4. **Corrective iteration** — an agent edits a specific historical op by index or id rather than regenerating the sprite.
5. **Asset QA** — a linter flags orphan pixels, jaggies, out-of-bounds writes, and low-contrast edges before the asset reaches a game.

## Goals & Success Metrics

- **Determinism:** identical recipes produce byte-identical PNGs, verified by hash across runs and operating systems.
- **Production readiness:** strict integer grids, binary alpha, named palette slots, and engine-consumable anchor metadata.
- **Agent legibility (achieved):** in the archived agent-legibility verification, a fresh docs-only agent completed each benchmark asset within the 12-call budget — 16×16 potion 9 calls, 32×32 sword 11, 32×32 humanoid 12, 48×48 chest 11 — with zero `OUT_OF_BOUNDS` and `ORPHAN_PIXEL` findings and silhouettes rated 5/4/5/5. That verification passed with disclosed residual strict-gate gaps: the humanoid and chest strict renders exited on craft findings (contrast, value collision, pillow shade), recorded rather than hidden.
- **Publishable quality gate (achieved):** the gate passes at mean 3.82 with zero below-floor criterion scores on the `gemini-3.5-flash-lite` instrument (seven assets / 14 passes), verified by the primary-run `node scripts/rubric-report.mjs` and recorded in `test/art/scores.json`.
- **Iteration cost:** a single-pixel correction costs one tool call and no full re-authoring.

## Core Flows

**Authoring loop:** `init` → `draw` (batched ops) → `render` → symbolic feedback (ASCII region + lint JSON) → `edit` → repeat.

**Delivery:** `render --export` produces `asset.png` (RGBA8), `asset.meta.json`, and, on request, `asset.debug.png`.

## Scope

**In scope (shipped):**

- Static sprite rendering, and animation through the same engine core.
- Animation: the recipe v1.4 `frames` model (frame 0 is the top-level `layers`; additional frames share canvas, palette, and design), per-frame lint with strict gating on any frame, deterministic single-row sprite-sheet packing on framed `--export` (`<stem>.sheet.png` plus `<stem>.sheet.meta.json`), the `--onion <index>` three-panel neighbor view, and the additive `timeline` block in framed export metadata. Frame authoring is available through the `px frame` CLI verbs and the MCP `px_frame` tool.
- Animated preview and export: a deterministic self-contained HTML preview (`render --html` / MCP `html: true`), and `render --gif` / `--apng` with MCP `gif`/`apng` params writing deterministic GIF89a/APNG files that honor declared frame durations (100 ms default per frame) and loop forever.
- Exact pixel inspection: agents read raw RGBA pixels and palette slots in any region (`inspect-pixels`, MCP `px_inspect_pixels`) or in one tilemap cell addressed by layer + column/row with an optional sub-cell rect — tile-addressed reads return the cell's resolved tile identity (explicit source part/index, or auto terrain + neighbor mask) alongside its pixels — count exact colors (full RGBA) over the full canvas or one tile-addressed cell (`histogram`, MCP `px_histogram`), crop an exact region or tile-cell PNG (`crop`, MCP `px_crop`), and diff a rendered frame against a PNG by mismatch count and bounding box, optionally scoped to one tile cell (`render-diff`, MCP `px_render_diff`) — deterministic JSON-first output in canvas-pixel coordinates with origin top-left; out-of-bounds regions and cells are rejected (`E_BAD_PARAM`), never clamped.
- Agent discovery: agents enumerate a recipe's own declarations without reading source (`catalog`, MCP `px_catalog`) — parts (name plus declared material/gloss/z/facing), palette materials (family names plus ramp-role availability), and tilesets (per-member entries with tile size/dimensions), name-sorted with an optional name-substring filter; declaration inventory only, complementing render/canvas inspection.
- CLI and MCP server sharing one engine core.
- Indexed slot canvas with dual palette model (ramp families and flat lists).
- Full drawing op set including `auto_outline`, `auto_shade`, `ramp_fill`, `dither_fill`, `ascii_blit`, `mirror`, `replace_slot`, and explicit erase.
- Annotated debug sheet, pixel-art linter (with severity tiers; `OUT_OF_BOUNDS` and `ORPHAN_PIXEL` findings block every gated call), ASCII region inspection.
- Godot 4 metadata plus a generic schema, validated headlessly in Godot 4.7.2 and 4.5.2 under the offset/anchor contract, with exported PNG and meta hashes invariant across Godot import.
- Portable recipes: a design style resolved from an adjacent `px.style.json` at init is embedded (`design.style_snapshot`), so a lone `.px.json` renders byte-identically after being moved.

**Future scope:**

The following are not shipped. Ordering and promotion are owned by [`conductor/roadmap.md`](roadmap.md); items without an RM id are not yet roadmap-ordered.

| Item | Roadmap | Decision criterion |
|---|---|---|
| Tilemap authoring and auto-tiling rules | RM-9 | Promote when a concrete multi-tile/world asset need cannot be met by sprite recipes and sheets |
| Translucent alpha (version-gated per-layer alpha) | RM-10 | Promote when binary alpha plus dithering demonstrably cannot produce a required asset |
| Interactive editor spike (decide whether a GUI earns its keep) | RM-11 | Promote only if the spike shows a GUI earns its keep alongside agent/CLI authoring |
| Randomized operations (RNG) | — | Promote only for a concrete need whose seed/output can be recorded so identical recipes stay byte-identical |
| npm/registry publication | — | Promote when distribution beyond this private local tool is actually required; the tool remains local-only until then |
| Interpolation/tweening, a general playback runtime or player editing beyond the shipped HTML preview, and video encoders beyond shipped GIF/APNG | — | Promote when an animated-asset workflow needs generated intermediate frames, interactive playback authoring, or a video format |
| Engine-specific exports beyond Godot 4 and the generic schema | — | Promote when a second engine target has a concrete import contract that can be validated as Godot's was |

## Constraints

Solo developer, no external deadline, quality-first. Scope may be cut but not rushed. No budget or compliance constraints. Development host is Windows; cross-platform determinism must nonetheless be provable.

## Integrations & External Dependencies

- **MCP clients** (OpenCode and other MCP hosts) as the agent transport.
- **Godot 4** as the first validated export target; generic metadata for everything else.
- **Node.js** runtime with `node:zlib` for PNG deflate — no third-party image or raster dependency.

## Risks & Unknowns

| Risk | Impact | Mitigation |
|---|---|---|
| **zlib output differs across Node versions** | Byte-identical claim fails silently | Pin the Node major in `engines` and CI; hash-pinned golden fixtures per op |
| **`auto_shade` produces rim-light, not form shading** | Agents outgrow it immediately on organic shapes | Ship explicit `ramp_fill`/`dither_fill` alongside it; treat it as a first pass |
| **VLM feedback is unreliable at 1-pixel resolution** | Debug sheet becomes a human-only tool | Keep ASCII region inspection as the primary channel; debug sheet stays an opt-in supplement |
| **MCP image payload cost** | Slow, expensive loops at 8× zoom of 256² | `render` returns 1× PNG + JSON; annotated debug sheet only on explicit request |
| **Chatty tool surface** | Agents blow the 12-call budget | Batched `ops: []` on every write; op-index map returned from writes |

## Open Questions & Assumptions

**Assumptions:**

1. Godot 4 pivot conventions map onto px anchors with one documented offset rule — confirmed in headless Godot validation (4.7.2 and 4.5.2) under the offset/anchor contract.
2. Recipes stay small (< ~2,000 ops), so full re-render per edit is negligible at ≤256².
3. Linter thresholds are tunable during calibration without changing the recipe format.
4. `#808080` is the right default backdrop for contrast checks.

**Resolved during definition:**

- `render` returns 1× PNG + JSON by default; the annotated debug sheet is opt-in.
- Per-`draw` calls return JSON and ASCII only, never images.
- Binary alpha is sufficient for shipped scope; dithering is the documented idiom for partial transparency, and translucent alpha remains roadmap-owned future scope (RM-10) rather than a shipped capability.
- `inspect` accepts multiple regions per call and offers a full-canvas summary mode, so the call budget is not dominated by inspection.

**Open:** none blocking. Calibration records judge-call counts (28 attempted, 6 rejected) and per-criterion low/high separation; it does not measure an authoring/inspection call split.

**Dated note (2026-12-10, product realignment).** This docs-only realignment (track `20261210-product-realignment`) folds the two superseded November 2026 dated notes into the body above and removes them: shipped scope now states animation (the `frames` model, onion-skin view, sprite-sheet packing, and timeline metadata), GIF/APNG animated export, and Godot 4 validation and hardening as delivered; tilemaps (RM-9), translucent alpha (RM-10), and the interactive GUI editor (RM-11) are recorded as roadmap-owned future scope, alongside unroadmapped RNG, npm publishing, interpolation/playback/video beyond the shipped preview and encoders, and engine exports beyond Godot 4. The achieved gate (mean 3.82, zero below-floor, `gemini-3.5-flash-lite`, seven assets / 14 passes in `test/art/scores.json`) and legibility figures (9/11/12/11 calls, zero `OUT_OF_BOUNDS`/`ORPHAN_PIXEL`, silhouettes 5/4/5/5, with disclosed residual strict-gate gaps) are stated as achieved state in Goals & Success Metrics. No engine, op, linter, rubric, CI, score, golden, archive, recipe-schema, or dependency change is made by this realignment; git history and archived tracks preserve the superseded notes.
