# Review — Lint Severity Tiers (20261209-lint-severity-tiers)

- Reviewer: independent read-only `conductor-reviewer` subagent (native; the
  T3 delegate backend returned 503/401 credential errors during this round)
- Reviewed: `9591e76b…..5ddeaed` (branch `feat/20261209-lint-severity-tiers`)
- Verdict: **approve-with-nits**
- AC coverage: AC-1..AC-8 all **pass** (reviewer-confirmed independently)
- Date: 2026-12-09

## Findings

| # | Severity | Location | Finding | Disposition |
|---|---|---|---|---|
| 1 | minor | `src/cli/main.ts:179` | Gate-message count included every non-info finding; under non-strict an error-only block over-counted warnings (1 error + 1 warning → "2 lint findings block the command") | **Fixed** in `d939c98`: count = errors + (effective-strict ? warnings : 0); regression test added test-first (red: expected `1 lint finding`, got `2 lint findings block the command`) |
| 2 | nit | `src/cli/main.ts:105` | Help `exit_codes['3']` still read "lint gate under --strict" | **Fixed** in `d939c98`: "lint gate (errors always; warnings at effective strict)"; two pinning assertions updated |

## Reviewer-confirmed checks

- Only `OUT_OF_BOUNDS`/`ORPHAN_PIXEL` changed tier (both severity sites each;
  truncation markers carry `error` via `FindingCollector`); other 9 rules unchanged.
- `lintBlocks` unmodified; error-always / warning-strict / info-never intact.
- Style `strict`: boolean-only, absent = false, optional in closed keyset,
  design-style precedence, absent file/key never `E_STYLE_MISSING`.
- Effective strict at CLI gate + frame-sheet gate; MCP parity via argv; no force-off anywhere.
- Codes/coords/messages unchanged; goldens untouched and passing.
- Docs tier table matches `src/lint` severities; dated tech-stack note present.
- No debug/TODO/console.log in src; no secret/ACL exposure in touched surfaces.
- Reviewer re-ran: targeted suites, full vitest (1129), scoped coverage
  (`src/lint/` 97.44% stmts), tsc + build typecheck, biome — all clean
  (1 pre-existing warning in untouched `test/recipe/version-1-2.test.ts:50`).

## Post-fix verification (primary)

- `d939c98` fix committed test-first; `pnpm verify` re-run independently:
  exit 0, 123 files / 1130 tests passed (1129 + new regression test).
- Gate met (approve-with-nits, both findings fixed and re-verified); no
  re-review round required per workflow. `review_rounds: 1`.

No GitHub issues filed: both findings were fixed in-track; nothing deferred.

## Postscript — tower re-verification discrepancy & merge integration (2026-12-09)

- Tower re-ran `pnpm verify`: first run failed 1 test (1129 passed), second
  clean. Reproduced under external CPU load: `test/benchmarks/performance.test.ts`
  "2000 ops with parts, a full light pass and harmonize" fails intermittently
  (3/6 runs; median 547.6–575.3 ms vs 500 ms median-of-five budget; idle medians
  pass). Root cause: wall-clock budgets measured shared-machine load, not an
  engine regression. Fixed in `af4d6a2` (fastest-of-7 < 1.5× budget, median <
  2× budget; 6/6 under the same load, idle green). This also explains Phase 2's
  one unreproduced full-run failure.
- `origin/main` @ `e9b210a` integrated by merge (`0712c4f`); sole conflict
  `conductor/tech-stack.md` resolved keeping both 2026-12-09 dated notes.
- Final merged tree: `pnpm verify` exit 0 (125 files / 1145 tests); scoped
  coverage exit 0 (`src/lint/` 97.44% statements, `src/core/` 93.3%, gate 80%).
