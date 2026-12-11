# Phase 1 Verification — Agent Visual Inspection

- Track: `20261211-agent-visual-inspection`
- Phase: 1 (P1.T1 core domain, P1.T2 CLI verbs, P1.T3 MCP tools)
- Date: 2026-12-11
- Branch: `feat/20261211-agent-visual-inspection`
- Base: `64c4b8f`
- Head: task commits on top of `64c4b8f` (evidence committed with the P1.T3 commit)
- Result: **verified** — `pnpm verify` green, goldens and scores unchanged

## Commands run

| Command | Exit | Result |
| --- | --- | --- |
| `pnpm verify` (foreground) | 0 | typecheck + typecheck:scripts clean; lint clean except 1 pre-existing warning (`test/recipe/version-1-2.test.ts` `noNonNullAssertion`, untouched by this phase); **140 test files / 1293 tests passed**; build clean |
| `pnpm vitest run test/integration/inspect-pixels.test.ts test/mcp/inspect-pixels.test.ts test/unit/inspect-pixels.test.ts test/mcp/reachability.test.ts test/mcp/parity.test.ts test/mcp/anchor.test.ts` | 0 | 6 files / 51 tests passed |
| `git diff --stat 44021db..HEAD -- test/art/scores.json test/goldens` | 0 | **(no output)** — goldens and `test/art/scores.json` unchanged |

## Acceptance criteria

| AC | Evidence | Result |
| --- | --- | --- |
| AC-1 exact pixels | Unit: rect `1,0,2,2` on a hand-built 4×3 surface asserted exactly, row-major, incl. `index`, `hex`, `rgba`, and `counts`. Integration: base-frame pixel `(2,0)` → `{x:2,y:0,index:1,hex:'#00ff00',rgba:[0,255,0,255]}`; frame addressed by index `1` and by id `'alt'`; PNG source pixel `(1,0)` → red with `index: null`. | pass |
| AC-4 histogram independent count | Unit recounts colors directly from the surface RGBA bytes (independent of the histogram implementation) and compares counts. Integration asserts the exact ordered `colors` array for the base frame and for a px-rendered PNG. Ordering: count desc, hex asc (null last), index asc. | pass |
| AC-6 green verify, goldens/scores unchanged | `pnpm verify` exit 0 (1293 tests). `git diff --stat 44021db..HEAD -- test/art/scores.json test/goldens` produced no output. | pass |

## Out-of-bounds policy

**ERROR — never clamp.** Any rectangle that is not fully inside the canvas is
rejected with `E_BAD_PARAM`; no partial read is ever returned.

- Rationale: an agent that asks for pixels outside the canvas must learn the
  read failed rather than silently receiving clamped/wrong pixels. This
  mirrors the existing `parseRegionFlag` policy for `px inspect`
  (`Region x,y,w,h is not inside the WxH canvas`, `E_BAD_PARAM`).
- Code: `validateRect` in `src/core/inspect/pixels.ts` throws `E_BAD_PARAM`
  when `w < 1 || h < 1 || x < 0 || y < 0 || x + w > width || y + h > height`
  (and also rejects non-integer rects). Both `inspectRegion` and
  `histogramRegion` call it; the CLI layer re-validates via
  `parseRegionFlag` before the core call.
- Tests: unit `rejects out-of-canvas rects with E_BAD_PARAM and never clamps`
  (`test/unit/inspect-pixels.test.ts`); CLI integration
  `rejects an out-of-canvas region with E_BAD_PARAM and never clamps`
  (`test/integration/inspect-pixels.test.ts`, region `7,0,2,1` on an 8×8 canvas).

## Naming rationale

- CLI verbs are `inspect-pixels` and `histogram` (MCP: `px_inspect_pixels`,
  `px_histogram`). The existing `inspect`/`px_inspect` verb returns an ASCII
  matrix plus legend, and `diff`/`px_diff` compares a freshly rendered recipe
  against a PNG; neither's name or behavior changes. The new names describe
  exact canvas-pixel reads, which is what an agent needs to verify its own
  rendering without reading pixels by eye.

## Payload shape note

The CLI success envelope spreads the payload at the top level (the existing
`successEnvelope` convention for every verb), so the brief's payload fields
(`source`, `canvas`, `rect`, `pixels`, `counts` / `colors`, `total`,
`transparent`, `painted`) appear as top-level envelope keys. `warnings` is
present only when non-empty, matching the other read verbs. MCP parity tests
compare the whole envelope, CLI vs MCP.

## Deviations (outside brief Touches, additive only)

| File | Why |
| --- | --- |
| `src/cli/args.ts` | Register `inspect-pixels`/`histogram` commands and the `--png` value flag (+ `ParsedArgs.png`) the verbs need. |
| `src/cli/commands.ts` | `runInspectPixels`/`runHistogram` plus the shared source-resolution helper (`resolvePixelSource`, `pixelRect`) shaped for Phase 2 reuse. |
| `src/cli/main.ts` | Dispatch cases and help usage lines for the two new verbs. |
| `test/mcp/anchor.test.ts` | Help `commands` enumeration extended with the two new verbs. |
| `test/mcp/parity.test.ts` | Tool count 12 → 14. |
| `test/mcp/reachability.test.ts` | `MAPPINGS` rows for `file`/`png`/`frame`/`region`/`strict` on both new tools; tool count 12 → 14. |
| `test/smoke/mcp-stdio.test.ts` | Exact stdio tool list 12 → 14 (`px_histogram`, `px_inspect_pixels`). |

No existing verb behavior changed; no goldens or scores touched; no new
runtime dependency.

## Notes

- Core engine: `src/core/inspect/pixels.ts` — pure, no filesystem or CLI/MCP
  imports. `PixelSurface { width, height, indices, rgba }`; recipe surfaces
  carry slot `indices` (`-1` transparent), PNG surfaces carry `indices: null`.
- Source selection is exactly one of `--file` (+ optional `--frame`, default
  0) or `--png`; both/neither is `E_USAGE` with a hint.
- Integration fixtures use connected paint so `px render`'s lint gate passes
  when producing the `--png` source fixture.
