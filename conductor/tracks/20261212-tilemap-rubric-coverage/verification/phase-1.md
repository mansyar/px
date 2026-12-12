# Phase 1 Verification — Tilemap Assets, Goldens, and Gate Wiring

**Result:** verified (orchestrator independently re-verified; subagent report not taken on trust)
**Date:** 2026-12-12
**Base:** `3e457953bfe98aa071cf5a25885820d0b19bdca4` · **Branch:** `feat/20261212-tilemap-rubric-coverage`

## What was delivered

- `test/art/meadow/` — explicit-tiles asset: v1.5 recipe, 64×64, 4×4 grid of 16px tiles,
  tileset `[grass, dirt, stone]`, tight 16×16 part-tagged prototypes at identity cells,
  tree/flower overlay drawn above the tilemap bottom layer; `.design.md`, `.calls.json`
  (3 anchors, validate, exactly one `--strict` render), `.sha256` golden.
- `test/art/shore/` — auto-terrain asset: v1.5 recipe, 96×80, 6×5 grid, terrain
  `grass` with a 3×3 `sand` block (cols 2–4, rows 1–3); `sand` masks cover interior
  (255), popcount-5 edges (248/214/107/31) and popcount-3 corners (208/104/22/11)
  mapped to `sand`/`sand_edge`/`sand_corner` prototypes; all 18 produced grass masks
  mapped to `grass`; `.design.md`, `.calls.json`, `.sha256` golden.
- `test/art/assets.test.ts` — ASSETS extended 7→9 (`meadow`, `shore` appended),
  `REQUIRED_ANCHORS` entries added, header count updated.
- `scripts/rubric.mjs` — ASSETS extended 7→9; `--dry-run` short-circuits after
  asset/pass validation and before credential resolution/fetch, so dry-run is fully
  offline (previously exited 2 without a key). Non-dry-run path unchanged.

## Goldens

- meadow: `0166da1790a9ddf43b915027f176d40634df85245c0d4c19d04733b020936728`
- shore: `15821774034bf282a4f17907df051122ee87af8b951bf2f34277146cd76e43bf`

Both rendered twice via CLI `--strict` with identical digests (info-only findings);
`assets.test.ts` re-renders twice and hash-compares on every run.

## Independent verification (orchestrator)

- `pnpm verify` — green: **144 test files / 1329 tests passed**, typecheck ✓,
  `typecheck:scripts` (strict checkJs) ✓, lint ✓ (1 pre-existing warning in untouched
  `test/recipe/version-1-2.test.ts`), build ✓. First run hit a flaky
  `test/benchmarks/performance.test.ts` 5s timeout under load (median render 652 ms);
  the file passes alone in 1.68s and the full verify re-run was green.
- Offline dry-run (no `PX_RUBRIC_API_KEY` set):
  - `--asset meadow --pass A --dry-run` → exit 0
  - `--asset shore --pass B --dry-run` → exit 0
  - `--asset nope --pass A --dry-run` → usage error, exit 1 (unchanged)
  - `--asset potion --pass A --dry-run` → exit 0 (existing assets unaffected)
- Diff audit vs base: only `scripts/rubric.mjs`, `test/art/assets.test.ts` modified
  (plus already-committed conductor state) and the two new asset dirs untracked.
  `git diff <base> -- src test/art/scores.json <seven existing asset dirs>
  test/art/rubric.test.ts test/art/assets-v2.test.ts test/art/scoring-artifacts.test.ts
  test/art/personal.test.ts` is empty (0 lines) — **zero `src/` changes,
  `scores.json` and all seven existing assets byte-identical, no fabricated scores**.
- Seven-count audit: `rubric.test.ts` (scored record over frozen `scores.json`) stays 7;
  v2/personal lists stay; only gate-discovery counts (`assets.test.ts`, `rubric.mjs`) moved to 9.

## Deviations recorded (recipes only, additive scope)

- Palette bases tuned inside the new recipes to clear strict-lint contrast/collision
  rules (grass `#2c5c1a` meadow / `#1f4710` shore, etc.); no engine changes.
- Shore same-material parts separated by dominant painted tone + declared `facing`
  (`sand_edge` filled `sand.t3`, `tufts` mostly `grass.t1`) so `VALUE_COLLISION`
  compares real tones; documented in `shore.design.md`.
