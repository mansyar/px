# Phase 3 verification — Golden audit/re-baseline, `E_LINT_GATE` wording, docs

- Track: `20261209-lint-severity-tiers` (Lint Severity Tiers)
- Phase: 3 — Golden audit, gate wording, documentation, full verification
- Date: 2026-12-09
- Branch: `feat/20261209-lint-severity-tiers`
- Base commit: `a207c366e6ed71e791303da2f281fdccea9ce2e5`
- Head commit (implementation): `dc96b30`
  (`feat(docs): re-baseline goldens, fix lint gate text, document severity tiers`).
  This evidence file is finalized in a follow-up documentation commit on the
  same branch.
- Result: **verified**

## Commands run

| Layer | Command | Exit | Summary |
|---|---|---:|---|
| goldens (audit, before any change) | `pnpm exec vitest run --project goldens` | 0 | 1 file passed, 6 tests passed — no failure to explain |
| routed fix (red, before fix) | `pnpm exec vitest run test/art-lint/attribution.test.ts` | 1 | 1 failed / 9 passed — exactly the `OUT_OF_BOUNDS`/`ORPHAN_PIXEL` tier pin (`warning` expected, `error` actual) |
| wording (test-first red) | `pnpm exec vitest run test/lint/feedback-cli.test.ts` (after adding the new hint/message assertions, before source edits) | 1 | 1 failed / 20 passed — `expected 'Fix the warnings above, or drop --stric…' to contain 'always block'` at `feedback-cli.test.ts:252` |
| wording + routed fix (green) | `pnpm exec vitest run test/lint/feedback-cli.test.ts test/art-lint/attribution.test.ts test/unit/errors.test.ts` | 0 | 3 files passed, 39 tests passed |
| full verify (exact contract) | `pnpm verify` | 0 | `tsc --noEmit` clean; `biome check .` 229 files, 1 pre-existing warning in untouched `test/recipe/version-1-2.test.ts:50` (`noNonNullAssertion`); `vitest run` 123 files / 1129 tests all passed; build typecheck clean |
| coverage (exact contract) | `pnpm exec vitest run --coverage --project unit --project integration --project smoke --project goldens` | 0 | Overall 94.91% statements / 85.88% branches / 98.3% functions / 94.71% lines. Gate areas (80%): `src/lint/` 97.44 / 88.91 / 95.65 / 97.28; `src/core/` 93.3 / 82.69 / 97.63 / 93.16 (`core/ops` 96.5 / 87.35 / 99.19 / 96.25; `core/recipe` 91.42 / 85.03 / 98.63 / 91.25) — every metric above the gate |

Phase 2's one unreproduced full-run failure did not recur: this phase's
`pnpm verify` full run is 1129/1129 green on the first run (1128 passing in
Phase 2 plus the now-fixed attribution pin). No flake was observed or needed
to be recorded.

## P3.T1 — Golden audit (FR-6, AC-5)

Mechanism (`test/goldens/render.test.ts`): each test renders a fixture through
the pure core functions (`renderRecipe`, `renderSheet`, `renderOnion`) and
compares the PNG bytes' SHA-256 against a committed `.sha256` file. The test
file states goldens are never refreshed automatically; re-baselining is a
deliberate manual act requiring a dated tech-stack note (see `conductor/workflow.md`:
a determinism mismatch is a failure, not a baseline refresh). Lint severity
cannot change PNG bytes, and sheet-artifact suppression lives in the CLI
gate (`src/cli/commands.ts`), not in `renderSheet`.

Audit sequence: ran the goldens project **before changing anything** — 6/6
passed, zero failures. Then measured each fixture's lint findings directly
(`parseRecipe` → `compileRecipeFrames` → `lintCompiledFrames`):

| Fixture | Committed hash | Findings at head | Change under this track | Verdict |
|---|---|---|---|---|
| `hero.sha256` | unchanged | `LOW_CONTRAST` warning, `DITHER_NOISE` info | None — no `OUT_OF_BOUNDS`/`ORPHAN_PIXEL` finding, so the Phase 1 promotion cannot touch it | Unchanged, passes |
| `anim-duo.sha256` | unchanged | frame 0 and frame 1 each: `LOW_CONTRAST` warning, `SILHOUETTE_LOSS` warning, `BANDING` info | None — same reason, both frames | Unchanged, passes |
| `anim-duo.sheet.sha256` | unchanged | (sheet bytes from `renderSheet`; findings as above) | None — bytes are severity-independent; suppression is a CLI concern, not in this path | Unchanged, passes |
| `anim-duo.onion0.sha256` | unchanged | (same) | None | Unchanged, passes |
| `anim-duo.onion1.sha256` | unchanged | (same) | None | Unchanged, passes |

