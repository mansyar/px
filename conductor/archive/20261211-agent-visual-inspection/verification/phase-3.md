# Phase 3 verification — CLI verbs + scenario proof + audits (P3.T1, P3.T2, P3.T3)

- Track: `20261211-agent-visual-inspection` — Agent Visual Inspection
- Phase: 3 — CLI Verbs + Scenario Proof + Audits; tasks P3.T1, P3.T2, P3.T3
- Date: 2026-12-11
- Branch: `feat/20261211-agent-visual-inspection`
- Base: `02d8574` (Phase 2 rollup; audit baseline `44021db`)
- Head (code commits): `440360d` scenario test, `5bb13cc` schema doc
  comments; evidence commit on top of those (the final JSON report lists
  every commit).
- Result: **verified** — all four operations reachable via CLI and MCP with
  identical payloads (P3.T1 matrix below, no gap found); the wrong-tile
  scenario completes through the MCP surface using only the new tools
  (AC-5); goldens/scores untouched and the full suite green (AC-6).

## Commands

| Command | Exit | Result |
|---|---|---|
| `pnpm exec vitest run --project unit --project integration --project mcp test/integration/inspect-scenario.test.ts test/mcp/inspect-pixels.test.ts test/mcp/crop-diff.test.ts test/mcp/anchor.test.ts` | 0 | 4 files / 16 tests passed — new scenario plus both MCP parity suites and the help/anchor enumeration |
| `pnpm verify` | 0 | typecheck, typecheck:scripts, lint (one pre-existing warning in `test/recipe/version-1-2.test.ts`, untouched), **144 test files / 1320 tests passed**, build. Run twice: on the working tree before commits and again on committed HEAD `5bb13cc` — both green (1319 baseline + 1 new scenario test). |
| `git diff --stat 44021db..HEAD -- test/art/scores.json test/goldens` | 0 | empty (no output) — quoted below |
| `git diff --stat 44021db..HEAD` | 0 | 26 files, +2727/−9 (pre-evidence stat quoted below) |

## Goldens / scores untouched (AC-6)

```
$ git diff --stat 44021db..HEAD -- test/art/scores.json test/goldens
(no output, exit 0)
```

The empty diff plus the full-suite pass (including the goldens project) is
the behavioural proof that no existing output changed.

## Acceptance criteria

| AC | Criterion | Evidence | Status |
|---|---|---|---|
| AC-5 | Agent-style scenario completes using only the new inspection tools (+ render infrastructure), with exact pixel/count/bounds assertions at each step | `test/integration/inspect-scenario.test.ts` → "locates a wrong tile, diffs the fix, and crops the repaired tile, via MCP only": 8×8 recipe, 4×4 blue-bordered tile with a 2×2 green block at (2,2) where red belongs; `px_inspect_pixels` on the rendered PNG returns exactly those 4 pixels as `{hex:'#00ff00', rgba:[0,255,0,255], index:null}` and no other green; `px_histogram` on the recipe reports the green entry `{index:1, count:4}`; after repainting red, `px_render_diff` gives `equal:false, mismatched:4, bounds:{x:2,y:2,width:2,height:2}`; `px_crop` of the block rect from the fixed recipe decodes to all `[255,0,0,255]`; repeat inspect is byte-identical and a repeated crop is byte-identical | pass |
| AC-6 | Additive only: zero behaviour change to existing verbs; existing goldens and `test/art/scores.json` unchanged | Goldens/scores diff above is empty; `pnpm verify` green (144 files / 1320 tests, incl. goldens project); additive-only stat below | pass |

## P3.T1 parity matrix

No gap was found, so per the brief no consolidated parity test was written;
the existing per-verb whole-envelope parity tests are the evidence, and the
help payload lists all four verbs.

| MCP tool | CLI verb | Parity evidence (whole-envelope MCP vs CLI) | CLI/integration evidence |
|---|---|---|---|
| `px_inspect_pixels` | `inspect-pixels` | `test/mcp/inspect-pixels.test.ts` → `px_inspect_pixels` parity cases (`mcpData`/`cliData`) | `test/integration/inspect-pixels.test.ts` (CLI), `test/unit/inspect-pixels.test.ts` (core) |
| `px_histogram` | `histogram` | `test/mcp/inspect-pixels.test.ts` → `px_histogram` parity cases | `test/integration/inspect-pixels.test.ts`, `test/unit/inspect-pixels.test.ts` |
| `px_crop` | `crop` | `test/mcp/crop-diff.test.ts` → "matches the crop CLI payload for the same inputs, with no image block" + argv-mapping case | `test/integration/crop-diff.test.ts`, `test/unit/crop.test.ts` |
| `px_render_diff` | `render-diff` | `test/mcp/crop-diff.test.ts` → "matches the render-diff CLI payload for the same inputs, with no image block" + argv-mapping case | `test/integration/crop-diff.test.ts`, `test/unit/crop.test.ts` |

