# Quality Gate Hygiene — Specification

## Overview
Grow the personal pixel-art corpus with two assets the current static set does not cover (a multi-frame sprite and a larger scene), and add a read-only call-split report so the authoring/inspection/output cost of the agent loop is measured from the recorded transcripts.

## Problem / Motivation
The benchmark corpus is seven static assets (`test/art/v2/`) plus the frozen v1 originals. Animation and larger scale profiles have shipped since, but no corpus asset exercises them. Calibration records judge-call counts; it does not measure an authoring/inspection call split (`conductor/product.md` Open Questions). For a private tool, loop cost — not score prestige — is the number that matters.

## Goals & Success Metrics
- Two new personal assets, each with a transcript of ≤12 calls including exactly one strict render, rendering deterministically to a committed digest.
- A `calls:report` script whose bucket totals reconcile exactly with every transcript on disk.
- Existing v1/v2 records and `scores.json` byte-identical after the track.

## Scope
### In Scope
- `test/art/personal/<asset>/` sets (recipe, design note, transcript, digest) for one animated sprite and one larger scene, with a guard test.
- `scripts/calls-report.mjs` + npm script: per-asset and total authoring/inspection/output counts over v1, v2, and personal transcripts.
- Dated note recording the first measured split.

### Out of Scope
- Rubric/vision-model scoring of the new assets; any change to existing scores or records.
- Engine, linter, or CLI changes (RM-1 owns strict-gate semantics; this track must stay parallel-safe with it).

## Functional Requirements
| ID | Requirement | Priority |
|---|---|---|
| FR-1 | Two personal assets — one multi-frame animated sprite, one scene whose longest side exceeds every v2 asset and derives `medium`/`large` — each shipping `.px.json` (design block, `@project` style), `.design.md`, `.calls.json`, `.sha256` | must |
| FR-2 | Each transcript ≤12 calls, exactly one `render` carrying `--strict`; the animated asset's transcript includes ≥1 frame-authoring call | must |
| FR-3 | Guard test: design resolves against root style; strict render twice to the committed digest with no blocking finding | must |
| FR-4 | `scripts/calls-report.mjs` is read-only (no network, no writes) and prints per-asset plus total counts: authoring = init/draw/edit/fix/frame/anchor, inspection = inspect/validate/brief/critique/diff, output = render; supports `--asset` filtering | must |
| FR-5 | The report covers v1, v2, and personal transcripts; bucket sums reconcile with transcript totals; an unknown verb is a hard error, never silently bucketed | must |
| FR-6 | No changes to existing v1/v2 assets, digests, scores records, or `src/` | must |
| FR-7 | `calls:report` npm script exists; a dated note records the classification and first totals | should |

## Non-Functional Requirements
| ID | Requirement |
|---|---|
| NFR-1 | Deterministic report ordering and byte-stable digests (same input → same output) |
| NFR-2 | Parallel-safe with RM-1: touches only `test/art/**`, the new script, `package.json` scripts, and conductor notes; transcripts recorded against current `--strict` meaning, re-checked after RM-1 merges |
| NFR-3 | `pnpm verify` passes; the script follows the existing human-run script pattern (outside the coverage gate) |

## Acceptance Criteria
| ID | Criterion | Verifies |
|---|---|---|
| AC-1 | Both personal asset directories contain all four artifacts; animated asset has >1 frame; scene derives medium/large | FR-1 |
| AC-2 | Transcripts ≤12 calls with exactly one strict render; animated transcript uses a frame call | FR-2 |
| AC-3 | Guard test passes: strict render twice equals committed digest, no blocking findings | FR-3 |
| AC-4 | `calls:report` output buckets sum to transcript totals per asset and overall | FR-4, FR-5 |
| AC-5 | A fixture transcript with an unknown verb makes the report exit non-zero naming the verb | FR-5 |
| AC-6 | `git diff` shows zero changes under existing `test/art` records, scores files, and `src/` | FR-6 |
| AC-7 | Dated note records the first split totals | FR-7 |
| AC-8 | `pnpm verify` passes | NFR-3 |

## Edge Cases
- Missing/malformed transcript → report exits 1 with a clear path-naming error (mirroring `rubric-report.mjs`).
- Empty `calls` array → hard error, not a zero row.
- Animated asset authored before RM-1 merges → strict render must pass under today's semantics; re-verified post-merge by the tower.

## Dependencies
- **Tracks:** none. Runs in parallel with `20261209-lint-severity-tiers` (RM-1) in a separate tower slot.
- **External:** none; no model calls, no network.

## Open Questions & Assumptions
- **Assumption:** exact subjects/dimensions/canvas sizes are fixed in the plan within FR-1 constraints.
- **Assumption:** personal assets are guard-tested like v2 but excluded from the rubric gate until a future scoring pass.

## References
- Roadmap RM-3; `conductor/product.md` (success metrics, Open Questions); `test/art/assets-v2.test.ts`; `scripts/rubric-report.mjs`
