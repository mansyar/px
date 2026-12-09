# Phase 2 Verification — CLI + MCP Plumbing

- Track: 20261209-animated-html-preview — Animated HTML Preview
- Phase: 2 — CLI + MCP Plumbing
- Date: 2026-12-10
- Branch: `feat/20261209-animated-html-preview`
- Base commit: `571d721def68db8c23a12908d8041ca2cdb50840`
- Head commit: `25efaf899038d1bb927740e6ea58a22cab70be43` (implementation; tests at `276ac682de47e7a211e5f6aed5152cfe46fcb931`)

## Result

verified

`px render --html` and MCP `px_render` with `html: true` both write the sibling
`.html` preview with identical bytes, through the same `buildPreviewHtml`
builder. Without `--html` / `html: true`, no preview is written and the PNG
output is byte-identical.

## Commands

| Layer | Command | Exit | Summary |
|---|---|---:|---|
| test-first (red) | `pnpm vitest run test/integration/preview.test.ts test/mcp/reachability.test.ts` | 1 | 9 failed, 17 passed — `--html` unknown, no `previewPath` export, no MCP `html` schema, help missing `--html`; the view-rejection test passed vacuously on the unknown flag |
| verification | `pnpm vitest run test/integration/preview.test.ts test/mcp/reachability.test.ts` | 0 | 2 test files passed, 26 tests passed |
| typecheck | `pnpm typecheck` | 0 | `tsc --noEmit` clean |
| lint (first) | `pnpm lint` | 1 | Import order + formatting in the new `test/integration/preview.test.ts` only (plus one pre-existing warning, below) |
| lint (after fix) | `pnpm lint` | 0 | Clean except 1 pre-existing warning: `test/recipe/version-1-2.test.ts:50` non-null assertion (outside Touches, untouched) |
| verification (final) | `pnpm vitest run test/integration/preview.test.ts test/mcp/reachability.test.ts` | 0 | Re-run after the lint formatting fix: 2 files, 26 tests passed |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
|---|---|---|---|
| FR-1 | `px render --html` writes the sibling `.html` | `test/integration/preview.test.ts` AC-1 test: framed recipe (base + walk@250ms + pause undated) renders `out/hero.html` beside `out/hero.png`; embedded `FRAMES` decode to the per-frame PNGs compiled independently from the recipe on disk, in order; `DURATIONS` equals `[100, 250, 100]`; frame 0 equals the PNG output bytes | verified |
| FR-2 | MCP `px_render` `html: true` writes the same artifact through the same builder | AC-2 test: `callTool('px_render', { html: true })` file bytes equal the CLI `--html` bytes for the same recipe; `argvFor` forwards via `booleanFlag(argv, 'html', params.html)`, so it is the same argv path | verified |
| AC-1 | Framed recipe preview carries all frames in order with declared/default durations | AC-1 test above; `previewPath` unit assertions cover `hero.png → hero.html` and non-PNG append | verified |
| AC-2 | MCP bytes equal CLI bytes | AC-2 test above, plus the reachability MAPPINGS row proving `html` is declared in the schema and forwarded | verified |
| AC-8 | Without `--html`, output is unchanged and no `.html` appears | AC-8 test: no `plain.html`, envelope has no `preview` field, PNG bytes identical to the `--html` run's PNG | verified |
| FR-8 (partial) | `--help` and MCP descriptions mention `--html` / `html` | Help test asserts `--html` in `flags` and in the `px render` usage line; MCP test asserts `html` in the `px_render` description and `{ type: 'boolean', default: false }` in the schema | verified |

## Evidence paths

- `test/integration/preview.test.ts` — CLI/MCP integration coverage (9 tests)
- `test/mcp/reachability.test.ts` — exhaustive MAPPINGS row `{ flag: 'html', tool: 'px_render', params: { file: 'hero.px.json', out: 'hero.png', html: true } }`
- This file: `conductor/tracks/20261209-animated-html-preview/verification/phase-2.md`

## Deviations

- Envelope key: the preview receipt is additive under the key `preview`,
  mirroring the sheet shape `{ out, bytes, sha256 }`. Identical on CLI and MCP;
  no existing field changes when `--html` is absent (AC-8 test guards this).
- `--html` combined with a render view (`--blockout` / `--values` / `--onion`)
  is rejected with `E_USAGE` before anything is written, matching the existing
  view+debug/export guard style (decided interaction from the phase brief) and
  covered by a dedicated test asserting exit 1, `E_USAGE`, and no `.html`.
- `--html` remains allowed beside `--debug` / `--export`; the preview derives
  from `args.out` independently (covered by the `--html --debug` test).
- Static recipes take the uniform path: a one-frame player (`DURATIONS`
  `[100]`, covered by test). No lint gating was added for `--html`; lint gating
  remains specific to the `--export` sheet artifacts.
- No files outside the phase Touches were changed.

## Notes

- Frame PNGs are encoded per compiled frame (`rasterizeSlots` + `encodePng`,
  the same path `renderSheet` uses); the test asserts frame 0 equals
  `result.png`, guarding that reuse. Durations map declared frame `i` to
  `effective.frames[i-1]?.duration`, exactly as `renderSheet` does.
- `previewPath` is exported next to `sheetPath` in `src/cli/commands.ts`,
  mirroring local style, and is exercised directly by the integration test.
- Commits: `276ac68` test(cli): add failing animated preview integration tests;
  `25efaf8` feat(cli): write animated HTML preview on render --html and px_render html.

## Primary verification

- Command: `pnpm vitest run test/integration/preview.test.ts test/mcp/reachability.test.ts` — exit 0 (2 files, 26 tests passed), run by primary on reported head `25efaf8`.
- Command: `pnpm typecheck` — exit 0.
- Command: `pnpm exec biome check` on the six touched files — exit 0.
- `phase_guard.py` (phase 2, reported 25efaf8,276ac68): ok — clean tree (evidence ignored), no state/secret/outside-Touches violations, `can_squash: true`.
- Result: pass. AC-1, AC-2, AC-8 accepted on the integration/reachability evidence above.
