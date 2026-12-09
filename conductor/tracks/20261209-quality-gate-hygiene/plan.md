# Quality Gate Hygiene — Implementation Plan

> **Branch:** `chore/20261209-quality-gate-hygiene`
> **Base:** `main` @ `9591e76b7b13b150ea280dd484eee656bb702e0c`

## Phase 1: Personal corpus assets + guard test
- **Goal:** Two complete personal assets (animated sprite + larger landscape scene) with deterministic guard tests.
- **Depends on:** none
- **Covers:** FR-1, FR-2, FR-3, AC-1, AC-2, AC-3
- **Touches:** `test/art/personal/**`, `test/art/personal.test.ts`
- **Verification:** `pnpm vitest run test/art/personal.test.ts`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** f5de0b9
- **Evidence:** conductor/tracks/20261209-quality-gate-hygiene/verification/phase-1.md

- [x] **P1.T1: Author animated sprite asset** — covers: FR-1
  - [x] **P1.T1.1: Create `ember-slime` (24×24, 3 frames, design block `@project`) with design note and anchors**
  - [x] **P1.T1.2: Record transcript ≤12 calls incl. ≥1 frame call and exactly one strict render; commit digest**
- [x] **P1.T2: Author larger scene asset** — covers: FR-1
  - [x] **P1.T2.1: Create `forest-shrine` (160×96 landscape, derives `large`) with design note and anchors**
  - [x] **P1.T2.2: Record transcript ≤12 calls with exactly one strict render; commit digest**
- [x] **P1.T3: Guard test** — covers: FR-3
  - [x] **P1.T3.1: `test/art/personal.test.ts` (patterned on `assets-v2.test.ts`): artifact completeness, design resolution, transcript budget/strict-render/frame-call, strict render twice = digest, profile derivation assertions**

## Phase 2: Calls-report script
- **Goal:** Read-only report reconciles authoring/inspection/output totals against every transcript.
- **Depends on:** Phase 1
- **Covers:** FR-4, FR-5, AC-4, AC-5
- **Touches:** `scripts/calls-report.mjs`, `test/art/calls-report.test.ts`, `package.json`
- **Verification:** `pnpm calls:report`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** f678912
- **Evidence:** conductor/tracks/20261209-quality-gate-hygiene/verification/phase-2.md

- [x] **P2.T1: Implement `scripts/calls-report.mjs`** — covers: FR-4, FR-5
  - [x] **P2.T1.1: Scan v1/v2/personal transcripts; bucket verbs (authoring/inspection/output); `--asset` filter; `--root` override; unknown verb or malformed/empty transcript exits 1 naming the path/verb; stable sorted output**
- [x] **P2.T2: Add npm script** — covers: FR-4
  - [x] **P2.T2.1: `"calls:report": "node scripts/calls-report.mjs"` in `package.json`**
- [x] **P2.T3: Report tests** — covers: FR-5
  - [x] **P2.T3.1: Temp-fixture transcripts (valid + unknown-verb); assert reconciliation, `--asset` filtering, and non-zero exit naming the bad verb**

## Phase 3: First measurement + integrated verification
- **Goal:** Dated note records the first split; diff scope audited; full verify green.
- **Depends on:** Phase 2
- **Covers:** FR-6, FR-7, AC-6, AC-7, AC-8
- **Touches:** `conductor/tech-stack.md`
- **Verification:** `pnpm verify`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** 5e4e75c
- **Evidence:** conductor/tracks/20261209-quality-gate-hygiene/verification/phase-3.md

- [x] **P3.T1: Record first measurement** — covers: FR-7
  - [x] **P3.T1.1: Run `pnpm calls:report`; dated note in `conductor/tech-stack.md` with classification and first totals**
- [x] **P3.T2: Audit diff scope** — covers: FR-6
  - [x] **P3.T2.1: `git diff` vs base shows only new personal assets/tests, the script, `package.json`, and the note — zero changes to existing art records, scores, or `src/`**
- [x] **P3.T3: Full verification** — covers: AC-8
  - [x] **P3.T3.1: `pnpm verify` green; evidence recorded**
