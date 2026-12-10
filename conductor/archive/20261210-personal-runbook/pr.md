## Summary

Adds a personal runbook (`conductor/runbook.md`) capturing the daily dev loop, the `px` MCP server setup, tower operations, a dated gotcha log, and doctor recovery procedures — every command verified against `package.json`, `conductor/workflow.md`, and `opencode.json`. Docs-only: no code, test, script, or config changes.

## Track

- **ID:** `20261210-personal-runbook`
- **Type:** `chore`
- **Spec:** [`conductor/archive/20261210-personal-runbook/spec.md`](conductor/archive/20261210-personal-runbook/spec.md)
- **Plan:** [`conductor/archive/20261210-personal-runbook/plan.md`](conductor/archive/20261210-personal-runbook/plan.md)
- **Review:** [`conductor/archive/20261210-personal-runbook/review.md`](conductor/archive/20261210-personal-runbook/review.md)

## What happened

| Phase | Goal | Result | Checkpoint | Notes |
| --- | --- | --- | --- | --- |
| 1: Runbook core sections | Daily loop, MCP, tower sections + index link | verified | `9b4e626` | Doctor counts had drifted from the spec's snapshot; runbook documents fresh findings only |
| 2: Gotcha log, recovery, audits | Dated gotchas, doctor recovery, secret/diff audits | verified | `7907788` | §5 expected-outcome clarifying clause recorded as deviation |

## Requirements

- [x] `FR-1` — Runbook exists and is linked from `conductor/index.md` (AC-2)
- [x] `FR-2` — Daily loop: verify chain, no-network rule, status/doctor, track flow
- [x] `FR-3` — Tower ops: ledger, slots, report grammar, identity verification, send-failure fallback
- [x] `FR-4` — MCP `px` grounded in `opencode.json` with build prerequisite
- [x] `FR-5` — Dated gotcha log (2026-12-10) + maintenance rule
- [x] `FR-6` — Doctor recovery procedures with expected outcomes
- [x] `NFR-1` — No secret values, tokens, or credential material
- [x] `NFR-2` — Every command verified against repo ground truth
- [x] `NFR-3` — Zero behavior change (docs-only diff)
- [x] `AC-1` — `pnpm verify` exits 0
- [x] `AC-3` — Evidence lists each documented command + verifying source
- [x] `AC-4` — Gotcha entries + maintenance rule present
- [x] `AC-5` — Secret-pattern grep clean
- [x] `AC-6` — No `src/`/`test/`/`scripts/`/`package.json`/`opencode.json` changes

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| typecheck | `pnpm typecheck && pnpm typecheck:scripts` | pass | `verification/integrated.md` |
| lint | `pnpm lint` | pass (1 pre-existing warning, untouched) | `verification/phase-R1.md` |
| test | `pnpm test` | pass (131 files / 1234 tests) | `verification/integrated.md` |
| build | `pnpm build` | pass | `verification/integrated.md` |
| audits | credential grep + diff-stat vs `origin/main` | pass | `verification/phase-2.md` |

## Review

- **Verdict:** `PASS`
- **Rounds:** 1
- **Fixed:** 2 findings (both Low documentation nits, trivial-fix fast path)
- **Accepted/deferred:** 0 (see `review.md`)

## Deviations and risks

- Spec's doctor snapshot (1 error / 7 warnings) had drifted before execution; runbook §5 documents the fresh 2026-12-10 findings (1 error / 0 warnings) and instructs re-running doctor rather than trusting recorded counts. Low risk: procedure text only, no other track modified.
- `pnpm verify` hit flaky perf-benchmark failures under machine load in two primary runs (docs-only diff unaffected); green on re-run each time. CI may occasionally need a re-run for `test/benchmarks/performance.test.ts`.

## Follow-ups

- none

## Rollback

```bash
# Merge commit
git revert --no-edit -m 1 <merge-commit>

# Squash commit
git revert --no-edit <squash-commit>
```

Docs-only change; reverting removes the runbook and the index link. No migration, feature flag, or data considerations.
