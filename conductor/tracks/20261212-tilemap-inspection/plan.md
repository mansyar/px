# Tilemap-Aware Inspection — Implementation Plan

> **Branch:** `feat/20261212-tilemap-inspection`
> **Base:** `main` @ `f5838eaa673b4b1ed38157050788233a5624d889`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

## Phase 1: Tile-Addressing Core + MCP

- **Goal:** `px_inspect_pixels` answers tile-addressed queries (identity + pixels) with structured errors.
- **Depends on:** none
- **Covers:** FR-1, FR-2, FR-4, AC-1, AC-2, AC-3, AC-4
- **Touches:** `src/mcp/**`, `src/core/**` (additive resolver-identity exposure only if Phase 1 inventory proves it missing), `test/unit/**`, `test/integration/**`
- **Verification:** `pnpm verify`
- **Status:** verified
- **Checkpoint:** `1ddedc5`
- **Evidence:** `verification/phase-1.md`

- [x] **P1.T1: Inventory and pin tile-addressing semantics** — covers: FR-1
  - [x] **P1.T1.1: Audit AVI inspect envelope + RM-9 resolver outputs** — pin layer/col/row/sub-cell parameter shapes, identity fields for explicit vs auto tiles, and multi-tilemap disambiguation; record in `verification/phase-1.md` before implementation code
  - [x] **P1.T1.2: Confirm resolver identity exposure** — reuse shipped resolver structures; only additive exposure if provably missing (NFR-3)
- [x] **P1.T2: Core tile-addressed query** — covers: FR-1, FR-2, FR-4
  - [x] **P1.T2.1: Resolve cell → identity + pixels** — explicit (source part/index) and auto (terrain + mask variant), full-cell default, optional sub-cell rect
  - [x] **P1.T2.2: Structured errors** — OOB cell, non-tilemap layer, unknown layer, PNG tile addressing; bounds named in messages, no clamping
- [x] **P1.T3: MCP wiring + tests** — covers: FR-1, FR-2, FR-4
  - [x] **P1.T3.1: Register parameters on `px_inspect_pixels`** — non-tile payloads unchanged
  - [x] **P1.T3.2: Unit + integration tests** — explicit cell, auto cell, sub-cell rect, each error case (AC-1..AC-4)

## Phase 2: CLI Mirror + Proofs

- **Goal:** CLI parity, additive-only guarantees, and end-to-end task proof.
- **Depends on:** Phase 1
- **Covers:** FR-3, FR-5, FR-6, AC-5, AC-6
- **Touches:** `src/cli/**`, `test/**`, conductor docs sync if the skill requires it
- **Verification:** `pnpm verify`
- **Status:** verified
- **Checkpoint:** `e095336`
- **Evidence:** `verification/phase-2.md`

- [x] **P2.T1: CLI mirror** — covers: FR-3
  - [x] **P2.T1.1: Add tile-addressing flags to the inspect-pixels CLI command** — same envelope, same errors
- [x] **P2.T2: Additive and determinism audits** — covers: FR-5
  - [x] **P2.T2.1: Byte-identity audit** — goldens + `test/art/scores.json` empty diff; MCP tool count still 17; non-tile payloads unchanged
- [x] **P2.T3: Task-scenario proof** — covers: FR-6
  - [x] **P2.T3.1: Scripted scenario (MCP + CLI)** — inspect known explicit and auto cells; assert identity + pixels end to end
