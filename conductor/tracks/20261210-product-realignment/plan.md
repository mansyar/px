# Product Realignment — Implementation Plan

> **Branch:** `chore/20261210-product-realignment`
> **Base:** `main` @ `17fbe62ab31b0d59bd1b4745830691f973bbb1d0`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

## Phase 1: product.md body reframe

- **Goal:** Body sections state current truth — shipped scope, private-tool personas, roadmap-owned future scope, aligned metrics/risks.
- **Depends on:** none
- **Covers:** FR-1, FR-2, FR-3, FR-4
- **Touches:** `conductor/product.md`
- **Verification:** `pnpm verify`
- **Status:** verified
**Result:** verified
**Checkpoint:** 8e76adc
**Evidence:** conductor/tracks/20261210-product-realignment/verification/phase-1.md

- [x] **P1.T1: Audit shipped reality** — covers: FR-6
  - [x] **P1.T1.1: Inventory shipped capabilities from archived tracks and roadmap (animation, onion-skin, packing, GIF/APNG, Godot hardening)**
  - [x] **P1.T1.2: Inventory deferred items and their roadmap IDs (RM-9/RM-10/RM-11)**
- [x] **P1.T2: Rewrite Scope and Future scope sections** — covers: FR-1, FR-3
- [x] **P1.T3: Rewrite Personas, Metrics, and Risks** — covers: FR-2, FR-4

## Phase 2: Dated-note cleanup and audits

- **Goal:** Superseded dated notes removed after folding; 2026-12-10 note added; consistency and diff-scope audits recorded as evidence.
- **Depends on:** Phase 1
- **Covers:** FR-5, FR-6, AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, NFR-1, NFR-2
- **Touches:** `conductor/product.md`
- **Verification:** `pnpm verify`; stale-claim grep over body sections finds no Phase-1 single-frame, animation-as-deferred, or pixel-artist persona claims; `git diff --stat origin/main...HEAD` shows only `conductor/product.md` plus Conductor state files
- **Status:** verified
**Result:** verified
**Checkpoint:** e7f3502
**Evidence:** conductor/tracks/20261210-product-realignment/verification/phase-2.md

- [x] **P2.T1: Remove superseded dated notes, add 2026-12-10 note** — covers: FR-5
- [x] **P2.T2: Record consistency audit evidence table** — covers: FR-6
- [x] **P2.T3: Run stale-claim grep and diff-scope audit** — covers: AC-2, AC-5, NFR-2
