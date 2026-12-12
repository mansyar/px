# Technology Stack — px

## Languages & Runtimes

| Item | Value |
|---|---|
| Language | TypeScript **7.0.2** (stable `latest` at time of writing), `strict: true`, ESM only (`"type": "module"`) |
| Runtime | Node.js **24 LTS** — host is v24.22.2 |
| Pin | `engines.node: ">=24 <25"` + `.node-version`. The major is pinned deliberately: zlib output stability underpins the byte-identical guarantee |
| PNG encoding | `node:zlib` (deflate) plus a hand-written chunk writer and CRC-32. No image library |

> **Change — 2026-12-10:** The GIF89a writer (`src/render/gif.ts`, hand-written LZW over the recipe palette) and the APNG writer (`src/render/apng.ts`, assembled from the existing PNG encoder's chunks) add no dependencies — no image library, and the runtime dependency budget is unchanged. Both encoders live in the existing render layer beside the PNG writer.

TypeScript 7 is the native compiler. Declaration emit and `--noEmit` are exercised by the first scaffold task; if either blocks, the fallback is the 6.x line, recorded as a deliberate downgrade rather than a silent one.

## Frameworks & Libraries

Pinned to current stable versions; `pnpm-lock.yaml` is committed and is the real source of truth.

**Runtime dependency — exactly one:**

| Package | Version | Purpose |
|---|---|---|
| `@modelcontextprotocol/sdk` | `1.32.2` | MCP server, tool schemas, stdio transport |

Everything else is Node built-ins: `node:zlib`, `node:fs`, `node:process`, `node:path`.

**Dev dependencies:**

| Package | Version | Purpose |
|---|---|---|
| `typescript` | `7.0.2` | Typecheck and build |
| `vitest` | `5.1.0` | Test runner |
| `@vitest/coverage-v8` | `5.1.0` | Coverage (version-matched to Vitest) |
| `@biomejs/biome` | `2.6.7` | Lint and format |
| `tsx` | `4.23.15` | Run TS directly during development |
| `@types/node` | `24.19.2` | Node typings (`node:fs`, `node:zlib`, …) |

No raster, canvas, or drawing library. The rasterizer is ours, because determinism and pixel-art semantics *are* the product.

> **Change — 2026-11-12:** `@types/node` was added. Phase 1 started with hand-written ambient declarations to avoid the dependency, but `@modelcontextprotocol/sdk`'s own declarations import `node:http`, `node:stream` and `node:process`, so the hand-rolled file made `src/mcp` untypecheckable. It is a dev dependency, so the one-runtime-dependency budget is untouched.

## Package Manager & Build

- **pnpm** (installed; single package, no workspace).
- Build: `tsc -p tsconfig.build.json` → `dist/` (ESM + `.d.ts`). **No bundler** — a bundler would fight the MCP SDK's optional subpath imports and inline a dependency we don't control.
- Dev execution: `tsx`, so the authoring loop never waits on a build.
- Bins: `px` → `dist/cli.js`, `px-mcp` → `dist/mcp/server.js`.

## Repository Layout

```
src/
  core/      indexed slot canvas, palette resolution, recipe AST + validation
  render/    op implementations, flatten, PNG encoder, debug sheet composer, animated HTML preview builder
  lint/      static pixel-art rules
  cli/       argument parsing, command wiring, output formatting
  mcp/       MCP tool definitions, transport, response shaping
  meta/      Godot 4 + generic metadata emitters
  palettes/  curated flat palettes and ramp derivation
  design/    declared intent, project style inheritance and validation
  brief/     local subject templates (no network)
  critique/  whole-image gap report and applyable fixes
test/
  unit/      per-op and per-rule tests
  lint/      one file per rule plus the debug sheet
  ops/       one file per op family
  mcp/       tool surface, parity, no-network guard
  palettes/  curated values and derivation
  design/    intent schema, inheritance, canonicalisation, authoring
  intent-passes/ declared design driving light, edges, values, harmonize
  brief/     local templates and no-write render views
  critique/  gap report, fix verb, stagnation, bounded responses
  art/       seven v1 assets plus seven v2 re-authored assets and score records
  goldens/   recipe → PNG SHA-256 fixtures
  benchmarks/ the four calibration assets and their transcripts
docs/        lint threshold rationale
opencode.json  project MCP registration for `px-mcp`
```

## Data Stores

None. The filesystem is the store: `.px.json` recipes in; PNG, `.meta.json`, and `.debug.png` out. No database, no cache, no persistent state beyond gitignored `.conductor/`.

## External Services

None at runtime. MCP transport is **stdio only** in Phase 1, consistent with local-only distribution. HTTP transport ships with publication, not before.

## Hosting & Deployment

Local only; not published in Phase 1. Invoked from the repo as `node dist/cli.js` (after `pnpm build`) or `pnpm exec tsx src/cli.ts` during development.

> **Correction — 2026-11-12:** an earlier revision said `pnpm exec px`. pnpm does not link a package's own bins, so that command fails with `Command "px" not found`; the `px` and `px-mcp` bins are for consumers of a published package, not for this repo. The MCP server is registered in `opencode.json` as `node dist/mcp/server.js` for the same reason.

## Test, Coverage, Lint, Format, Typecheck

| Concern | Command |
|---|---|
| Test | `pnpm test` (`vitest run`) |
| Watch | `pnpm test:watch` |
| Coverage | `pnpm coverage` (`vitest run --coverage`, v8) |
| Lint + format | `pnpm lint` (`biome check`) |
| Autofix | `pnpm format` (`biome format --write` + `biome check --write`) |
| Typecheck | `pnpm typecheck` (`tsc --noEmit`) |
| Build | `pnpm build` |

## Local Development Environment

Windows host, no containers. Node 24 already installed. No env files and no seed data — fixtures are committed `.px.json` recipes.

## Determinism Tooling

Every op has a golden fixture: a recipe plus the expected PNG SHA-256, committed as text. A determinism test re-renders and compares hashes, and CI asserts identical hashes on Windows and Linux. This is the one suite that can rot into a false pass, so it is treated as a first-class gate rather than an ordinary test.

**Dated note (2026-11-13).** The reactivity of a profile default to rendered bytes is now a determinism concern in its own right: `auto_outline`'s depth keys on the recipe version (`1`/`"1.0"` keep the historical 1 px, `"1.1"` takes `profile.outlineWidth`), so a change in what a version *means* is a byte-level change. Two networked scripts exist and neither is part of the build: `scripts/rubric.mjs` scores art through a vision model and `scripts/upscale.mjs` produces faithful nearest-neighbour views for that scoring. Both are human-run, imported by nothing, and must stay outside `pnpm verify` - the engine and its tests never take a network dependency.

**Dated note (2026-11-17).** The intent layer adds three local source modules (`src/design`, `src/brief`, `src/critique`) and three tool verbs (`px_brief`, `px_critique`, `px_fix`) with no runtime dependency. Schema 1.2 makes a declared `design` a byte-level input: it changes pass defaults, reported deviations and rendered output, so it is version-gated exactly like a profile default - older recipes are rejected rather than promoted. The project style file `px.style.json` is resolved relative to the recipe's directory, so a recipe moved into a scratch workspace needs its style copied with it; that is a path rule, not hidden state. Scoring of the v2 assets uses the same two faithful views and the same six anchors as before; the 4.0 gate remains hard and the measured result is recorded as failed in `test/art/scores.json`. **Clarification (2026-11-18, Phase 1 closeout audit):** the "4.0 gate remains hard / recorded as failed" wording above was superseded by the 2026-11-17 gate-reconciliation decision that binds acceptance to the publishable tier (mean >= 3.5 with no criterion below 3); the current gate is `pass` at mean 3.82 on `gemini-3.5-flash-lite`. The original sentence and its 2026-11-17 figures are retained as history.

**Dated note (2026-11-17, gate reconciliation).** The shipping quality gate is now the publishable tier in `docs/rubric.md` (mean >= 3.5 with no criterion below 3); the 4.0 exceptional tier stays documented as unreachable calibration evidence. The baseline for that gate is a single instrument: `scripts/rubric.mjs` with `gemini-4-hydrogen`, two faithful views, seven v2 assets, recorded in `test/art/scores.json`, with the two earlier records preserved as provenance. Coverage is now measured without the benchmarks project because v8 instrumentation inflates the wall-clock NFR-7 result; NFR-7 continues to be enforced uninstrumented by `pnpm verify`, and `package.json` plus the lockfile are unchanged.

**Dated note (2026-11-18, craft application).** The `gemini-4-hydrogen` instrument hit its free-tier daily quota (429 `RESOURCE_EXHAUSTED`, 20 requests/day, ~18 h reset) during the gate re-score. With explicit user authorization the instrument of record in `test/art/scores.json` was promoted to `gemini-3.5-flash-lite` for all 14 passes, and the record's metadata (`instrument.model`, `fallback_used`, `note`) plus the `rubric.test.ts` guard were updated to state this honestly. Scores do NOT transfer across instruments, so the re-scored result (mean 3.67, verdict `fail` on the floor clause) is comparable to the 3.25 baseline only directionally. The two prior records remain preserved as provenance. This is a deliberate, user-authorized deviation from the frozen-instrument rule in the track spec; no criterion score or rationale was hand-edited.

**Dated note (2026-11-18, gate close).** Track `20261118-gate-close-flash-lite` re-authored the humanoid and scene v2 recipes for consistent top-left lighting and re-scored the four affected passes on the `gemini-3.5-flash-lite` instrument of record. All three original below-floor `lighting=2` findings cleared; humanoid A regressed to `edge_language=2` and `palette_craft=2`. The scorer-recomputed verdict is `fail` at mean 3.73 — the 3.5 threshold is cleared but the floor clause binds — and the honest fail was accepted by explicit user decision. The ten unaffected passes are byte-identical. No engine, op, linter, rubric or dependency change was made; the stale `verdict.note` / `scored_by` free text was reconciled by the primary as a metadata-only edit, with no criterion score or rationale touched. The 3.67 result above is the prior track's point-in-time record; 3.73 is the current one. **Clarification (2026-11-18, Phase 1 closeout audit):** both "the ten unaffected passes are byte-identical" and "3.73 is the current one" were superseded by the 2026-11-18 publishable-gate-pass note below — a later track re-scored two passes and left the other twelve byte-identical, and the current verdict is `pass` at mean 3.82. The 3.67 and 3.73 figures are retained here as point-in-time history.

**Dated note (2026-11-18, publishable gate pass).** Track `20261118-gate-publishable-pass` re-authored the humanoid v2 palette as one coherent warm/cool hue-stepped steel family and re-scored only its two affected passes on the `gemini-3.5-flash-lite` instrument of record. Both prior below-floor humanoid A findings cleared (`edge_language` 2→3, `palette_craft` 2→4); the other twelve passes are byte-identical. The scorer-recomputed publishable gate is now `pass` at mean 3.82 with zero below-floor criterion scores; this supersedes the prior point-in-time 3.73 fail record and is not comparable to the old `gemini-4-hydrogen` 3.25 baseline. No engine, op, linter, rubric or dependency change was made; the primary reconciled only free-text metadata in `scores.json`. The primary additionally read the baseline and candidate A/B images directly before scoring (visual self-review gate).

**Dated note (2026-11-18, agent legibility verification).** Track `20261118-agent-legibility-verification` exercised the product success metric with a fresh, docs-only agent using MCP px tools first and a bounded CLI parity check: potion 9, sword 11, humanoid 12 and chest 11 calls (all ≤12), zero `OUT_OF_BOUNDS` / `ORPHAN_PIXEL` findings, and flash-lite `--dry-run` silhouettes 5/4/5/5. The honest decision is **PASS with disclosed residual strict-gate gaps**: humanoid and chest strict renders exited 3 (`E_LINT_GATE`) on craft findings (contrast, value collision, pillow shade); these are recorded, not hidden. No documentation fix was applied because the thresholds were already documented and the failures were craft choices, not a documentation gap. This is an evidence-only verification: no engine, CLI, MCP, op, linter, rubric, CI, score, recipe or dependency change, `test/art/scores.json` byte-identical at mean 3.82 `pass`, and the published gate untouched. Dry-run silhouette diagnostics are not comparable to published gate scores.

**Dated note (2026-11-19, engineering debt sweep).** Three accepted debt items were closed without changing product behavior: `scripts/**/*.mjs` (seven files, including the three under `scripts/calibrate/`) is now covered by Biome with zero findings and no rule weakened, no suppressions and no new dependency; twelve stale `.conductor/runs/*.json` records for already-archived tracks were removed from gitignored runtime state, leaving only the active track's run file; and this note records that point-in-time prose inside archived tracks (for example "score file untouched" or "ten unaffected passes") is historical, while the live truth is the publishable-gate `pass` at mean 3.82 and the twelve byte-identical unaffected passes described above. Archives remain frozen and byte-identical (215 files re-hashed, zero mismatches), `test/art/scores.json` is unchanged, and full `checkJs` typing of the scripts remains explicitly accepted debt rather than part of this sweep.

**Dated note (2026-11-19, Godot 4 export validation).** Track `20261119-godot-export-validation` exported the golden 16×16 hero fixture with `--export` and validated the metadata contract in real Godot `4.7.2.stable.mono.official.ed1daf0bf` using a headless GDScript validator: five assertions PASS (texture loads as full 16×16 canvas; texture path and `filter=false`/`centered=false` correct; `godot.offset == generic.origin == [-trim.x,-trim.y] == [-4,-4]`; anchor `pivot [8,8]` maps to local `[4,4]` inside the 8×8 trim box), with `GODOT_VALIDATION=PASS` and empty stderr. Exported PNG bytes equal the committed golden and remain unchanged after Godot import; metadata deep-equals `buildMetadata` and `recipe_hash` matches the canonical recipe. The honest decision is PASS. Two early validator-authoring defects (GDScript Variant inference and an incorrect trimmed-image dimension expectation) were corrected before the first clean run; no score, assertion result or expected export value was changed and no re-roll occurred. The plan's `--strict` variant exits 3 on the golden fixture's pre-existing lint warning, so the canonical non-strict export (exact golden bytes) was validated. No engine, metadata, CLI, MCP, op, linter, rubric, CI, score, recipe, golden, product-doc or dependency change was made; `test/art/scores.json` remains unchanged at mean 3.82 `pass`. Empty-trim assets, other Godot versions, GUI import and the other v2 assets remain unexercised limitations, not passes.

**Dated note (2026-11-19, animation foundations).** Recipe schema `1.4` adds an optional `frames` array while `LATEST_RECIPE_VERSION` deliberately stays `1.1`: frame 0 remains the existing top-level `layers`, additional frames share canvas/palette/design and compile through the same op pipeline, and lint findings carry an optional `frame` tag in deterministic frame order. `--export` on a framed recipe now writes a deterministic single-row `<stem>.sheet.png` plus an additive `<stem>.sheet.meta.json` block (frame index, id, rect, trim, origin, duration); no new CLI verb or MCP tool was added and single-frame exports are byte-identical. A two-frame `anim-duo` golden fixture with committed frame-0 and sheet digests proves determinism, and `docs/animation.md` documents the contract. Final checks: `pnpm verify` exit 0 (119 files / 1041 tests), scoped coverage 95.01% statements / 85.8% branches / 98.36% functions / 94.82% lines (gate 80%), goldens 1 file / 5 tests, rubric `mean 3.82 · pass` on `gemini-3.5-flash-lite`. No engine, op, linter-threshold, rubric, CI, score, archive, `hero.sha256`, product-doc or dependency change; `test/art/scores.json` remains `E5CCE080…828D`. Onion-skin playback, interpolation, timelines, tilemaps, GUI, translucent alpha, RNG, npm publish and non-Godot exports remain out of scope, and `duration` is recorded but not interpreted. **Superseded (2026-11-19, animation playback):** the onion-skin neighbor-strip view and the `timeline` projection just named as out of scope were delivered by track `20261119-animation-playback`; see the dated note below. Interpolation, tweening, playback runtime and the other listed items remain out of scope.

**Dated note (2026-11-19, animation playback).** Track `20261119-animation-playback` added two inspection surfaces on top of the schema-1.4 frame model. `--onion <index>` selects a compiled frame on a framed recipe and writes a deterministic three-panel prev | selected | next sibling PNG (`<stem>.onion<index>.png`) using the existing rasterizer and encoder; out-of-range panels are transparent and the caller's `--out` is never overwritten. It is a view, not a verb, and cannot combine with `--debug`/`--export` or the other views. Framed `--export` now also emits an additive `timeline` block in generic metadata with `index`, `id`, `duration_ms`, `start_ms`, a `total_ms`, and frame 0 contributing zero; single-frame exports emit no `timeline` key and stay byte-identical. `duration` remains a plain millisecond integer that is recorded, never interpreted. Both surfaces are exposed through CLI `--help`/`px_render` with an additive-only `v:1` envelope and no new tool or dependency. This note supersedes the out-of-scope declaration in the 2026-11-19 animation-foundations note above; onion-skin neighbor inspection and timeline metadata are now in scope, while interpolation, tweening, easing, a playback runtime or player UI, ghost overlays, GIF/APNG/video encoders and static HTML previews remain out of scope. Final checks: `pnpm verify` exit 0 (120 files / 1057 tests), scoped coverage 95.03% statements / 85.96% branches / 98.38% functions / 94.84% lines (gate 80%), goldens 1 file / 6 tests, rubric `mean 3.82 · pass` on `gemini-3.5-flash-lite`. `docs/animation.md` documents both contracts. No engine, op, linter-threshold, rubric, CI, score, archive, `hero.sha256`, `anim-duo.sha256`, `anim-duo.sheet.sha256`, product-doc, recipe-schema, frame-0-byte, sheet-packing or dependency change; `test/art/scores.json` remains `E5CCE080…828D` and the single runtime dependency remains `@modelcontextprotocol/sdk` 1.32.2.

**Dated note (2026-11-19, product documentation reconciliation).** Track `20261119-product-doc-reconciliation` reconciled the project-level documents with the animation work that already shipped: `conductor/product.md` no longer defers frames, sheet packing or the onion view, and its new dated note explicitly supersedes the 2026-11-18 deferral while naming PR #20 and PR #21; `conductor/product-guidelines.md` now defines `frame`, `timeline` and `onion view` consistently with `docs/animation.md`. The gitignored playback run record was closed to `status: "complete"` without being staged. No engine, CLI, MCP, test, CI, rubric, score, golden, archive, dependency or schema change was made; `pnpm verify` stayed at exit 0 (120 files / 1057 tests), protected-scope diff versus base `71e65a37` was empty, and `test/art/scores.json` remains `E5CCE080…828D`. The 2026-11-18 deferral note is retained as history and superseded, not rewritten.

**Dated note (2026-11-20, frame authoring).** Track `20261120-frame-authoring` adds the first new verb and MCP tool since the intent layer: `px frame <add|edit|remove|list|set-duration|move>` and its byte-parity MCP equivalent `px_frame` (the 12th tool). A pure core module `src/core/recipe/frames.ts` performs all mutations and validates before writing, so a failed command leaves the recipe byte-identical; the CLI adapter only parses and dispatches, and the MCP adapter only maps parameters to CLI argv. This supersedes the "no new CLI verb or MCP tool" wording in the 2026-11-19 animation notes, which described the `render`/onion inspection surfaces only. `docs/animation.md` documents the authoring contract. Final checks: `pnpm verify` exit 0 (123 files / 1105 tests), scoped coverage 94.89% statements / 85.81% branches / 98.3% functions / 94.69% lines (gate 80%), goldens 1 file / 6 tests. No product-doc, recipe-schema, render/export-semantic, golden, rubric, CI, score, archive or dependency change; the single runtime dependency remains `@modelcontextprotocol/sdk` 1.32.2. Playback runtime, interpolation and player UI stay out of scope.

**Dated note (2026-12-09, lint severity tiers).** Track `20261209-lint-severity-tiers` re-tiered the eleven lint codes (documented in the new "Severity tiers and what blocks" section of `docs/lint-thresholds.md`): `OUT_OF_BOUNDS` and `ORPHAN_PIXEL` are now `error` — they block every gated call unconditionally, the gate evaluating `lintBlocks(findings, effectiveStrict)` with no strict precondition — while five codes stay `warning` (blocking only at effective strict) and four stay `info` (never blocking). The style file gained an optional boolean `strict` key in `px.style.json` (design-style precedence, absent file/key = false; see the new section in `docs/art-profiles.md`), so effective strict is the per-call `--strict`/MCP `strict` OR the style default — a call can force strict on, never off. Codes, coordinates and messages are unchanged; only tiers, the gate condition and the `E_LINT_GATE` wording moved. Golden audit (Phase 3): audited before any regeneration — neither `hero` nor `anim-duo` (incl. sheet/onion hashes) emits `OUT_OF_BOUNDS`/`ORPHAN_PIXEL`, and rendered bytes do not depend on severity, so **no golden was re-baselined**; all six `.sha256` fixtures are byte-identical to base `9591e76b` and the goldens project passes unchanged (1 file / 6 tests).
**Dated note (2026-12-09, quality gate hygiene).** Track `20261209-quality-gate-hygiene` grew the personal corpus with two assets (`ember-slime`, a 24×24 three-frame sprite, and `forest-shrine`, a 160×96 landscape deriving `large`) and added `scripts/calls-report.mjs` (`pnpm calls:report`), a read-only human-run script outside `pnpm verify` that buckets every recorded transcript call as authoring (`init`/`draw`/`edit`/`fix`/`frame`/`anchor`), inspection (`inspect`/`validate`/`brief`/`critique`/`diff`) or output (`render`), with an unknown verb as a hard error rather than a silent bucket. The first measurement over 16 transcripts is 62 calls = 19 authoring / 27 inspection / 16 output; by set, v1 is 17/7/7 (31), v2 is 0/16/7 (23), and personal is 2/4/2 (8), reconciling exactly with every transcript on disk. No existing v1/v2 art record, `test/art/scores.json`, or `src/` file was changed by the track.
**Dated note (2026-12-10, recipe portability).** Track `20261209-recipe-portability` embeds the project style at init: when `init` (CLI, and MCP `px_init` through it) resolves a `@project` design style from an adjacent `px.style.json`, the parsed style is captured into `design.style_snapshot` and re-serialized canonically, so a lone `.px.json` is portable and renders byte-identically after moving — this supersedes, for such recipes, the 2026-11-17 note above saying a moved recipe needs its style copied with it. Resolution precedence in `resolveDesign` is explicit style path > embedded snapshot > adjacent `@project` file: under an explicit path, closed-key style validation of any snapshot is skipped but a present `design.style_snapshot` must still be an object (`normalizeDesign`'s record shape check applies for every style reference), a malformed snapshot under `@project` fails loudly with a `PxError` naming `design.style_snapshot` and never falls back to the adjacent file, and the snapshot is frozen at init — later `px.style.json` edits do not affect embedded recipes and nothing rewrites an existing embed. Explicit-path recipes are not embedded, and unembedded recipes resolve exactly as before; no corpus fixtures or `.sha256` goldens changed. The behavior is documented in `docs/art-profiles.md` ("Design style resolution: the embedded snapshot").

**Dated note (2026-12-10, animated HTML preview).** Track `20261209-animated-html-preview` adds `src/render/preview.ts`, a pure builder that turns compiled frame PNGs and optional declared durations into a deterministic self-contained HTML player (inline CSS/JS, base64 frames, no external references). `px render --html` and MCP `px_render` with `html: true` write the identical sibling `<stem>.html` beside the PNG through the same builder, and the envelope gains an additive `preview` receipt (`{out, bytes, sha256}`); without the flag nothing changes. A declared `duration` is honored as the frame's hold in the player only, with a 100 ms player-layer default where none is declared (frame 0 included), leaving compiler/renderer semantics, the recipe schema and the meta timeline unchanged. No new dependency was added — the player is a hand-written template string in the existing render layer — and identical inputs produce byte-identical HTML (no timestamps, paths or random ids). This supersedes the "player UI / static HTML previews remain out of scope" wording in the 2026-11-19 animation-playback note above insofar as the HTML preview player is concerned; GIF/APNG/video encoders, interpolation and editing/scrubbing in the player remain out of scope.

**Dated note (2026-12-10, Godot export hardening).** Track `20261210-godot-export-hardening` hardened the 2026-11-19 Godot validation with evidence only — no engine, metadata, CLI, MCP, golden, recipe, score or dependency change, and `test/art/scores.json` is byte-identical (`E5CCE080…828D`) before and after. All three canonical `--export` assets (golden hero 16×16, a new fully-transparent empty-trim fixture with trim `{0,0,0,0}` and offset `[0,0]`, and the v2 humanoid 32×32) PASS the same 20 headless GDScript assertions on Godot `4.7.2.stable.mono.official.ed1daf0bf` and on a downloaded official `4.5.2.stable.official.6ce3de25a` (zip sha256 verified against the godotengine GitHub release digest): full-canvas texture load, `texture_path`, `filter=false`, `centered=false`, `offset == origin == [-trim.x,-trim.y]`, and every anchor mapping inside its trim box. PNG and meta sha256 are byte-identical pre/post import on both versions for every asset, and the hero export remains byte-identical to the committed golden. Honest limitations carried forward, not passes: the editor GUI import path is unexercised (a pending-user checklist is recorded with the track evidence), only 4.7.2/4.5.2 of the 4.4.x–4.7 range were run, and the humanoid recipe still has no embedded style snapshot, so its direct export exits 1 `E_STYLE_MISSING` unless the root `px.style.json` is copied beside it (finding F1 in the track record). One validator-authoring defect (a runtime abort masked as PASS) was found, fixed, and recorded with both runs.

**Dated note (2026-12-10, scripts checkJs typing).** Track `20261210-script-typing-verify` closes the "full `checkJs` typing of the scripts remains explicitly accepted debt" item from the 2026-11-19 engineering-debt-sweep note above: all eight `scripts/**/*.mjs` files (`rubric.mjs`, `calibrate.mjs`, `rubric-report.mjs`, `calls-report.mjs`, `upscale.mjs`, and `calibrate/{ceiling,variants,views}.mjs`) are now under `checkJs` at strict parity with `tsconfig.json` via `tsconfig.scripts.json` — the strict flags mirror the main tsconfig (`strict`, `noImplicitOverride`, `noFallthroughCasesInSwitch`, `noUnusedLocals`, `noUnusedParameters`, Node types, `noEmit`) with no flag relaxed — enforced by `pnpm typecheck:scripts` chained into `pnpm verify` as `pnpm typecheck && pnpm typecheck:scripts && pnpm lint && pnpm test && pnpm build`. The bar is typecheck only: no script execution entered `pnpm verify`, so the 2026-11-13 rule that the networked scripts are human-run and must stay outside `pnpm verify` execution is unchanged, and `test/brief/no-network.test.ts` remains green. Typing is JSDoc annotations only (no `.ts` conversion, no build step, `node scripts/…` invocations unchanged, zero behavior change — leaf smoke outputs byte-identical and `test/art/scores.json` untouched). Suppression audit for the record: 0 `@ts-nocheck`, 7 one-line-justified `@ts-expect-error` (all checkJs `unknown` catch variables read verbatim), and 0 blanket `any` in JSDoc types.

**Dated note (2026-12-11, tilemap authoring).** Track `20261211-tilemap-authoring` adds schema 1.5 tilemaps in two forms — explicit `tiles` and auto `terrain` + `auto` (an 8-neighborhood same-terrain neighbor-mask table) — baked by the compiler as a bottom `tilemap` layer under every drawn layer, identical in every frame. Auto resolution is the pure `resolveAutoTiles` in `src/core/tilemap.ts`: deterministic (same grid and table, same tiles, input never mutated), `null` cells empty, and an unmatched mask always an `E_BAD_PARAM` from that single site, enforced both at normalize time and at compile time with no silent fallback. The feature is additive and version-gated like frames at 1.4: recipes without a tilemap, and every pre-1.5 recipe, compile byte-identically as before, and no new CLI verb, MCP tool or dependency was added.

**Dated note (2026-12-11, agent visual inspection).** Track `20261211-agent-visual-inspection` adds four additive verbs and MCP tools — `inspect-pixels`/`px_inspect_pixels`, `histogram`/`px_histogram`, `crop`/`px_crop`, `render-diff`/`px_render_diff` (tool count 12 → 16) — over a pure core module `src/core/inspect/` (`pixels.ts`: `PixelSurface`, `validateRect`, `inspectRegion`, `histogramRegion`, `diffSurfaces`; `crop.ts`: `cropSurfaceRgba`). The new operations carry distinct names because `inspect` (ASCII + legend) and `diff` (recipe-vs-PNG counts) already exist with different semantics, and the track is additive only — existing verbs are untouched. Reads come from a compiled recipe frame (default 0) or a strict px-written PNG; out-of-bounds regions are an `E_BAD_PARAM` error, never clamped (policy recorded in the track's Phase 1 evidence before Phase 2 built on it). Final checks: `pnpm verify` exit 0 (144 files / 1320 tests), scoped `src/core/inspect/**` coverage 91.75% statements / 81.94% branches / 100% functions / 90.69% lines (gate 80%), goldens and `test/art/scores.json` byte-identical to base. No dependency, recipe-schema, golden, rubric, CI or score change; the single runtime dependency remains `@modelcontextprotocol/sdk`. No GUI surface was added (RM-11 stays unpromoted).

**Dated note (2026-12-12, tilemap rubric coverage).** Track `20261212-tilemap-rubric-coverage` brings both shipped v1.5 tilemap modes under the rubric gate as scored-asset candidates: `meadow` (explicit `tiles` tilemap with drawn layers composited above the bottom tilemap layer) and `shore` (auto-terrain neighbor-mask tilemap with grass and sand terrains exercising corner, edge and interior masks), each with a committed per-asset `.sha256` golden that `test/art/assets.test.ts` re-render-checks. The rubric gate asset list is extended from seven to nine in `scripts/rubric.mjs` (`ASSETS`) and `assets.test.ts` discovery, and `scripts/rubric.mjs --dry-run` now works fully offline; `test/art/scores.json` and the seven scored assets remain byte-identical — no scores were fabricated, and a live scoring pass for the new assets is still pending a future credentialed run.

**Dated note (2026-12-12, agent discovery verbs).** Track `20261212-agent-discovery-verbs` adds one additive read-only discovery verb — CLI `catalog` / MCP `px_catalog` (tool count 16 → 17) — over the pure core module `src/core/inspect/catalog.ts`, which enumerates a recipe's *declared* parts, materials (palette families) and tilesets without compiling, complementing `px_inspect`'s render-derived measurements. Pinned semantics: kinds are `parts|materials|tilesets`; entries are `{name, …}` sorted by name in code-unit order (tileset ties by tilemap then index); `filter` is a case-sensitive substring on `name` only (absent lists everything, no match is `ok` with `entries: []`); unknown kind is `E_BAD_PARAM`, missing kind `E_USAGE`, missing file `E_FILE_NOT_FOUND`, and undeclared kinds (no parts, no tilemap) return an empty list. Phase 2 proved CLI↔MCP payload parity (all kinds, filters, `--strict` forwarding, help text), byte-identical repeated runs including scrambled declaration order, recipe/dir non-mutation, and a discover-only integration scenario (`test/integration/catalog-scenario.test.ts`) where an agent authors a validated, rendered edit using only catalog-discovered identifiers. Final checks: `pnpm verify` exit 0 (148 files / 1362 tests); `test/art/scores.json` and goldens byte-identical to the Phase 2 base. No dependency, recipe-schema, golden, rubric, CI or score change.

**Dated note (2026-12-12, tilemap-aware inspection).** Track `20261212-tilemap-inspection` extends the existing `px_inspect_pixels` MCP tool and its `inspect-pixels` CLI mirror with optional tile addressing — `layer`/`tile_col`/`tile_row`/`sub_rect` on MCP, `--layer`/`--tile-col`/`--tile-row`/`--sub-rect` on CLI — with no new verb (tool count stays 17) and non-tile payloads unchanged. The pure core is `inspectTileCell` in `src/core/inspect/tile.ts`, reusing the shipped RM-9 resolver semantics (an additive per-cell `resolveAutoTileCell` export exposes the neighbor mask; `resolveAutoTiles` behavior is unchanged). Identity is pinned: explicit cells return `{kind: "explicit", index, source}`, auto cells add `{terrain, mask}`, and empty cells return `index: -1` with null source/terrain/mask; the addressed cell defaults to the full cell, `sub_rect` narrows within it, and the payload gains `tile` + `rect` beside `pixels`/`counts`. Out-of-grid cells, non-tilemap or ambiguous layers, PNG tile addressing, and partial sub-cell rects are structured `E_BAD_PARAM`/`E_NO_SUCH_LAYER`/`E_USAGE` errors naming the bounds — never clamped or given fabricated identity. Final checks: `pnpm verify` exit 0 (152 files / 1407 tests), MCP↔CLI scenario proof over known explicit and auto cells, goldens and `test/art/scores.json` byte-identical to base. No dependency, recipe-schema, golden, rubric, CI or score change.

**Dated note (2026-12-12, tilemap-aware crop/diff/histogram).** Track `20261212-tilemap-crop-diff-histogram` extends the shipped tile addressing from `px_inspect_pixels` to `px_crop`, `px_histogram`, and `px_render_diff` and their CLI mirrors (`crop`, `histogram`, `render-diff`) — additive optional `layer`/`tile_col`/`tile_row`/`sub_rect` (MCP) and `--layer`/`--tile-col`/`--tile-row`/`--sub-rect` (CLI), no new verb (tool count stays 17) and non-tile payloads unchanged. Scope resolution is one shared core path: `resolveTileCellScope` (extracted from `inspectTileCell` in `src/core/inspect/tile.ts`, sole-tilemap default, layer disambiguation, sub-cell rect rules) plus `diffSurfacesRegion` in `src/core/inspect/pixels.ts`; crop writes exactly the cell PNG, histogram counts only the scope, and render-diff restricts `total`/`mismatched`/`bounds` to the scope (additive `rect` echo only when tile-addressed, after `canvas`; `equal`/`E_DIFF_SIZE` semantics unchanged). `px_crop` schema `required` loosens to `['out']` because tile addressing is the alternative scope (non-tile crop without `--region` still fails `E_USAGE`). Out-of-grid cells, non-tilemap/unknown layers, PNG-addressed tiles, and partial/OOB sub-rects are the same structured `E_BAD_PARAM`/`E_NO_SUCH_LAYER`/`E_USAGE` errors as inspection — never clamped, never fabricated. Final checks: `pnpm verify` exit 0 (155 files / 1454 tests), MCP↔CLI parity plus the AC-6 scripted scenario over one tilemap recipe, goldens and `test/art/scores.json` byte-identical to base. No dependency, recipe-schema, golden, rubric, CI or score change.

## Constraints

No third-party raster or image library. No browser surface. Binary alpha only. Recipes must round-trip through a hand-editable text format. Single runtime dependency is a budget, not a coincidence. Parts and materials are a schema 1.1 feature, so a `version: 1` document that declares them is rejected rather than silently promoted — promotion changed rendered bytes the moment a profile default keyed on the version.

## Rejected Alternatives

| Alternative | Why rejected |
|---|---|
| Python | Slower cold start on every MCP invocation; weaker single-command CLI story |
| Rust | Best determinism and speed, but materially slower iteration for a solo quality-first Phase 1 |
| Raw RGBA canvas | `auto_shade` and selective outlining degrade from exact to hex-matching heuristics |
| Vite as build tool | Browser-first, and there is no browser surface. Already present transitively via Vitest |
| tsup / esbuild bundling | Fights MCP SDK subpath resolution; inlines a dependency we don't own |
| npm or bun | Available, but pnpm gives stricter isolation for a package that must stay dependency-thin |
| `node:test` | Capable, but coarser watch and reporting ergonomics than Vitest |

## Upgrade & Maintenance Policy

The Node major is pinned and bumped deliberately, only after re-verifying golden hashes. `@modelcontextprotocol/sdk` is the sole runtime dependency, so its major versions get an explicit migration task rather than a blind bump. Dev dependencies may move within a major freely; `@vitest/coverage-v8` always tracks `vitest`.

## Open Questions & Assumptions

**Assumptions:**

1. zlib output is stable across Node 24 patch releases. The cross-OS hash CI fails loudly if that ever stops being true.
2. stdio-only transport is sufficient for the Phase 1 local workflow.
3. TypeScript 7's native compiler handles this project's declaration emit; verified in the scaffold task, with 6.x as the documented fallback.

**Open:** the coverage gate number and the CI provider are configured in the workflow step, not here.

## Recipe schema 1.2 (2026-11-13)

Track `20261113-surface-fidelity` introduced options that change pixels only when
used, so they are version-gated rather than backported: `texture` `fit: "region"`,
a derived palette family (`{ "derive": { "base", "stops" } }`), and `stroke`
`corner`/`cap`. `normalizeRecipe` accepts `"1.2"` and rejects those options under
`1`/`"1.0"`/`"1.1"` with `E_BAD_VERSION` and a hint naming `"1.2"`. Absent
options stay byte-identical, so `"1.1"` documents keep their digests.
