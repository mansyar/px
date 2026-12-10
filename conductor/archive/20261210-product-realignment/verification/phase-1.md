# Phase 1 Verification — product.md body reframe

- **Track:** 20261210-product-realignment — Product Realignment
- **Phase:** 1 — product.md body reframe
- **Date:** 2026-12-10
- **Branch:** chore/20261210-product-realignment
- **Base commit:** 94101b003243dea35349ecc50f531dbe702b99a1 (94101b0)
- **Head commit:** 8e76adc8f7ccf85351f26ef8e65862a649efae92 (8e76adc)
- **Result:** verified

## Summary

`conductor/product.md` body sections now state current truth: shipped animation/HTML/GIF/APNG scope in `## Scope` ("In scope (shipped)"), private-tool personas (AI agent primary, single operator as the human user), Achieved-state metrics (publishable gate mean 3.82 zero below-floor; legibility 9/11/12/11 calls, zero `OUT_OF_BOUNDS`/`ORPHAN_PIXEL`, silhouettes 5/4/5/5), a roadmap-owned "Future scope" table, and removal of the "Scope creep toward animation" risk row. Vision (determinism + indexed-canvas principles), Constraints, Integrations facts (MCP hosts, Godot 4, Node zlib), Open Questions ("none blocking"), and both dated notes (2026-11-18, 2026-11-19) are untouched per the Phase 1 brief; dated-note removal/replacement is Phase 2.

## Commands

| Layer | Command | Exit code | Summary |
|---|---|---|---|
| Full verification | `pnpm verify` | 0 | typecheck clean; typecheck:scripts clean; lint clean except one pre-existing warning (`lint/style/noNonNullAssertion` in `test/recipe/version-1-2.test.ts:50`, warning not error, unrelated to this docs-only change); tests 131 files / 1234 passed; build clean |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
|---|---|---|---|
| FR-1 | Scope states shipped reality (static + animation, packing, onion-skin, HTML preview, GIF/APNG, severity tiers, Godot validation, portability) | `conductor/product.md` lines 40–50 (`## Scope` → "In scope (shipped)"); `git diff --stat 94101b0..HEAD` = `conductor/product.md` only | pass |
| FR-2 | Personas describe the private tool: AI agent primary, single operator (solo developer) as the human user; fictional-public personas removed | `conductor/product.md` lines 9–14 (`## Personas`); stale-claim grep over `conductor/product.md` for `Pixel artist|Solo game developer` — no matches | pass |
| FR-3 | Future scope is roadmap-owned with deferred items linked to RM ids and decision criteria | `conductor/product.md` lines 52–64 ("Future scope" table: RM-9 tilemaps, RM-10 translucent alpha, RM-11 GUI spike, unroadmapped RNG/npm/interpolation/extra engines) | pass |
| FR-4 | Metrics restated as achieved/current state; "Scope creep toward animation" risk removed | `conductor/product.md` lines 28–29 (legibility + publishable gate figures, residual strict-gate gaps disclosed); `## Risks & Unknowns` table lines 78–84 has no animation-creep row; stale-claim grep `Scope creep` — no matches | pass |
| FR-6 (inventory; table itself is Phase 2) | Audit of shipped capabilities from archived tracks + deferred items with roadmap IDs captured for Phase 2 | Notes section below (P1.T1 audit inventory) | pass |

Additional preservation checks: Vision determinism/indexed-canvas principles unchanged (lines 5–7); Integrations facts unchanged (lines 72–74); Open Questions "none blocking" preserved (line 102); both dated notes untouched (lines 104–106); no 2026-12-10 note added (Phase 2).

## Evidence paths

- `conductor/product.md` (commit 8e76adc)
- This file: `conductor/tracks/20261210-product-realignment/verification/phase-1.md` (left uncommitted for the primary state commit, per brief allowance)

## Deviations

None. Only `conductor/product.md` changed (`git diff --stat 94101b0..8e76adc`: 1 file, 24 insertions, 17 deletions). Heading `## Target Users` renamed to `## Personas` and `## Scope & Non-Goals` replaced by `## Scope` within the same Touches file, as the FR-2/FR-3 reframe requires.

