# Agent Discovery Verbs — Implementation Plan

> **Branch:** `feat/20261212-agent-discovery-verbs`
> **Base:** `main` @ `f1233d34ab27ea7bd1c09db36f5f97f18eac1466`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

## Phase 1: Catalog Core + MCP Verb

- **Goal:** `px_catalog` enumerates parts/materials/tilesets for a target recipe over MCP with pinned semantics
- **Depends on:** none
- **Covers:** FR-1, FR-3, FR-4, FR-5, AC-1, AC-3, AC-4
- **Touches:** `src/core/inspect/**`, `src/mcp/**`, `test/**`
- **Verification:** `pnpm verify`
- **Status:** verified

- [x] **P1.T1: Declaration inventory + semantics pinning** — covers: FR-3
  - [x] **P1.T1.1: Source inventory** — pin per-kind entry fields from `src/core` types (parts map fields, palette families/ramp roles, tilemap fields)
  - [x] **P1.T1.2: Overlap + semantics pin** — audit overlap with `px_inspect`; pin filter semantics and multi-tilemap entry identity; record in `verification/phase-1.md`
- [x] **P1.T2: Core catalog enumeration** — covers: FR-1, FR-3, FR-4, FR-5
- [x] **P1.T3: MCP registration** — covers: FR-1, FR-6

**Result:** verified
**Checkpoint:** d2fa5ac
**Evidence:** conductor/tracks/20261212-agent-discovery-verbs/verification/phase-1.md

## Phase 2: CLI Mirror + Proofs

- **Goal:** CLI parity proven, additive/determinism audits clean, discover-only task proof recorded
- **Depends on:** Phase 1
- **Covers:** FR-2, FR-6, AC-2, AC-5, AC-6, NFR-1, NFR-2, NFR-3
- **Touches:** `src/cli/**`, `test/**`, `conductor/tech-stack.md`
- **Verification:** `pnpm verify`
- **Status:** verified

- [x] **P2.T1: CLI mirror subcommand** — covers: FR-2
- [x] **P2.T2: Additive + determinism audits** — covers: FR-6, NFR-1, NFR-2
- [x] **P2.T3: Task-scenario proof + docs sync** — covers: AC-6, NFR-3

**Result:** verified
**Checkpoint:** fcd84ec
**Evidence:** conductor/tracks/20261212-agent-discovery-verbs/verification/phase-2.md

## Phase R1: Review Fixes

- **Goal:** Resolve review findings F1–F4 (round 1 of max 2)
- **Depends on:** Phase 2
- **Covers:** review findings F1, F2, F3, F4
- **Touches:** `src/core/inspect/**`, `test/**`
- **Verification:** `pnpm verify`
- **Status:** verified

- [x] **R1.T1: Resolve F1** — duplicate-name tileset tie-break unit test
- [x] **R1.T1: Resolve F2** — empty-kind `E_USAGE` MCP test pinning the layer split
- [x] **R1.T1: Resolve F3** — copy vector facing in `partEntry`
- [x] **R1.T1: Resolve F4** — uniform name sort in `catalogEntries` for all kinds

**Result:** verified (see verification/review-fix-r1.md)
**Checkpoint:** d7ca538
