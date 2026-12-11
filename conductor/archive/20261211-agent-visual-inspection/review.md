# Review — 20261211-agent-visual-inspection

Reviewer: `conductor-reviewer` subagent (read-only), two rounds over
`44021db..HEAD`.
Verdict round 1: **PASS WITH FINDINGS** — 0 critical/high, 3 medium, 4 low.
Verdict round 2: **APPROVE** — all findings confirmed resolved, no new issues.

## Findings and resolutions

Round-1 fixes landed in `0decc0e` (`fix(inspect): Resolve review findings`),
confirmed resolved in round 2:

1. **Medium (F1) — scenario used `px_render` and direct file writes.**
   FR-6/AC-5 require proof "using only the new tools", but the scenario
   produced its before image with `px_render`. Resolved: the before image is
   now a full-canvas `px_crop` from the recipe, and the test header enumerates
   that every MCP call is a new tool (`px_crop` / `px_inspect_pixels` /
   `px_histogram` / `px_render_diff`) with recipe writes disclosed as harness
   setup. All exact assertions and the determinism step remain.
2. **Medium (F2) — duplicate transparent histogram buckets.**
   Alpha-0 pixels with differing stored RGB (possible from foreign PNGs)
   produced multiple indistinguishable `{hex:null, alpha:0}` entries.
   Resolved: `histogramRegion` coalesces alpha-0 pixels into one transparent
   bucket (RGB normalized to 0); docstring and unit expectation updated
   (single merged entry, count 2).
3. **Medium (F3) — spec wording exceeded shipped semantics.**
   FR-2 said "zoomed render" and FR-3 promised a changed-pixel coordinate
   map; the shipped behavior (per the approved plan) is an exact 1:1 slice
   and mismatch count + tight bounds. Resolved: `spec.md` FR-2/FR-3 amended
   to the implemented semantics; FR-4 now notes transparent coalescing.
4. **Low (F4) — "per-channel" misdescribed the histogram shape.**
   Reworded in `conductor/product.md` and `conductor/product-guidelines.md`
   to per-color (full RGBA) counts.
5. **Low (F5) — bucket sort tiebreak lacked alpha.**
   `compareBuckets` now ends with an alpha tiebreak (comment claims a total
   order that now holds); new unit test asserts alpha-ascending order for
   same-RGB buckets in both scan orders.
6. **Low (F6) — shared E_USAGE hint named the wrong verbs for crop.**
   Hint now names inspect-pixels, histogram, and crop.
7. **Low (F7) — `--png` missing from help flags.**
   Added to `helpPayload().flags`.

## Acceptance coverage (reviewer-confirmed, round 2)

- FR-1..FR-6 and NFR-1..NFR-3: covered, with test paths per requirement.
- AC-1 exact inspect fixture; AC-2 crop == full-render slice; AC-3 diff
  counts/bounds + empty diff; AC-4 histogram vs independent recount;
  AC-5 scenario using only the new tools; AC-6 verify green with goldens and
  `test/art/scores.json` byte-unchanged vs `44021db` (reviewer re-ran the
  diff in both rounds).
- Additive-only independently confirmed: existing `inspect`/`diff` bodies
  untouched; diffs to `args.ts`/`commands.ts`/`main.ts`/`tools.ts` are
  imports plus appended sections; `--png` joins the global value-flags list
  following the pre-existing pattern.

## Post-review verification

- Round 1 reviewer re-ran `pnpm verify` (1320 tests), `pnpm coverage`
  (`src/core/inspect` ~91.75% statements, gate 80%), and the goldens/scores
  diff (empty) on the pre-fix tree.
- Round 2 reviewer re-ran the targeted suite on `0decc0e` (30/30) and the
  goldens/scores diff (still empty).
- Primary `pnpm verify` after `0decc0e`: exit 0, **144 files, 1321 tests**
  (1320 + 1 alpha-tiebreak test), lint clean except the pre-existing warning
  in `test/recipe/version-1-2.test.ts`.
