# Personal Runbook — Implementation Plan

> **Branch:** `chore/20261210-personal-runbook`
> **Base:** `main` @ `b09ae2ab285c17af37a0330fc35cb91684e20da8`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

## Phase 1: Runbook core sections

- **Goal:** `conductor/runbook.md` created with daily-loop, MCP, and tower-ops sections; linked from `conductor/index.md`.
- **Depends on:** none
- **Covers:** FR-1, FR-2, FR-3, FR-4, AC-2
- **Touches:** `conductor/runbook.md`, `conductor/index.md`
- **Verification:** `pnpm verify`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** 9b4e626
- **Evidence:** conductor/tracks/20261210-personal-runbook/verification/phase-1.md

- [x] **P1.T1: Verify command inventory against repo** — covers: FR-2, FR-4, NFR-2
  - [x] **P1.T1.1: Collect exact package.json script names and workflow verify chain**
  - [x] **P1.T1.2: Confirm MCP ground truth in opencode.json (registration, build prerequisite, liveness check)**
- [x] **P1.T2: Write daily-loop and MCP sections** — covers: FR-2, FR-4
- [x] **P1.T3: Write tower-ops section** — covers: FR-3
- [x] **P1.T4: Link runbook from conductor index** — covers: FR-1

## Phase 2: Gotcha log, recovery, audits

- **Goal:** Dated gotcha log seeded with maintenance rule; doctor recovery procedures documented; AC audits recorded as evidence.
- **Depends on:** Phase 1
- **Covers:** FR-5, FR-6, AC-1, AC-3, AC-4, AC-5, AC-6, NFR-1
- **Touches:** `conductor/runbook.md`
- **Verification:** `pnpm verify`; secret-pattern grep over `conductor/runbook.md` returns no credential-shaped matches; `git diff --stat origin/main...HEAD` shows no `src/`, `test/`, `scripts/`, `package.json`, or `opencode.json` changes
- **Status:** verified
- **Result:** verified
- **Checkpoint:** 7907788
- **Evidence:** conductor/tracks/20261210-personal-runbook/verification/phase-2.md

- [x] **P2.T1: Seed dated gotcha log + maintenance rule** — covers: FR-5
- [x] **P2.T2: Document doctor recovery procedures** — covers: FR-6
- [x] **P2.T3: Run audits and record evidence** — covers: AC-3, AC-4, AC-5, AC-6, NFR-1
