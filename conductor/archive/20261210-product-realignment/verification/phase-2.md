# Phase 2 Verification — dated-note cleanup and audits

- **Track:** 20261210-product-realignment — Product Realignment
- **Phase:** 2 — dated-note cleanup and audits
- **Date:** 2026-12-10
- **Branch:** chore/20261210-product-realignment
- **Base commit:** dd22ed5
- **Head commit:** e7f3502 (`docs(product): fold dated notes into realigned body`)
- **Result:** verified

## Summary

`conductor/product.md` no longer carries the two superseded November 2026 dated notes. Their durable truth was verified against the Phase-1-reframed body and folded/remainder-checked before removal: shipped animation scope (recipe v1.4 `frames` model, per-frame lint/strict gating, deterministic single-row sprite-sheet packing, `--onion` view, `timeline` metadata, frame authoring, HTML preview, GIF/APNG), Godot 4 headless validation/hardening, achieved gate and legibility metrics with disclosed residual strict-gate gaps, the binary-alpha resolution (restated without stale phase framing, translucent alpha as RM-10 future scope), MCP host facts, and the shipped-vs-future split all live in the body. Exactly one new dated note (2026-12-10, product realignment) records the realignment and states that git history and archived tracks preserve the superseded notes. Residual stale framing found by the general audit was cleaned: the Resolved line "Binary alpha is sufficient for Phase 1…" restated as shipped-scope sufficiency with RM-10 deferred; "debug sheet is secondary" restated as an opt-in supplement; the Godot assumption's future-tense "confirmed when the exporter is written" replaced with the shipped headless-validation fact (4.7.2 and 4.5.2); "Public npm/registry publication" restated as "npm/registry publication" for this private local tool; video encoders folded explicitly into future scope beyond shipped GIF/APNG. Vision determinism/indexed-canvas principles and the Open Questions "none blocking" line are preserved.

## Commands

| Layer | Command | Exit code | Summary |
|---|---|---|---|
| Stale-claim grep | `grep "Phase 1 static\|Phase 1\|Phase 2\|single-frame\|pixel artist\|Pixel artist\|secondary\|scoped engine\|browser-preview\|non-goal\|Scope creep\|member of the public\|Solo game developer\|tertiary\|deferred" conductor/product.md` | 0 (no matches) | No stale phase/persona/scope-creep framing remains in `conductor/product.md` |
| Dated-note grep (old) | `grep "Dated note \(2026-11-18\|Dated note \(2026-11-19\|2026-11-18\|2026-11-19" conductor/product.md` | 0 (no matches) | Neither old dated-note heading nor bare old date strings remain |
| Dated-note grep (new) | `grep "Dated note \(2026-12-10" conductor/product.md` | 0 (1 match) | Exactly one 2026-12-10 dated note, line 104 |
| Roadmap-link grep | `grep "RM-9\|RM-10\|RM-11\|roadmap\.md" conductor/product.md` | 0 (6 matches) | Lines 54, 58, 59, 60, 99, 104: RM-9/RM-10/RM-11 deferred items linked, roadmap owns ordering |
| Diff scope (worktree, pre-commit) | `git diff --stat` | 0 | `conductor/product.md` only (8 insertions, 10 deletions) |
| Diff scope (phase) | `git diff --stat dd22ed5..HEAD` | 0 | `conductor/product.md` only (8 insertions, 10 deletions) |
| Diff scope (origin) | `git diff --stat origin/main...HEAD` | 0 | 8 files: `conductor/product.md` plus primary-managed Conductor state (`roadmap.md`, `tracks.md`, track `index.md`/`metadata.json`/`plan.md`/`spec.md`, `verification/phase-1.md`); no code, test, config, or dependency files |
| Full verification | `pnpm verify` | 0 | typecheck clean; typecheck:scripts clean; lint clean except one pre-existing warning (`lint/style/noNonNullAssertion` in `test/recipe/version-1-2.test.ts:50`, warning not error, unrelated to this docs-only change); tests 131 files / 1234 passed; build clean |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
|---|---|---|---|
| AC-1 | `pnpm verify` exits 0 on the finished branch | Full verification row above; Primary verification section below (primary rerun, exit 0) | pass |
| AC-2 | No stale-scope/persona remnants | General stale grep above covers spec terms plus `scoped engine`, `browser-preview`, `non-goal`, `member of the public`, `tertiary`, `deferred` — no matches; cleaned lines: Resolved binary-alpha (line 99), Risks debug-sheet row (line 82), Godot assumption (line 90), npm row (line 62) | pass |
| AC-3 | Future scope lists RM-9/RM-10/RM-11 with decision criteria and links `conductor/roadmap.md` | `conductor/product.md` lines 54–64 (RM-9/RM-10/RM-11 rows with criteria; roadmap link line 54); roadmap-link grep — 6 matches | pass |
| AC-4 | Audit evidence table exists; each row traces a body claim to a shipped source | FR-6 shipped-reality audit table in Notes below | pass |
| AC-5 | Diff touches only `conductor/product.md` plus Conductor state files | `git diff --stat dd22ed5..HEAD` = `conductor/product.md` only; `git diff --stat origin/main...HEAD` = product.md + 7 primary-managed conductor files, no code/tests/config | pass |
| AC-6 | 2026-11-18/19 dated notes absent; 2026-12-10 note recording the realignment present | Old-note grep — no matches; new-note grep — exactly 1 match, line 104, stating the two superseded November 2026 notes are folded into the body and preserved in git history/archived tracks | pass |