Cross-checks: `git diff 9591e76b7b13b150ea280dd484eee656bb702e0c -- test/goldens`
is empty before and after this phase; the Phase 1 diff (`c24b812`) changed
only the two severity strings in `src/lint/bounds.ts`/`src/lint/orphan.ts`
(codes, coordinates, messages, evaluation untouched). Every golden therefore
classifies as **no change** — there is no severity/order/exit/artifact hunk to
explain, and nothing unexplained. (The brief's `severity / order / exit /
artifact-suppression` classification applies vacuously: zero affected goldens.)

## P3.T2 — Re-baseline (FR-6)

No regeneration was performed and no `.sha256` value was hand-edited:
audited fixtures are byte-identical, and the test's only sanctioned path is
deliberate manual re-baseline, which had nothing to apply to. Unaffected
goldens remain byte-identical by construction (empty diff above).

Added the dated 2026-12-09 note to `conductor/tech-stack.md` (Determinism
Tooling section) recording the re-tiering, the style `strict` default, and
that the audit found no golden to re-baseline and why (neither fixture emits
the promoted codes; rendered bytes are severity-independent; hashes identical
to base `9591e76b`, goldens project 1 file / 6 tests).

## P3.T3 — `E_LINT_GATE` remediation text (FR-8)

Test-first: grep across `test/` found no assertion pinning the old hint text
verbatim; the one related pin is `test/lint/feedback-cli.test.ts:251`
(`error.hint` contains `--strict`). Extended that strict-mode test with three
assertions — hint contains `always block`, hint contains `px.style.json`,
message does **not** contain `block under --strict` — and observed red
(above) before touching source.

New hint (`src/core/errors.ts`, `ERROR_HINTS.E_LINT_GATE`):

> Fix the blocking findings above. Dropping --strict only unblocks warnings, and only when the style profile does not also enable strict; turning off strict in px.style.json unblocks warnings too. Error findings always block.

It covers all three remedies accurately: fix the blocking findings; dropping
`--strict` unblocks warnings only (and only when the style profile does not
also enable `strict`); turning off profile `strict` unblocks warnings too;
error findings always block.

Gate message (pre-approved declared deviation, `src/cli/main.ts:182`):
`` `${blocking} lint finding(s) block under --strict` `` →
`` `${blocking} lint finding${s} block${s} the command` `` ("1 lint finding
blocks the command" / "2 lint findings block the command"). True in all three
blocking cases (flag, profile, error-only). Message-only: gate logic, counts,
exit code and envelope shape untouched; no test pinned the old message.

## P3.T4 — Docs (FR-7, AC-6)

- `docs/lint-thresholds.md`: new "Severity tiers and what blocks (2026-12-09)"
  section — the 11-rule tier table (error: `OUT_OF_BOUNDS`, `ORPHAN_PIXEL`;
  warning: `LOW_CONTRAST`, `VALUE_COLLISION`, `PILLOW_SHADE`,
  `RAMP_NONMONOTONIC`, `SILHOUETTE_LOSS`; info: `JAGGY_LINE`, `BANDING`,
  `DITHER_NOISE`, `CLUSTER_THIN`), verified rule-by-rule against the
  `severity` declarations in `src/lint/*.ts` / `LINT_RULES` (not copied from
  the brief); blocking semantics (error always, warning at effective strict,
  info never; error-first ordering per `SEVERITY_RANK`); the strict opt-in
  (CLI `--strict`, style `strict: true` beside the recipe or in the resolved
  design style, MCP `strict` param; per-call forces on, never off).
- `docs/art-profiles.md`: new "The `strict` style key" section — boolean
  only (`E_BAD_PARAM` otherwise), absent = false, resolution (design style
  wins; else recipe-directory `px.style.json`; absent file/key = false,
  never `E_STYLE_MISSING` from the fallback — `resolveStyleStrictDefault`,
  `src/core/design.ts:273`), one-way per-call semantics, errors block
  regardless.
- `src/mcp/tools.ts` (pre-approved declared deviation, description only):
  the shared `STRICT` schema description said "defaults to false" with no
  style fallback. Now: "Fail the call when a lint finding blocks; defaults
  to false unless the style profile enables strict. Error findings always
  block." No behavior change (`default: false` and argv forwarding untouched).

## Routed fix — attribution tier pin

`test/art-lint/attribution.test.ts` "pins the severity of every code" still
expected `OUT_OF_BOUNDS`/`ORPHAN_PIXEL` at `warning` (Phase 1 leftover).
Updated both pins to `error` (test-only, assertion-level; red captured
above, green in the 39-test run and in `pnpm verify`). No other failure in
the full suite traced to this track's severity/exit changes — the only
failure at base was this pin, and `pnpm verify` is now fully green.

## Deviations (all pre-approved in the brief, declared here)

1. `src/cli/main.ts` gate-message wording — message-only neutralization (above).
2. `src/mcp/tools.ts` `strict` schema description text — description-only (above).
3. `test/lint/feedback-cli.test.ts` assertions extended to pin the new
   hint/message wording (test-first; the pre-existing `--strict` assertion
   is retained and still passes).
4. `test/art-lint/attribution.test.ts` tier pins `warning` → `error` (routed fix).
5. P3.T2 produced no golden regeneration (audit found zero affected fixtures);
   the prescribed implementation-commit subject says "re-baseline goldens" —
   the commit body records that the audit found nothing to re-baseline.

Nothing outside Touches was modified: `lintBlocks`, the resolver and all
gate logic are untouched; no `plan.md`/`metadata.json`/`tracks.md`/`.conductor`
state edits; no push, no PR.

## Unverified / limitations

- MCP `strict` *description* text is exercised only as schema surface; MCP
  behavior parity itself was verified in Phase 2 and is covered again by the
  full suite in `pnpm verify` (reachability tests green), but no new
  description-specific assertion was added.
- Golden determinism was verified on this machine (goldens project in both
  the audit run and the coverage run, plus `pnpm verify`); the separate CI
  determinism step (`.github/workflows/ci.yml`, `vitest run --project goldens`
  on the runner) was not executed here.
- Coverage percentages are from the scoped contract command (unit +
  integration + smoke + goldens, benchmarks excluded per `conductor/workflow.md`);
  the uninstrumented full suite runs under `pnpm verify`.
- The pre-existing Biome warning in `test/recipe/version-1-2.test.ts:50`
  (`noNonNullAssertion`) is untouched and unrelated; `pnpm verify` still
  exits 0 with it, as in Phases 1–2.

## Primary verification

- Verified by: primary implementer (independent re-run, 2026-12-09T12:10:50Z)
- Result: **pass**
- Head verified: `77fe805abb39eba45f5d5ce7bfa6ebe95ca75872` (implementation `dc96b30` + subagent evidence commit)

| Check | Command / method | Exit | Result |
|---|---|---:|---|
| Phase guard | `phase_guard.py --track 20261209-lint-severity-tiers --phase 3 --phase-base a207c366… --reported-commits dc96b30…,77fe805…` | 0* | Clean tree; all commits reported; changed files within Touches plus 4 declared deviations. *Guard `ok:false` solely for `conductor/tech-stack.md` in its state-file list — adjudicated below, not ignored |
| Verification (exact) | `pnpm verify` | 0 | tsc clean; biome 229 files (1 pre-existing warning, untouched file); vitest 123 files / 1129 tests passed; build clean |
| Verification (exact) | `pnpm exec vitest run --coverage --project unit --project integration --project smoke --project goldens` | 0 | 120 files / 1097 tests; overall 94.91/85.88/98.3/94.71; `src/lint/` 97.44/88.91/95.65/97.28; `src/core/` 93.3/82.69/97.63/93.16 — all above the 80% gate (figures match the subagent's) |
| AC-5 / FR-6 | `git diff 9591e76b… -- test/goldens` | — | Empty: zero goldens changed; audit reasoning (no promoted-code findings in fixtures; bytes severity-independent) independently sound |
| AC-6 / FR-7 | Docs diff read directly | — | Tier table, blocking semantics, strict opt-in in `docs/lint-thresholds.md`; `strict` key section in `docs/art-profiles.md`; dated note in `conductor/tech-stack.md` |
| AC-8 / FR-8 | `git diff a207c366…dc96b30 -- src/` read directly | — | `E_LINT_GATE` hint covers all three remedies; gate message neutralized (message-only); MCP description corrected (description-only); no behavior change |

Guard adjudication: the sole blocker is `conductor/tech-stack.md` appearing in
the guard's forbidden-state list. The plan lists `conductor/tech-stack.md` in
Phase 3 Touches and P3.T2.1 requires the dated note there; the diff is exactly
that note (+2 lines, read directly). Planned, inspected, and minimal — not an
accidental state edit. No `plan.md`/`metadata.json`/`tracks.md` changes by the
subagent.

Phase 3 is verified. All three phases complete; integrated verification and
review follow.
