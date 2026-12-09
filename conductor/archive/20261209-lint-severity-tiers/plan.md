# Lint Severity Tiers — Implementation Plan

> **Branch:** `feat/20261209-lint-severity-tiers`
> **Base:** `main` @ `9591e76b7b13b150ea280dd484eee656bb702e0c`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

## Phase 1: Re-tier structural rules

- **Goal:** `OUT_OF_BOUNDS` and `ORPHAN_PIXEL` emit `error`; no other rule's tier changes; `lintBlocks` semantics untouched.
- **Depends on:** none
- **Covers:** FR-1, FR-2, AC-1
- **Touches:** `src/lint/bounds.ts`, `src/lint/orphan.ts`, `test/lint/rules.test.ts`, `test/lint/framework.test.ts`
- **Verification:** `pnpm vitest run test/lint`
- **Status:** verified (c24b812)

- [x] **P1.T1: Promote OUT_OF_BOUNDS to error** — covers: FR-1 (c24b812)
  - [x] **P1.T1.1: Change `outOfBoundsRule` severity `warning` → `error` in `src/lint/bounds.ts`** (c24b812)
  - [x] **P1.T1.2: Update/add unit assertions on emitted severity and truncation-marker severity** (c24b812)
- [x] **P1.T2: Promote ORPHAN_PIXEL to error** — covers: FR-1 (c24b812)
  - [x] **P1.T2.1: Change `orphanPixelRule` severity `warning` → `error` in `src/lint/orphan.ts`** (c24b812)
  - [x] **P1.T2.2: Update/add unit assertions on emitted severity** (c24b812)
- [x] **P1.T3: Audit that no other rule tier changed** — covers: FR-1 (c24b812)
  - [x] **P1.T3.1: Record the before/after severity table for all 11 rules in phase evidence** (695c7a3)

## Phase 2: Profile strict default + effective-strict plumbing

- **Goal:** `strict` in `px.style.json` is parsed and validated; every gate site (CLI + MCP, all frames) uses effective strict = per-call flag OR style default.
- **Depends on:** Phase 1
- **Covers:** FR-3, FR-4, FR-5, AC-2, AC-3, AC-4, AC-7
- **Touches:** `src/core/design.ts`, `src/cli/main.ts`, `src/cli/commands.ts`, `src/mcp/tools.ts`, `test/lint/feedback-cli.test.ts`, `test/integration/cli.test.ts`, `test/integration/frame.test.ts`, `test/mcp/reachability.test.ts`
- **Verification:** `pnpm vitest run test/lint/feedback-cli.test.ts test/integration/cli.test.ts test/integration/frame.test.ts test/mcp/reachability.test.ts`
- **Status:** verified (89c7a7d)

- [x] **P2.T1: Parse `strict` in the style file** — covers: FR-3 (89c7a7d)
  - [x] **P2.T1.1: Add `strict` to the closed style key set in `src/core/design.ts`; boolean-only validation via the existing reader error path; absent = false** (89c7a7d)
  - [x] **P2.T1.2: Unit tests: valid true/false, absent key, invalid type rejects** (89c7a7d)
- [x] **P2.T2: Resolve style default on lint-gated paths** — covers: FR-3, FR-5 (89c7a7d)
  - [x] **P2.T2.1: Trace how `px.style.json` resolves on render/validate/check entry points; load the strict default through the same resolver (absent file/key = false)** (89c7a7d)
- [x] **P2.T3: CLI effective strict** — covers: FR-4, FR-5 (89c7a7d)
  - [x] **P2.T3.1: Replace raw `args.strict` at gate sites (`main.ts`, frame path in `commands.ts`) with effective strict = `--strict` OR style default** (89c7a7d)
  - [x] **P2.T3.2: Integration tests: craft-only fixture exits 0 default / 3 strict / 3 style-strict; OOB fixture exits 3 with no flag** (89c7a7d)
- [x] **P2.T4: MCP effective strict + parity** — covers: FR-4, FR-5 (89c7a7d)
  - [x] **P2.T4.1: `strict: true` param forces on; absent param falls back to style default; CLI/MCP parity tests green** (89c7a7d)
- [x] **P2.T5: Multi-frame blocking** — covers: FR-5 (89c7a7d)
  - [x] **P2.T5.1: Integration test: `error` finding on frame > 0 blocks a non-strict run** (89c7a7d)

## Phase 3: Golden re-baseline, messages, docs

- **Goal:** Goldens differ only in severity/order/exit; `E_LINT_GATE` text accurate under profile strict; docs describe tiers.
- **Depends on:** Phase 2
- **Covers:** FR-6, FR-7, FR-8, AC-5, AC-6, AC-8
- **Touches:** `test/goldens/**`, `src/core/errors.ts`, `docs/lint-thresholds.md`, `docs/art-profiles.md`, `conductor/tech-stack.md`
- **Verification:** `pnpm verify` + `pnpm exec vitest run --coverage --project unit --project integration --project smoke --project goldens`
- **Status:** pending

- [x] **P3.T1: Audit golden diffs** — covers: FR-6 (verified dc96b30)
  - [x] **P3.T1.1: For each changed golden, verify codes/coords/messages identical (only severity/order/exit differ); record audit in evidence** (verified dc96b30)
- [x] **P3.T2: Re-baseline affected goldens** — covers: FR-6 (verified dc96b30)
  - [x] **P3.T2.1: Regenerate only audited fixtures; dated note in `conductor/tech-stack.md`** (verified dc96b30 — audit: zero affected fixtures)
- [x] **P3.T3: Fix E_LINT_GATE remediation text** — covers: FR-8 (verified dc96b30)
  - [x] **P3.T3.1: Wording covers dropping `--strict` and turning off profile `strict`; update any snapshot assertions** (verified dc96b30)
- [x] **P3.T4: Update docs** — covers: FR-7 (verified dc96b30)
  - [x] **P3.T4.1: Tier table + strict opt-in in `docs/lint-thresholds.md`; style-profile docs in `docs/art-profiles.md`** (verified dc96b30)