Body-shipped-reality check (FR-1/FR-2/FR-4): `conductor/product.md` lines 40–50 (shipped scope), 9–14 (personas), 28–29 (achieved gate 3.82 / legibility 9/11/12/11); Risks table lines 78–84 has no animation-creep row. (Review F1 relabeling note: this table now uses spec.md AC ids.)

Preservation checks: Vision determinism + indexed-canvas principles unchanged (lines 5–7); Open Questions "none blocking" preserved (line 102); Integrations facts (MCP hosts, Godot 4, Node `node:zlib`) preserved (lines 72–74); Future scope carries decision criteria with RM-9/RM-10/RM-11 linked to `conductor/roadmap.md` (lines 54–64).

## Evidence paths

- `conductor/product.md` (commit e7f3502)
- This file: `conductor/tracks/20261210-product-realignment/verification/phase-2.md` (left uncommitted for the primary state commit, per brief allowance)

## Deviations

None. Only `conductor/product.md` changed in the phase commit (`git diff --stat dd22ed5..e7f3502`: 1 file, 8 insertions, 10 deletions). The explicit dashed old dates were also removed from the achieved-legibility sentence (now "in the archived agent-legibility verification") so the dated-note-heading audit is unambiguous; the figures and archived provenance remain in the body.

## Notes

### FR-6 shipped-reality audit table

Every rewritten claim in `conductor/product.md` mapped to its shipped source:

| Rewritten claim (body location) | Shipped source |
|---|---|
| Animation `frames` model (frame 0 = top-level `layers`), per-frame lint with strict gating on any frame, deterministic single-row sprite-sheet packing on framed `--export` (`<stem>.sheet.png` + `<stem>.sheet.meta.json`) (line 43) | Archived track `20261119-animation-foundations` |
| `--onion <index>` three-panel neighbor view; additive `timeline` block in framed export metadata (lines 43–44) | Archived track `20261119-animation-playback` |
| `px frame` CLI verbs and MCP `px_frame` tool (line 43) | Archived track `20261120-frame-authoring` |
| Deterministic self-contained HTML preview (`render --html` / MCP `html: true`) (line 44) | Archived track `20261209-animated-html-preview` |
| `render --gif` / `--apng` + MCP `gif`/`apng`; deterministic GIF89a/APNG honoring declared durations (100 ms default), looping forever (line 44) | Archived track `20261209-animated-export-encoders` |
| Godot 4 metadata + generic schema validated headlessly (4.7.2, 4.5.2), offset/anchor contract, PNG/meta hash invariance (line 49; assumption line 90) | Archived tracks `20261210-godot-export-hardening` + `20261119-godot-export-validation` |
| Lint severity tiers; `OUT_OF_BOUNDS`/`ORPHAN_PIXEL` block every gated call (line 48) | Archived track `20261209-lint-severity-tiers` |
| Recipe portability: `design.style_snapshot` embedded at init; lone `.px.json` renders byte-identically after moving (line 50) | Archived track `20261209-recipe-portability`; `conductor/tech-stack.md` |
| Static core: indexed slot canvas, dual palette model, full op set, CLI+MCP one core (lines 42, 45–47) | Archived track `20261112-phase-1-static-sprite-engine` |
| Tilemap authoring / auto-tiling deferred with decision criterion (line 58) | `conductor/roadmap.md` RM-9 |
| Translucent alpha deferred; binary alpha + dithering sufficient for shipped scope (lines 59, 99) | `conductor/roadmap.md` RM-10 |
| Interactive GUI editor spike deferred; promote only if it earns its keep (line 60) | `conductor/roadmap.md` RM-11 |
| RNG; npm/registry publication; interpolation/tweening, general playback/player beyond shipped HTML preview, video encoders beyond shipped GIF/APNG; engine exports beyond Godot 4 — unroadmapped future scope with criteria (lines 61–64) | Future-scope table dashes; ordering owned by `conductor/roadmap.md` (line 54) |
| Publishable gate achieved: mean 3.82, zero below-floor, `gemini-3.5-flash-lite`, seven assets / 14 passes (line 29) | Archived track `20261118-gate-publishable-pass`; `test/art/scores.json`; `node scripts/rubric-report.mjs` (`package.json` `rubric:report`) |
| Agent legibility achieved: 9/11/12/11 calls within 12-call budget, zero `OUT_OF_BOUNDS`/`ORPHAN_PIXEL`, silhouettes 5/4/5/5, residual strict-gate gaps disclosed (line 28) | Archived track `20261118-agent-legibility-verification` |
| MCP hosts (OpenCode and other MCP hosts), Node `node:zlib`, Godot 4 first validated target (lines 72–74) | `conductor/tech-stack.md` / `conductor/workflow.md` config facts; Godot tracks above |

### Dated-note folding check (P2.T1)

| Superseded note content | Body location after folding |
|---|---|
| Shipped animation scope (frames, onion, packing, timeline) vs deferred items | Lines 40–50 shipped; lines 52–64 future scope (RM-9/RM-10/RM-11 + unroadmapped items, incl. video beyond shipped GIF/APNG) |
| GIF/APNG listed as not-yet-shipped in the superseded note | Lines 44 shipped (above); video encoders remain future scope, line 63 |
| Achieved gate / legibility figures | Lines 28–29 as achieved state with residual gaps disclosed |
| "Binary alpha sufficient" resolution | Line 99 restated for shipped scope; RM-10 future scope lines 59, 99 |
| MCP host / Godot / Node integration facts | Lines 72–74, 49, 90 |

`pnpm verify` note: the single lint warning (`noNonNullAssertion` in `test/recipe/version-1-2.test.ts:50`) is pre-existing, warning-severity, and outside this phase's Touches; verify exited 0 (131 test files / 1234 tests passed, build clean). This evidence file is left uncommitted for the primary state commit per the brief allowance; `git status --short` was clean before writing it.

## Primary verification

- **Command:** `pnpm verify` (run independently by primary agent)
- **Exit code:** 0
- **Result:** pass — typecheck, typecheck:scripts, lint (1 pre-existing warning, outside Touches), 131 test files / 1234 tests passed, build clean.
- **Ground-truth checks:** `git diff --stat dd22ed5..HEAD` = `conductor/product.md` only; `git diff --stat origin/main...HEAD` = product.md plus primary-managed Conductor state only (no code/test/config). Primary read of final product.md confirmed shipped scope, RM-9/RM-10/RM-11 future scope, achieved metrics, preserved Vision/Constraints/Integrations/Open Questions, and exactly one 2026-12-10 dated note with both old notes removed.
- **Guard:** false-positive state-file blocker as in Phase 1 (product.md is this track's Touches file; phase_base in the stale run file spans Phase 1). No files outside Touches in the phase commit.
- **Squash:** single task commit `e7f3502` already in phase-commit form; checkpoint recorded without redundant reset.
