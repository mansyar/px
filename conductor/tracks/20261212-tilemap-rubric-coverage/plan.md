# Tilemap Rubric Coverage — Implementation Plan

> **Branch:** `feat/20261212-tilemap-rubric-coverage`
> **Base:** `main` @ `3e457953bfe98aa071cf5a25885820d0b19bdca4`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

## Phase 1: Tilemap Assets, Goldens, and Gate Wiring

- **Goal:** Two standalone tilemap assets (explicit + auto-terrain) exist under `test/art/` with committed sha256 goldens, and the rubric gate accepts nine assets with all count assertions updated.
- **Depends on:** none
- **Covers:** FR-1, FR-2, FR-3, AC-1, AC-4
- **Touches:** `test/art/<explicit-asset>/**`, `test/art/<auto-asset>/**`, `test/art/*.test.ts`, `scripts/rubric.mjs`
- **Verification:** `pnpm verify`
- **Status:** pending

- [ ] **P1.T1: Author the explicit-tiles asset** — covers: FR-1
  - [ ] **P1.T1.1: Recipe with drawn layers composited above an explicit `tiles` tilemap bottom layer, tileset from existing parts only**
  - [ ] **P1.T1.2: `design.md` and `calls.json` following existing asset conventions**
- [ ] **P1.T2: Author the auto-terrain asset** — covers: FR-1
  - [ ] **P1.T2.1: Recipe with at least two terrains exercising edge/corner neighbor masks via `terrain` + `auto`**
  - [ ] **P1.T2.2: `design.md` and `calls.json` following existing asset conventions**
- [ ] **P1.T3: Generate per-asset sha256 goldens and confirm re-render determinism** — covers: FR-3
  - [ ] **P1.T3.1: Commit `.sha256` goldens for both assets; asset tests re-render and hash-compare them**
- [ ] **P1.T4: Extend the rubric gate from seven to nine assets** — covers: FR-2
  - [ ] **P1.T4.1: Add both assets to the `scripts/rubric.mjs` asset list (strict checkJs stays clean)**
  - [ ] **P1.T4.2: Audit and update every assertion of the seven-asset count across `test/art/`**

<!--
The primary appends after acceptance:
**Result:** verified
**Checkpoint:** <short-sha>
**Evidence:** conductor/tracks/20261212-tilemap-rubric-coverage/verification/phase-1.md
-->

## Phase 2: Proofs, Protected-File Audits, and Docs

- **Goal:** Rubric dry-run acceptance proven for both new assets, protected files audited byte-identical, coverage recorded in `tech-stack.md`.
- **Depends on:** Phase 1
- **Covers:** FR-4, FR-5, FR-6, AC-2, AC-3, AC-5, AC-6
- **Touches:** `conductor/tech-stack.md`
- **Verification:** `pnpm verify`
- **Status:** pending

- [ ] **P2.T1: Rubric dry-run proof for both new assets** — covers: FR-2
  - [ ] **P2.T1.1: `node scripts/rubric.mjs --asset <each new asset> --dry-run` exits 0 offline**
  - [ ] **P2.T1.2: Unknown-asset rejection behavior confirmed unchanged**
- [ ] **P2.T2: Protected-file and diff-scope audits** — covers: FR-4, FR-5
  - [ ] **P2.T2.1: Byte-identical audit: `test/art/scores.json` and all seven existing assets unchanged vs base**
  - [ ] **P2.T2.2: Diff-scope audit: zero `src/` changes; change surface limited to new assets, assertions, rubric list, dated note**
- [ ] **P2.T3: Record coverage in `conductor/tech-stack.md`** — covers: FR-6
  - [ ] **P2.T3.1: Add the 2026-12-12 dated note for tilemap rubric coverage**

<!--
The primary appends after acceptance:
**Result:** verified
**Checkpoint:** <short-sha>
**Evidence:** conductor/tracks/20261212-tilemap-rubric-coverage/verification/phase-2.md
-->

<!--
Review fixes are appended by `conductor-review` as:

## Phase R1: Review Fixes

- **Goal:** Resolve review findings ...
- **Depends on:** Phase 2
- **Covers:** review findings
- **Touches:** ...
- **Verification:** ...
- **Status:** pending

- [ ] **R1.T1: Resolve <finding ID>** — covers: <finding ID>
-->
