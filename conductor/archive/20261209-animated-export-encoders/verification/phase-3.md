# Phase 3 Verification — Documentation + Full Gate (GIF/APNG Animated Export)

- Track: `20261209-animated-export-encoders`
- Phase: 3 (`docs/animation.md` GIF/APNG export section, dated `conductor/tech-stack.md` note, full `pnpm verify` gate)
- Date: 2026-12-10
- Branch: `feat/20261209-animated-export-encoders`
- Base: `6d70f45f1494723dcd41fde033f627932b6cc34f`
- Head: `0a458fad4c62a739752e3ed1e587a9e867cdbc66` (task commits: `e2481adf23f24550c47951872d8a5b6caf0ace75` docs/animation.md export section, `0a458fad4c62a739752e3ed1e587a9e867cdbc66` tech-stack note; this evidence file is committed after that head)
- Result: pass

## Primary verification

| Command | Exit code | Result |
| --- | --- | --- |
| `pnpm verify` | 0 | typecheck (`tsc --noEmit`) clean; lint (`biome check .`, 241 files) 0 errors with the single baseline warning in `test/recipe/version-1-2.test.ts` (noNonNullAssertion, pre-existing and untouched — outside Touches); tests (`vitest run`) 131 test files / 1229 tests passed; build (`tsc -p tsconfig.build.json`) completed |
| Primary (orchestrator) independent rerun of `pnpm verify` | 0 | typecheck clean; lint 0 errors (baseline warning only); 131 files / 1229 tests passed; build completed. Task commits squashed into `2967244`. Note: `phase_guard.py` flags `conductor/tech-stack.md` as a state file, but the plan's Phase 3 Touches explicitly include it (P3.T2), so the change is intended |

## Acceptance criteria

| Criterion | Evidence | Result |
| --- | --- | --- |
| AC-7 docs/help surface | New `## Animated GIF and APNG export` section in `docs/animation.md` (immediately after "The animated HTML preview") documents `--gif`/`--apng` CLI siblings and MCP `px_render` `gif`/`apng` params, the additive `{out, bytes, sha256}` envelope receipts, forever-loop semantics, declared-or-100ms timing with GIF centisecond rounding/minimum and exact APNG milliseconds, recipe-palette encoding with the reserved transparency index and `E_BAD_PARAM` cap, transparent top-left padding, static-recipe one-frame loops, judgement-view `E_USAGE` conflicts and `--html`/`--export`/`--debug` combinability, byte-identical reruns with no timestamps, and the unchanged frame-0 PNG; a pointer sentence was also added to the worked-example paragraph. CLI `--help` and MCP descriptions were covered in Phase 2 (`conductor/tracks/20261209-animated-export-encoders/verification/phase-2.md`) | pass |
| AC-8 `--gif --html` combo | Already covered in Phase 2 and cited here: `--gif --apng --html` together write all three siblings with `gif`/`apng`/`preview` receipts (`test/integration/animated-export.test.ts`, recorded in `phase-2.md`); the full suite re-ran green under `pnpm verify` this phase | pass |
| NFR-1 no new dependencies | Dated `> **Change — 2026-12-10:**` note in `conductor/tech-stack.md` adjacent to the PNG encoding entry records the hand-written GIF89a (`src/render/gif.ts`) and APNG (`src/render/apng.ts`) writers as adding no dependencies and leaving the runtime dependency budget unchanged; `package.json` and the lockfile untouched this phase | pass |
| NFR-2 non-flag bytes unchanged | Full `pnpm verify` green (131 files / 1229 tests passed, including the goldens/determinism suites), proving existing non-flag render bytes are unchanged; no code, golden, or fixture file changed in this phase | pass |

## Evidence paths

- `docs/animation.md`
- `conductor/tech-stack.md`
- `conductor/tracks/20261209-animated-export-encoders/verification/phase-2.md` (cited for the Phase 2 `--gif --html` combo and help/MCP surface)
- `conductor/tracks/20261209-animated-export-encoders/verification/phase-3.md` (this file)

## Deviations

- None. The optional pointer sentence in the worked-example paragraph of `docs/animation.md` was added because it reads naturally beside the existing `--html` sentence; everything else follows the brief exactly, with no code or dependency changes.

## Notes

- AC numbering in the table follows the brief's labels (AC-7 docs/help surface, AC-8 `--gif --html` combo, matching the Phase 2 evidence); in `spec.md` the same pair of criteria appears as AC-8 (docs/help/MCP surface) and AC-7 (existing goldens plus the `--gif --html` combo) — both halves of the pair are covered above either way.
- The one lint warning (`test/recipe/version-1-2.test.ts` noNonNullAssertion) is the documented baseline, does not fail `pnpm verify` (exit 0), and that file was not touched (outside Touches).
- `pnpm verify` chain as run: typecheck → lint → test → build; 131 test files / 1229 tests passed in 43.83s.
