# Phase 2 verification — crop + render-diff (P2.T1, P2.T2, P2.T3)

- Track: `20261211-agent-visual-inspection` — Agent Visual Inspection
- Phase: 2 — Crop Render + Render Diff (MCP); tasks P2.T1, P2.T2, P2.T3
- Date: 2026-12-11
- Branch: `feat/20261211-agent-visual-inspection`
- Base: `9fabe02` (Phase 1 squashed as `62e39f7`)
- Head (code commits): `b341160` core, `4c8d445` CLI, `81e23c0` MCP; evidence
  commit `f9c42a5`, plus this header-completion docs commit on top of it (the
  final JSON report lists every commit).
- Result: **verified** — AC-2 and AC-3 pass at unit, integration, and MCP
  layers; out-of-bounds is an error at every layer (never clamped); goldens
  and scores untouched.

## Commands

| Command | Exit | Result |
|---|---|---|
| `pnpm vitest run test/unit/crop.test.ts test/integration/crop-diff.test.ts test/mcp/crop-diff.test.ts` | 0 | 26 tests passed (new suites, product code in place) |
| `pnpm vitest run test/mcp/reachability.test.ts test/mcp/parity.test.ts test/mcp/anchor.test.ts test/smoke/mcp-stdio.test.ts` (+ preview/animated-export) | 0 | enumeration suites pass at 16 tools |
| `pnpm verify` | 0 | typecheck, typecheck:scripts, lint (one pre-existing warning in `test/recipe/version-1-2.test.ts`, untouched), **143 test files / 1319 tests passed**, build. Run twice: once before commits and once on final HEAD — both green. |
| `git diff --stat 44021db..HEAD -- test/art/scores.json test/goldens` | 0 | empty (no output) — re-run after all Phase 2 commits, still empty |

## Acceptance criteria

| AC | Requirement | Evidence (test file → case) |
|---|---|---|
| AC-2 | Crop render equals the corresponding slice of the full render (FR-2, FR-5) | `test/integration/crop-diff.test.ts` → "AC-2: writes a PNG whose decoded pixels exactly match the source rect"; `test/unit/crop.test.ts` → "returns the exact sub-rectangle rgba in row-major order", "crops a full-canvas rect without altering bytes", "preserves alpha bytes exactly"; `test/integration/crop-diff.test.ts` → "crops a declared frame by id and records frame_id in the source", "crops a PNG source" |
| AC-3 | Diff reports exactly the known changed pixels for a known edit, and an empty diff for identical inputs (FR-3) | `test/unit/crop.test.ts` → "AC-3: counts mismatches and returns tight bounds", "counts an alpha-only difference as a mismatch", "AC-3: reports equal surfaces with null bounds"; `test/integration/crop-diff.test.ts` → "AC-3: reports exact mismatch count and tight bounds for frame alt vs base PNG" (4 mismatched, bounds `{x:0,y:0,width:3,height:3}`), "AC-3: reports equal=true, mismatched=0, bounds=null for an identical render" |
| AC-3 (error path) | Size mismatch is an error, not a partial diff | `test/unit/crop.test.ts` → "AC-3: throws E_DIFF_SIZE when dimensions differ"; `test/integration/crop-diff.test.ts` → "AC-3: rejects a size-mismatched PNG with E_DIFF_SIZE" |
| P2.T3 | MCP verbs `px_crop` / `px_render_diff` mirror CLI exactly, no image blocks | `test/mcp/crop-diff.test.ts` → "matches the crop CLI payload for the same inputs, with no image block", "maps every px_crop parameter to its CLI flag", "matches the render-diff CLI payload for the same inputs, with no image block", "maps every px_render_diff parameter to its CLI flag" (whole-envelope parity via `mcpResult`/`cliData`) |

Required-flag errors (also covered): `crop` missing `--region` / `--out` /
both `--file` and `--png` → `E_USAGE`; `render-diff` missing `--png` / `--file`
→ `E_USAGE` (`test/integration/crop-diff.test.ts`).

## Out-of-bounds policy (binding from Phase 1)

Out-of-bounds rectangles are an **ERROR (`E_BAD_PARAM`), never clamped**, at
every layer — `cropSurfaceRgba` calls `validateRect`, and the CLI validates via
`parseRegionFlag` before cropping:

- `test/unit/crop.test.ts` → "AC-2: rejects an out-of-bounds rect with E_BAD_PARAM and never clamps"
- `test/integration/crop-diff.test.ts` → "AC-2: rejects an out-of-bounds region with E_BAD_PARAM (never clamped)"
- `test/mcp/crop-diff.test.ts` → "surfaces an out-of-bounds region as E_BAD_PARAM"