## Notes

### P1.T1 audit inventory (for Phase 2 FR-6 evidence table)

Shipped capabilities → source track:

| Capability | Source |
|---|---|
| Recipe v1.4 `frames` model (frame 0 = top-level `layers`), deterministic single-row sprite-sheet packing (`<stem>.sheet.png` + `<stem>.sheet.meta.json`), per-frame lint, strict gating on any frame | `20261119-animation-foundations` (PR #20) |
| `--onion <index>` three-panel neighbor view; additive `timeline` block in framed export metadata | `20261119-animation-playback` (PR #21) |
| `px render --gif`/`--apng` + MCP `gif`/`apng` params; deterministic GIF89a/APNG honoring declared durations, 100 ms default per frame, looping forever | `20261209-animated-export-encoders` |
| Godot 4 headless export validation (4.7.2 + 4.5.2), offset/anchor contract, PNG/meta hash invariance across import | `20261210-godot-export-hardening` + `20261119-godot-export-validation` (PR #19) |
| Frame authoring CLI verbs (`px frame`) + MCP `px_frame` tool | `20261120-frame-authoring` |
| Deterministic self-contained animated HTML preview (`render --html` / MCP `html: true`) | `20261209-animated-html-preview` |
| Lint severity tiers (`OUT_OF_BOUNDS`/`ORPHAN_PIXEL` error-tier, block every gated call) | `20261209-lint-severity-tiers` |
| Recipe style-snapshot portability (`design.style_snapshot`; lone `.px.json` renders byte-identically after moving) | `20261209-recipe-portability` (per `conductor/tech-stack.md` dated notes) |
| Static sprite engine core: indexed slot canvas, dual palette model, full op set, CLI+MCP sharing one core | `20261112-phase-1-static-sprite-engine` (Phase 1 closeout) |

Deferred items → roadmap ID (`conductor/roadmap.md`):

| Item | Roadmap ID |
|---|---|
| Tilemap authoring / auto-tiling | RM-9 |
| Translucent alpha (version-gated per-layer alpha) | RM-10 |
| Interactive GUI editor spike | RM-11 |
| Randomized operations (RNG) | — (unroadmapped; recorded in Future scope table) |
| Public npm/registry publication | — (unroadmapped; recorded in Future scope table) |
| Interpolation/tweening, general playback runtime/player editing beyond shipped HTML preview | — (unroadmapped; recorded in Future scope table) |
| Engine-specific exports beyond Godot 4 + generic schema | — (unroadmapped; recorded in Future scope table) |

Metrics sources: publishable gate PASS mean 3.82, zero below-floor, `gemini-3.5-flash-lite`, seven assets / 14 passes (`conductor/archive/20261118-gate-publishable-pass`, `test/art/scores.json`, tech-stack dated note 2026-11-18); legibility verification potion 9 / sword 11 / humanoid 12 / chest 11 calls, zero `OUT_OF_BOUNDS`/`ORPHAN_PIXEL`, silhouettes 5/4/5/5 (`conductor/archive/20261118-agent-legibility-verification`, tech-stack dated note), with disclosed residual strict-gate gaps on humanoid and chest.

`pnpm verify` note: the single lint warning (`noNonNullAssertion` in `test/recipe/version-1-2.test.ts:50`) is pre-existing, warning-severity, and outside this phase's Touches; verify exited 0.

## Primary verification

- **Command:** `pnpm verify` (run independently by primary agent)
- **Exit code:** 0
- **Result:** pass — typecheck, typecheck:scripts, lint (1 pre-existing warning, outside Touches), 131 test files / 1234 tests passed, build clean.
- **Guard:** phase_guard reported `can_squash: true`, single reported commit `8e76adc`, no files outside Touches; its "forbidden conductor state" blocker is a false positive for this docs-only track whose Touches file is `conductor/product.md` itself. Working tree clean apart from this evidence file.
- **Squash:** single task commit already in phase-commit form; checkpoint recorded as `8e76adc` without a redundant reset.
