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
- **Status:** pending

- [ ] **P1.T1: Declaration inventory + semantics pinning** — covers: FR-3
  - [ ] **P1.T1.1: Source inventory** — pin per-kind entry fields from `src/core` types (parts map fields, palette families/ramp roles, tilemap fields)
  - [ ] **P1.T1.2: Overlap + semantics pin** — audit overlap with `px_inspect`; pin filter semantics and multi-tilemap entry identity; record in `verification/phase-1.md`
- [ ] **P1.T2: Core catalog enumeration** — covers: FR-1, FR-3, FR-4, FR-5
- [ ] **P1.T3: MCP registration** — covers: FR-1, FR-6

<!--
The primary appends after acceptance:
**Result:** verified
**Checkpoint:** <short-sha>
**Evidence:** conductor/tracks/20261212-agent-discovery-verbs/verification/phase-1.md
-->

## Phase 2: CLI Mirror + Proofs

- **Goal:** CLI parity proven, additive/determinism audits clean, discover-only task proof recorded
- **Depends on:** Phase 1
- **Covers:** FR-2, FR-6, AC-2, AC-5, AC-6, NFR-1, NFR-2, NFR-3
- **Touches:** `src/cli/**`, `test/**`, `conductor/tech-stack.md`
- **Verification:** `pnpm verify`
- **Status:** pending

- [ ] **P2.T1: CLI mirror subcommand** — covers: FR-2
- [ ] **P2.T2: Additive + determinism audits** — covers: FR-6, NFR-1, NFR-2
- [ ] **P2.T3: Task-scenario proof + docs sync** — covers: AC-6, NFR-3

<!--
The primary appends after acceptance:
**Result:** verified
**Checkpoint:** <short-sha>
**Evidence:** conductor/tracks/20261212-agent-discovery-verbs/verification/phase-2.md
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