## Goldens / scores untouched

Additive change only — no existing verb, golden, or score changed:

```
$ git diff --stat 44021db..HEAD -- test/art/scores.json test/goldens
(no output)
$ git diff --stat HEAD -- test/art/scores.json test/goldens
(no output)
```

Re-run after the Phase 2 commits were made: still empty (no output, exit 0).

## Implementation notes

- `cropSurfaceRgba(surface, rect) -> {width, height, rgba}` in new
  `src/core/inspect/crop.ts`; it calls `validateRect` from
  `src/core/inspect/pixels.ts` so the Phase 1 policy is inherited, and returns
  the exact row-major RGBA slice.
- `diffSurfaces(a, b)` lives in `src/core/inspect/pixels.ts` (not `crop.ts`):
  it is a surface-vs-surface predicate over the same `PixelSurface` type and
  `PxError` vocabulary Phase 1 defined there, and keeping `crop.ts`
  single-purpose avoids a crop module importing diff semantics. Throws
  `E_DIFF_SIZE` on dimension mismatch; RGBA byte compare including alpha;
  `bounds` is the tight box or `null` when equal.
- CLI `crop` writes via the existing strict `encodePng(width, height, rgba)`
  from `src/render/png.ts`, so **no `src/render/region.ts` change was needed**.
  `resolvePixelSource` was refactored into `resolveRecipePixelSource` /
  `resolvePngPixelSource` helpers so `render-diff` can rasterize the recipe
  side while decoding the comparison PNG with the same strict reader `diff`
  uses; behaviour of `inspect-pixels`/`histogram` is unchanged (their suites
  pass).
- Payloads: `crop` → `{source, canvas:{width,height}, rect:{x,y,w,h}, out,
  width, height, bytes}` (`frame_id` present in `source` only when the frame
  has an id); `render-diff` → `{source, png, canvas:{width,height}, equal,
  total, mismatched, bounds}`.
- MCP: `px_crop(file, png, frame, region, out, strict)` and
  `px_render_diff(file, frame, png, strict)` are thin `argvFor` adapters like
  Phase 1; only `px_render` attaches image blocks, so neither new verb returns
  one.

## Deviations (beyond the briefed Touches)

- `src/cli/args.ts` — added `crop` and `render-diff` to `COMMANDS` only
  (`--out`/`--png`/`--region` flags already existed).
- `src/cli/commands.ts` — `runCrop` / `runRenderDiff`; extraction of
  `resolveRecipePixelSource` / `resolvePngPixelSource` from
  `resolvePixelSource` (behaviour-preserving).
- `src/cli/main.ts` — dispatch cases + two help usage lines.
- Enumeration tests 14 → 16 tools / commands:
  `test/mcp/reachability.test.ts` (new mapping rows for every new param plus
  strict rows, length 16), `test/mcp/parity.test.ts` (length 16),
  `test/mcp/anchor.test.ts` (help command list gains `crop`, `render-diff`),
  `test/smoke/mcp-stdio.test.ts` (sorted tool list gains `px_crop`,
  `px_render_diff`).
- `test/mcp/parity.test.ts`, `test/integration/preview.test.ts`,
  `test/integration/animated-export.test.ts` — help-finder predicates changed
  from `startsWith('px render')` to `startsWith('px render ')` so they keep
  matching the `px render` line now that `px render-diff` sorts before it.
- No `src/render/region.ts` change: `encodePng` already accepts raw RGBA.

## Files changed

- `src/core/inspect/crop.ts` (new), `src/core/inspect/pixels.ts`
- `src/cli/args.ts`, `src/cli/commands.ts`, `src/cli/main.ts`
- `src/mcp/tools.ts`
- `test/unit/crop.test.ts` (new), `test/integration/crop-diff.test.ts` (new),
  `test/mcp/crop-diff.test.ts` (new)
- `test/mcp/reachability.test.ts`, `test/mcp/parity.test.ts`,
  `test/mcp/anchor.test.ts`, `test/smoke/mcp-stdio.test.ts`,
  `test/integration/preview.test.ts`, `test/integration/animated-export.test.ts`

## Notes

- Evidence file is committed with the task commits (see header), not left for
  the primary state commit.
- One pre-existing lint warning remains in
  `test/recipe/version-1-2.test.ts` (`noNonNullAssertion`); untouched by this
  phase and `pnpm verify` still exits 0.
- `pnpm verify` was run synchronously in the foreground before the commits and
  again on final HEAD (143 files / 1319 tests, exit 0 both times).