Help audit: `src/cli/main.ts` `helpPayload` lists usage lines for all four
verbs (`px inspect-pixels …`, `px histogram …`, `px crop …`,
`px render-diff …`) with matching dispatch cases, and
`test/mcp/anchor.test.ts` asserts the exact help `commands` list including
all four. Enumeration suites (`test/mcp/reachability.test.ts`,
`test/mcp/parity.test.ts`, `test/smoke/mcp-stdio.test.ts`) pass at 16
tools/commands. The binding out-of-bounds policy (ERROR `E_BAD_PARAM`,
never clamp) is enforced at every layer — see Phase 1/2 evidence and the
unit/integration/MCP cases cited there.

## P3.T3 audits

### Additive-only stat (NFR-1)

`git diff --stat 44021db..HEAD` (before this evidence file), 26 files,
+2727/−9:

- New core: `src/core/inspect/pixels.ts` (+320), `src/core/inspect/crop.ts` (+32)
- Modified CLI/MCP (additive verbs only): `src/cli/args.ts`,
  `src/cli/commands.ts` (+237), `src/cli/main.ts`, `src/mcp/tools.ts` (+133)
- New tests: `test/unit/inspect-pixels.test.ts`, `test/unit/crop.test.ts`,
  `test/integration/inspect-pixels.test.ts`,
  `test/integration/crop-diff.test.ts`, `test/integration/inspect-scenario.test.ts`,
  `test/mcp/inspect-pixels.test.ts`, `test/mcp/crop-diff.test.ts`
- Enumeration/help-finder updates only: `test/mcp/anchor.test.ts`,
  `test/mcp/parity.test.ts`, `test/mcp/reachability.test.ts`,
  `test/smoke/mcp-stdio.test.ts`, `test/integration/preview.test.ts`,
  `test/integration/animated-export.test.ts`
- Conductor track files (`spec.md`, `plan.md`, `metadata.json`, `index.md`,
  `tracks.md`, `verification/phase-1.md`, `verification/phase-2.md`)

No existing verb's payload shape changed: the full suite (including
goldens) is green, and the only edits to pre-existing tests are the two
recorded Phase 2 help-finder predicate fixes
(`startsWith('px render')` → `startsWith('px render ')` in
`test/mcp/parity.test.ts`, `test/integration/preview.test.ts`,
`test/integration/animated-export.test.ts`) plus enumeration additions.

### Determinism (NFR-2)

Scenario step 6: a repeated `px_inspect_pixels` call returns byte-identical
envelope text, and cropping the same rect twice produces byte-identical
files. The Phase 1/2 unit and integration suites assert exact payloads,
counts and bytes throughout; the full `pnpm verify` run (1320 tests) is
green on two consecutive executions.

### Surface docs (NFR-3, "surface-doc note if docs exist")

No CLI-verb or MCP-tool enumeration exists outside `conductor/`, so no doc
edit was made:

- `glob README*` → no files (there is no `README.md`).
- `grep -rE 'px_inspect|px_histogram|px_crop|px_render_diff|inspect-pixels|render-diff' docs/` → no matches. (`docs/animation.md` mentions `px_frame`/`px_render` individually in context — not a tool list.)
- `grep -E 'px inspect|px_inspect|px histogram|px crop' AGENTS.md` → no matches.

### JSON schema docs (NFR-3)

`src/core/inspect/pixels.ts` documents the inspect/histogram JSON shapes in
its file header and carries JSDoc on `inspectRegion`, `histogramRegion`,
`diffSurfaces` and `validateRect`. The audit found five exported types/
functions without schema doc comments; comment-only JSDoc was added in
`5bb13cc` (deviation below): `SurfaceDiffBounds` (whose preceding comment
was the histogram-bucket text, now moved to `HistogramColor`),
`SurfaceDiff`, `HistogramColor` in `pixels.ts`, and `CroppedRgba` /
`cropSurfaceRgba` in `crop.ts`.

## Deviations (beyond the briefed Touches)

- `src/core/inspect/pixels.ts`, `src/core/inspect/crop.ts` — comment-only
  schema JSDoc for `SurfaceDiffBounds`, `SurfaceDiff`, `HistogramColor`,
  `CroppedRgba`, `cropSurfaceRgba` (P3.T3/NFR-3 authorizes this exact case;
  no behaviour change).
- No `src/cli/**` or `src/mcp/**` change: the P3.T1 audit found all four
  verbs reachable with identical payloads and listed in help, so there was
  no gap to fix and no consolidated parity test to add.
- No surface-doc edit: no verb/tool enumeration exists outside
  `conductor/` (grep evidence above).

## Files changed (Phase 3)

- `test/integration/inspect-scenario.test.ts` (new, P3.T2)
- `src/core/inspect/pixels.ts`, `src/core/inspect/crop.ts` (comments only, P3.T3/NFR-3)
- `conductor/tracks/20261211-agent-visual-inspection/verification/phase-3.md` (this file)

## Notes

- Evidence file is committed with the task commits (see header), not left
  for the primary state commit.
- One pre-existing lint warning remains in
  `test/recipe/version-1-2.test.ts` (`noNonNullAssertion`); untouched by
  this phase and `pnpm verify` still exits 0.
- Scenario test was written test-first and passed on first run against the
  Phase 1–2 implementation — the audit found no gap requiring a product
  fix.
