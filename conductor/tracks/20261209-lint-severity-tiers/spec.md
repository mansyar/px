# Lint Severity Tiers — Specification

## Overview

Re-tier pixel-art lint findings so structural correctness violations always block, craft findings block only under an explicit strict opt-in, and that opt-in can live in the art profile with a per-call override. The severity machinery already exists (`LintSeverity`, `lintBlocks()`); today no rule actually emits `error`, so by default lint never fails a command — correctness is opt-in by accident.

## Problem / Motivation

`OUT_OF_BOUNDS` and `ORPHAN_PIXEL` — the two findings the product metrics demand at zero — are classified `warning` (`src/lint/bounds.ts`, `src/lint/orphan.ts`). They pass silently unless the caller remembers `--strict`; meanwhile `--strict` also fails runs on subjective craft findings (humanoid/chest strict renders exit 3 on contrast/shading), stalling the agent loop the tool exists to serve. Correctness and taste share one gate, pointed the wrong way.

## Goals & Success Metrics

- **Goal:** Structural violations fail every run; craft findings fail only strict runs; strict can be a profile default.
- **Metric:** Exit-code behavior on fixtures — craft-only assets exit 0 by default / 3 under strict; `OUT_OF_BOUNDS`/`ORPHAN_PIXEL` assets exit 3 always (CLI and MCP). Findings codes/coords/messages unchanged for identical inputs.

## Scope

### In Scope

- Promote `OUT_OF_BOUNDS` and `ORPHAN_PIXEL` to `error`; all other rules keep current tiers.
- Profile-level `strict` default (absent = false) + existing per-call `--strict` / MCP `strict` forcing it on.
- Uniform application across `render`/`validate`/`check`/frame paths, CLI+MCP parity, multi-frame recipes.
- Golden re-baseline limited to severity/order/exit changes, with dated note; docs (`lint-thresholds.md`, profile docs) updated in-track.

### Out of Scope

- New lint rules or threshold changes; per-rule configurable tiers.
- Recipe/style portability fixes (RM-5); publishing/GUI work.

## Functional Requirements

| ID | Requirement | Priority |
|---|---|---|
| FR-1 | `OUT_OF_BOUNDS` and `ORPHAN_PIXEL` findings carry severity `error`; every other rule keeps its current tier | must |
| FR-2 | Blocking semantics: `error` always blocks; `warning` blocks only when strict is effective; `info` never blocks | must |
| FR-3 | Art profile/style config may declare a `strict` default; absent means false | must |
| FR-4 | Per-call `--strict` (CLI) / `strict: true` (MCP) forces strict on regardless of profile | must |
| FR-5 | Effective strict applies identically on CLI and MCP, all lint-gated commands, and every frame of multi-frame recipes | must |
| FR-6 | Finding codes, coords, and messages are unchanged for identical inputs; only severity, sort order, and exit codes may change | must |
| FR-7 | `docs/lint-thresholds.md` and profile docs describe the tiers and strict opt-in; dated tech-stack note records the re-tiering | must |
| FR-8 | `E_LINT_GATE` remediation text stays accurate under profile strict (not only "drop --strict") | should |

## Non-Functional Requirements

| ID | Requirement |
|---|---|
| NFR-1 | Determinism preserved: same input → same findings modulo severity/order; no locale/clock dependence |
| NFR-2 | Profiles without a `strict` key keep today's behavior except structural errors now block (intended, documented) |
| NFR-3 | `src/lint/` coverage gate (80%) and `pnpm verify` pass |

## Acceptance Criteria

| ID | Criterion | Verifies |
|---|---|---|
| AC-1 | Unit tests: bounds and orphan rules emit severity `error` | FR-1 |
| AC-2 | Recipe with an out-of-bounds pixel exits 3 without `--strict` (CLI + MCP) | FR-1, FR-2 |
| AC-3 | Craft-only fixture (e.g. `LOW_CONTRAST`) exits 0 by default, 3 with `--strict` / `strict: true` | FR-2, FR-4, FR-5 |
| AC-4 | Profile declaring `strict` default blocks craft findings without any flag; absent/false profile does not | FR-3, FR-5 |
| AC-5 | Golden diff audit: every changed golden differs only in severity/order/exit; codes/coords/messages identical | FR-6 |
| AC-6 | Docs updated: tier table + strict opt-in described in lint-thresholds and profile docs | FR-7 |
| AC-7 | `error` finding on frame > 0 blocks a non-strict multi-frame run | FR-5 |
| AC-8 | `pnpm verify` and the coverage step pass | NFR-3 |

## Edge Cases

- Invalid `strict` value type in profile config → existing profile validation error path.
- Recipe moved without its style file → strict defaults false (portability fix is RM-5, separate track).
- Truncation marker for a promoted rule carries `error` severity; cap behavior otherwise unchanged.
- `--strict` with zero findings still exits 0.

## Dependencies

- **Tracks:** none (RM-1; RM-5 portability is independent and later)
- **External:** none

## Open Questions & Assumptions

- **Assumption:** exact config home for the profile `strict` key (style file vs profile block) is settled in the plan from how profiles resolve today; user-visible name is `strict`.
- **Assumption:** no per-call force-off (`--no-strict`) in this track; per-call can only force on.

## References

- Roadmap RM-1 (`conductor/roadmap.md`); `src/lint/index.ts`, `src/lint/bounds.ts`, `src/lint/orphan.ts`; `docs/lint-thresholds.md`
