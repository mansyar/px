# Integrated Verification — Tilemap-Aware Inspection

| Field | Value |
|---|---|
| Track | 20261212-tilemap-inspection — Tilemap-Aware Inspection |
| Date | 2026-12-12 |
| Branch | `feat/20261212-tilemap-inspection` |
| HEAD at run | `4df213f` (both phase checkpoints accepted: `1ddedc5`, `e095336`) |
| Command | `pnpm verify` (per `conductor/workflow.md`) |
| Exit code | 0 |

## Result

`pnpm verify` passed end to end on the integrated branch:

- `tsc --noEmit` (typecheck): pass
- `tsc -p tsconfig.scripts.json --noEmit` (typecheck:scripts): pass
- `biome check .` (lint): pass with 1 warning — the pre-existing
  `lint/style/noNonNullAssertion` in untouched
  `test/recipe/version-1-2.test.ts:50` (present before this track; also
  recorded at both phase closes)
- `vitest run`: **152 test files / 1407 tests passed**
- `tsc -p tsconfig.build.json` (build): pass

Phase evidence: `verification/phase-1.md` (AC-1..AC-4),
`verification/phase-2.md` (AC-5, AC-6, byte-identity audit, scenario
proof). Both phases carry primary-verification sections based on
independent primary `pnpm verify` runs.
