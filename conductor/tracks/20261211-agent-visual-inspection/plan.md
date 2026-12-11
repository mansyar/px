# Agent Visual Inspection — Implementation Plan

> **Branch:** `feat/20261211-agent-visual-inspection`
> **Base:** `main` @ `44021dbf116477766fcdc4abf58e3ed644321153`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

## Phase 1: Inspection Core + MCP Inspect/Histogram

- **Goal:** Agents can query exact pixels and color counts for a region via MCP.
- **Depends on:** none
- **Covers:** FR-1, FR-4, FR-5 (partial), NFR-3 (partial), AC-1, AC-4
- **Touches:** `src/core/inspect/**`, `src/mcp/**`, `test/**/inspect*`
- **Verification:** `pnpm verify`
- **Status:** verified

- [x] **P1.T1: Core region-inspect engine** — covers: FR-1, FR-5
  - [x] **P1.T1.1: Rect → structured pixel JSON (canvas coords, indices/colors, counts)**
  - [x] **P1.T1.2: Record out-of-bounds policy (clamp vs error) in Phase 1 evidence**
  - Commits: 62e39f7
- [x] **P1.T2: Core color-histogram engine** — covers: FR-4
  - Commits: 62e39f7
- [x] **P1.T3: MCP verbs for inspect + histogram (recipe-render and PNG inputs)** — covers: FR-1, FR-4, FR-5
  - Commits: 62e39f7

## Phase 2: Crop Render + Render Diff (MCP)

- **Goal:** Agents can see a region large and diff two renders exactly.
- **Depends on:** Phase 1
- **Covers:** FR-2, FR-3, FR-5, AC-2, AC-3
- **Touches:** `src/core/inspect/**`, `src/mcp/**`, `test/**/inspect*`
- **Verification:** `pnpm verify`
- **Status:** verified

- [x] **P2.T1: Crop render via existing export paths (crop == full-render slice)** — covers: FR-2
  - Commits: e5c43c9
- [x] **P2.T2: Render diff (changed pixels, counts, bounding boxes; size-mismatch error; empty diff for identical inputs)** — covers: FR-3
  - Commits: e5c43c9
- [x] **P2.T3: MCP verbs for crop + diff** — covers: FR-2, FR-3
  - Commits: e5c43c9

## Phase 3: CLI Verbs + Scenario Proof + Audits

- **Goal:** Full MCP/CLI parity, ergonomic proof, and additive-only audits.
- **Depends on:** Phase 2
- **Covers:** FR-6, AC-5, AC-6, NFR-1, NFR-2, NFR-3 (completion)
- **Touches:** `src/cli/**` (verb registration), `test/**`, verification evidence
- **Verification:** `pnpm verify`
- **Status:** verified

- [x] **P3.T1: CLI verbs for all four operations (inspect, crop, diff, histogram)** — covers: FR-1..FR-5
  - Commits: — (parity/help audit only; verbs landed in Phases 1–2)
- [x] **P3.T2: Scripted task-scenario proof (wrong-tile locate + edit diff, new tools only)** — covers: FR-6, AC-5
  - Commits: 85ad104
- [x] **P3.T3: Audits — goldens/scores unchanged, deterministic outputs, surface-doc note if docs exist** — covers: AC-6, NFR-1, NFR-2
  - Commits: 85ad104
