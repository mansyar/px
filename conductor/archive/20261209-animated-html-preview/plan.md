# Animated HTML Preview — Implementation Plan

> **Branch:** `feat/20261209-animated-html-preview`
> **Base:** `main` @ `867ba37af14d5a4d4d90f673d1033f7211b138d7`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

## Phase 1: HTML Builder Core

- **Goal:** A pure builder turns compiled frame PNGs + optional durations into the deterministic self-contained player HTML.
- **Depends on:** none
- **Covers:** FR-3, FR-4, FR-5, FR-6, FR-7, AC-3, AC-4, AC-5, AC-6, AC-7
- **Touches:** `src/render/preview.ts`, `test/render/preview.test.ts`
- **Verification:** `pnpm vitest run test/render/preview.test.ts`
- **Status:** verified
**Result:** verified
**Checkpoint:** 00e0cac
**Evidence:** conductor/tracks/20261209-animated-html-preview/verification/phase-1.md

- [x] **P1.T1: Preview builder** — covers: FR-3, FR-4, FR-5, FR-6, FR-7
  - [x] **P1.T1.1: Frame/timing model** — input frames carry PNG bytes and an optional declared duration; emitted timings are declared-or-100 (frame 0 included), player-layer only
  - [x] **P1.T1.2: HTML template** — inline CSS (checkerboard backdrop, pixelated integer scaling fitted to window, min factor 1) and inline playback script (play/pause, loop toggle, step prev/next, stop at last frame when loop off)
  - [x] **P1.T1.3: Determinism** — stable serialization; no timestamps, absolute paths, or random ids in the output
- [x] **P1.T2: Builder tests** — covers: AC-3, AC-4, AC-5, AC-6, AC-7
  - [x] **P1.T2.1: Structural assertions** — timing array values (declared and default), control elements/logic present, checkerboard/pixelated CSS present, no external URLs or timestamps
  - [x] **P1.T2.2: Golden rerun** — two builds over the same inputs are byte-identical

<!--
The primary appends after acceptance:
**Result:** verified
**Checkpoint:** <short-sha>
**Evidence:** conductor/tracks/<track-id>/verification/phase-1.md
-->

## Phase 2: CLI + MCP Plumbing

- **Goal:** `px render --html` and MCP `html: true` both write the sibling `.html` with identical bytes; help text updated.
- **Depends on:** Phase 1
- **Covers:** FR-1, FR-2, AC-1, AC-2, AC-8
- **Touches:** `src/cli/args.ts`, `src/cli/commands.ts`, `src/cli/main.ts`, `src/mcp/tools.ts`, `test/integration/preview.test.ts`, `test/mcp/reachability.test.ts`
- **Verification:** `pnpm vitest run test/integration/preview.test.ts test/mcp/reachability.test.ts`
- **Status:** verified
**Result:** verified
**Checkpoint:** db8f5eb
**Evidence:** conductor/tracks/20261209-animated-html-preview/verification/phase-2.md

- [x] **P2.T1: CLI `--html` plumbing** — covers: FR-1
  - [x] **P2.T1.1: Flag parsing** — `--html` accepted by render args
  - [x] **P2.T1.2: Frame PNG compilation + sibling write** — compile frames via the existing multi-frame path, encode per-frame PNGs, write `<name>.html` beside the PNG output (mirroring `sheetPath` derivation)
- [x] **P2.T2: MCP parity** — covers: FR-2
  - [x] **P2.T2.1: `html` parameter** — `px_render` accepts `html: true` and writes the same artifact through the same builder
- [x] **P2.T3: Help text** — covers: FR-8 (partial: CLI/MCP surface)
  - [x] **P2.T3.1: `--help` and MCP descriptions** mention `--html` / `html`
- [x] **P2.T4: Integration tests** — covers: AC-1, AC-2, AC-8
  - [x] **P2.T4.1: CLI fixture** — framed recipe renders `.html` with frames in order; output without `--html` unchanged
  - [x] **P2.T4.2: MCP parity** — MCP bytes equal CLI bytes for the same recipe

<!--
The primary appends after acceptance:
**Result:** verified
**Checkpoint:** <short-sha>
**Evidence:** conductor/tracks/<track-id>/verification/phase-2.md
-->

## Phase 3: Docs + Final Verification

- **Goal:** Documentation describes the preview; the full verify chain is green on the final tree including pre-existing goldens.
- **Depends on:** Phase 2
- **Covers:** FR-8, AC-8, AC-9, NFR-1, NFR-2
- **Touches:** `docs/animation.md`, `conductor/tech-stack.md`
- **Verification:** `pnpm verify`
- **Status:** verified
**Result:** verified
**Checkpoint:** 9a92609
**Evidence:** conductor/tracks/20261209-animated-html-preview/verification/phase-3.md

- [x] **P3.T1: Documentation** — covers: FR-8, AC-9
  - [x] **P3.T1.1: `docs/animation.md` preview section** — `--html` / MCP usage, duration/default-hold semantics, controls, determinism note
  - [x] **P3.T1.2: Dated tech-stack note** — preview builder added to the render layer record
- [x] **P3.T2: Final verification** — covers: AC-8, NFR-2
  - [x] **P3.T2.1: Full `pnpm verify`** — typecheck, lint, tests (incl. pre-existing goldens), build all pass on the final tree

<!--
The primary appends after acceptance:
**Result:** verified
**Checkpoint:** <short-sha>
**Evidence:** conductor/tracks/<track-id>/verification/phase-3.md
-->

<!--
Review fixes are appended by `conductor-review` as:

## Phase R1: Review Fixes

- **Goal:** Resolve review findings ...
- **Depends on:** Phase 3
- **Covers:** review findings
- **Touches:** ...
- **Verification:** ...
- **Status:** pending

- [ ] **R1.T1: Resolve <finding ID>** — covers: <finding ID>
-->
