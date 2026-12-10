# Tilemap Authoring and Auto-Tiling — Implementation Plan

> **Branch:** `feat/20261211-tilemap-authoring`
> **Base:** `main` @ `db466574f58e3fe978b8732991593cf869b98b32`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

## Phase 1: Recipe v1.5 schema + normalize

- **Goal:** A v1.5 recipe's tilemap block (explicit + auto data) parses and validates; <1.5 with tilemap is rejected; all pre-1.5 behavior unchanged.
- **Depends on:** none
- **Covers:** FR-1, FR-4, NFR-1, NFR-2, AC-4
- **Touches:** `src/core/recipe/**`, `test/recipe/**`
- **Verification:** `pnpm verify`
- **Status:** verified

- [x] **P1.T1: Version 1.5 gate + tilemap types/schema** — covers: FR-1, FR-4
  - [x] **P1.T1.1: Declare version 1.5** — tilemap block accepted only at ≥1.5; tilemap in <1.5 rejected at normalize
  - [x] **P1.T1.2: Tilemap block types** — tileset refs, tile size, grid dims, explicit cells XOR auto terrain+rules shape
- [x] **P1.T2: Explicit-mode validation** — covers: FR-1
  - [x] **P1.T2.1: Range/shape checks** — cell count = width×height, tile indices within tileset, empty-grid errors
  - [x] **P1.T2.2: Tile-size consistency** — part render size vs declared tile size follows repo part-size idiom (record choice in evidence)
- [x] **P1.T3: Auto-mode data validation** — covers: FR-2, NFR-2
  - [x] **P1.T3.1: Rule-table shape** — mask encoding, duplicate-mask rejection, tile refs in range
  - [x] **P1.T3.2: Terrain grid checks** — terrain ids consistent with declared terrains; edge neighborhoods well-defined

## Phase 2: Explicit tilemap rendering

- **Goal:** Explicit tilemap recipes bake into the indexed canvas as the bottom layer and flow through PNG/sheet/GIF/HTML paths deterministically.
- **Depends on:** Phase 1
- **Covers:** FR-3, FR-5, FR-6, AC-1, AC-3
- **Touches:** `src/core/**` (render pipeline), `test/**` (new unit/golden fixtures only)
- **Verification:** `pnpm verify`
- **Status:** verified

- [x] **P2.T1: Bake explicit grid as bottom layer** — covers: FR-3
  - [x] **P2.T1.1: Compositor integration** — tilemap raster beneath drawn layers on the indexed canvas
  - [x] **P2.T1.2: Explicit golden** — small grid fixture renders to expected indexed pixels byte-identically across runs
- [x] **P2.T2: Existing output paths with frames** — covers: FR-3, FR-6
  - [x] **P2.T2.1: Tilemap + frames fixture** — static tilemap under animated layers through sheet packing and GIF/APNG
  - [x] **P2.T2.2: HTML preview path** — tilemap recipe renders via the HTML preview path unchanged

## Phase 3: Auto-tiling resolver + surface/determinism audits

- **Goal:** Auto mode resolves neighbor masks via the declarative table into the same bake; CLI/MCP accept tilemap recipes; additive compat proven.
- **Depends on:** Phase 2
- **Covers:** FR-2, FR-5, AC-2, AC-5, AC-6
- **Touches:** `src/core/**` (resolver + pipeline wiring), `test/**` (new fixtures), `conductor/tech-stack.md` (dated note only, per doc sync)
- **Verification:** `pnpm verify`
- **Status:** in_progress

- [ ] **P3.T1: Neighbor-mask resolver** — covers: FR-2
  - [ ] **P3.T1.1: Pure resolution function** — grid + rule table → per-cell tile indices; out-of-bounds = absent
  - [ ] **P3.T1.2: Wire resolver into bake** — auto mode renders through the Phase 2 compositor path
- [ ] **P3.T2: Unmatched-mask error consistency** — covers: FR-2, NFR-2
  - [ ] **P3.T2.1: Single error site/idiom** — normalize-time rejection with actionable message; no silent fallback anywhere
- [ ] **P3.T3: Surface + determinism + compat audits** — covers: FR-5, FR-6, AC-5, AC-6
  - [ ] **P3.T3.1: CLI/MCP acceptance fixtures** — both render a tilemap recipe with no new verbs/schemas
  - [ ] **P3.T3.2: Additive-compat audit** — existing goldens/`scores.json` untouched; pre-1.5 byte-identity re-verified
