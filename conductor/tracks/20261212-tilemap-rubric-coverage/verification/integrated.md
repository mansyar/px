# Integrated Verification — 20261212-tilemap-rubric-coverage

Date: 2026-12-12
Base: `3e457953bfe98aa071cf5a25885820d0b19bdca4` · Head at first integrated run: `f66ac98`

## Commands and results

| Layer | Command | Result |
| --- | --- | --- |
| typecheck | `pnpm typecheck` | pass (exit 0) |
| typecheck:scripts | `pnpm typecheck:scripts` (strict checkJs) | pass (exit 0) |
| lint | `pnpm lint` (biome) | pass — 1 pre-existing warning in untouched `test/recipe/version-1-2.test.ts:50` |
| test | `pnpm test` (vitest) | pass — 144 files / 1329 tests |
| build | `pnpm build` | pass (exit 0) |

Full chain: `pnpm verify`, exit 0.

## Runs

1. Phase 1 acceptance (orchestrator): `pnpm verify` green on final tree (one `test/benchmarks/performance.test.ts` 5s load-timeout flake on first attempt; passed alone and on full re-run — see phase-1.md).
2. Phase 2 subagent: `pnpm verify` exit 0 first run (see phase-2.md).
3. Integrated (orchestrator, HEAD `f66ac98`, clean tree): `pnpm verify` exit 0 — 144 files / 1329 tests.
4. Post-review-fix (orchestrator, after F1–F3): `pnpm verify` exit 0 — 144 files / 1329 tests, plus offline dry-run proofs (meadow exit 0, unknown exit 1) re-run unchanged.

## Cross-phase audits

- `git diff <base> -- src/` → empty (zero `src/` changes).
- `git diff <base> -- test/art/scores.json` + all seven existing asset dirs → empty (byte-identical; no fabricated scores).
- Change surface vs base: new `test/art/meadow/**`, `test/art/shore/**`; modified `test/art/assets.test.ts`, `scripts/rubric.mjs`; dated note in `conductor/tech-stack.md`; conductor track state. Nothing else.

## Summary

All configured verification layers pass on the final tree. No coverage gate is configured in `conductor/workflow.md`. No live/credentialed rubric scoring was run at any point (offline only; dry-run is the proof mechanism).
