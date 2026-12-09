# Review: Animated HTML Preview

- **Track:** `20261209-animated-html-preview`
- **Type:** `feature`
- **Branch:** `feat/20261209-animated-html-preview`
- **Range:** `867ba37af14d5a4d4d90f673d1033f7211b138d7..723dfd2dba38660a60e516374ae5a1f7981d2603`
- **Date:** `2026-12-10`
- **Verdict:** `PASS WITH FINDINGS`

## Summary

The track delivers a deterministic, self-contained animated HTML preview
(`px render --html` / MCP `px_render html:true`) with full FR/NFR/AC
coverage and no changes to existing output bytes, goldens, schema, or
dependencies. The read-only reviewer raised two Low findings (a Play
dead-end at the last frame with loop off, and two unpinned combination
cases); both were validated against the code and fixed via the trivial-fix
fast path with tests, after which the full gate re-passed. No Critical,
High, or Medium findings remain.

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| test | `pnpm verify` (vitest) | pass — 127 files / 1170 tests | `verification/phase-R1.md` |
| coverage | _(not configured)_ | n/a | `conductor/workflow.md` |
| lint | `pnpm verify` (biome) | pass — 1 pre-existing warning outside diff (`test/recipe/version-1-2.test.ts:50`) | `verification/phase-3.md` |
| typecheck | `pnpm verify` / `pnpm typecheck` | pass | `verification/phase-R1.md` |
| build | `pnpm verify` / `pnpm build` | pass | `verification/phase-R1.md` |

## Requirements

| ID | Implemented by | Verified by | Status |
| --- | --- | --- | --- |
| FR-1 | P2.T1 | `test/integration/preview.test.ts` AC-1 | covered |
| FR-2 | P2.T2 | integration AC-2 + `test/mcp/reachability.test.ts` | covered |
| FR-3 | P1.T1 | unit timing tests + integration `[100,250,100]` | covered |
| FR-4 | P1.T1.2 | unit AC-4 structural test | covered |
| FR-5 | P1.T1.2 | unit AC-5 structural test | covered |
| FR-6 | P1.T1.2 | unit AC-6 test | covered |
| FR-7 | P1.T1.3 | unit golden rerun + CLI/MCP byte equality | covered |
| FR-8 | P2.T3, P3.T1 | help/MCP tests + `docs/animation.md` | covered |
| NFR-1 | P1–P3 | no `package.json`/lockfile change in range | covered |
| NFR-2 | P3.T2 | AC-8 test + full `pnpm verify`, goldens unchanged | covered |
| NFR-3 | P1 | 1-frame and 3-frame paths tested; linear by construction | covered |
| AC-1..AC-9 | P1–P3 | named tests per phase evidence | covered |

## Findings

### Critical

- <none>

### High

- <none>

### Medium

- <none>

### Low

- **F1 — Play on the last frame with loop off dead-ends**
  - **File:** `src/render/preview.ts:181-189`
  - **What:** `togglePlay` scheduled `DURATIONS[last]` then `advance()` stopped, with no visible replay.
  - **Why:** FR-4 play control appears to do nothing from the terminal state.
  - **Fix:** on Play from the last frame with loop off, reset `index = 0` and `show()` before `schedule()`. **Fixed in round 1.**
  - **Requirement:** FR-4
  - **Test gap:** structural assertion added in `test/render/preview.test.ts`.

- **F2 — Combination surface only partially pinned**
  - **File:** `test/integration/preview.test.ts:194-220`
  - **What:** view rejection was CLI-only; MCP `html:true`+view and `--html`+`--export` untested despite docs claims.
  - **Why:** parity held by inspection, but a future argv/guard change could break it silently.
  - **Fix:** added MCP rejection case (`E_USAGE`, no `.html`) and CLI `--html --export` case (both siblings + receipts). **Fixed in round 1.**
  - **Requirement:** FR-2, FR-8
  - **Test gap:** addressed by the two new cases.

## Overrides

- <none>

## Plan compliance

Every phase (1–3) has Result/Checkpoint/Evidence; all 22 tasks marked `[x]`
were implemented; the non-conductor diff is exactly the union of phase
Touches (plus the review-fix fast-path files above). No task was silently
dropped. The phase-3 `conductor/tech-stack.md` hunk was transferred to the
primary state commit (`723dfd2`) because the phase guard treats conductor
state as primary-owned; content unchanged.

## Out of scope

- Spec Goals mention the ember-slime corpus asset; evidence uses an
  equivalent synthetic 3-frame fixture. AC-1..AC-9 (binding) are verified.
- Phase-1 evidence overstates one test value (3600000 ms vs 60000 ms in the
  test); conductor prose, builder accepts any positive integer — no
  behavioral impact.
- GIF/APNG/video encoders, interpolation, in-player editing (spec
  Out of scope).

## Debt

- <none — both findings fixed in round 1; no deferred items, no issues filed>

## Doc sync

`none` — review fixes refine player behavior within the documented
semantics; `docs/animation.md` remains accurate.

## History

| Round | Verdict | Critical | High | Medium | Low | Fixed |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | PASS WITH FINDINGS | 0 | 0 | 0 | 2 | 2 |
