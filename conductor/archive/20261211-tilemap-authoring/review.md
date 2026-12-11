# Review — 20261211-tilemap-authoring

Reviewer: `conductor-reviewer` subagent (read-only), one round.
Verdict: **approve_with_nits** — no critical or major findings.

## Findings and resolutions

1. **Minor — normalize/gate tests outside the verify gate.**
   `test/recipe/tilemap.test.ts` was not included by any vitest project, so the
   16 schema-1.5 acceptance/canonical-serialization tests never ran under
   `pnpm verify`. Resolved in `74375bb`: moved to
   `test/unit/recipe-tilemap.test.ts` (included `unit` project); the wholesale
   `test/recipe/` directory stays excluded (pre-existing 1.2/1.4 failures).
2. **Minor — critique fix ops targeted the synthetic tilemap layer.**
   `buildCritique` derived `target_layer` from `compiled.layers[0]`, which is
   the synthetic `tilemap` layer for tilemap recipes; applying such a fix would
   fail target-layer validation. Resolved in `74375bb`: layer id now derives
   from the first drawn recipe layer (`recipe.layers[0]`), matching the CLI's
   existing idiom, with fallback to the previous compiled-layer pick. Regression
   test `test/critique/tilemap.test.ts` asserts every fix target names a
   declared layer (verified red without the fix, green with it).

## Acceptance coverage (reviewer-confirmed)

- AC-1 explicit golden bake; AC-2 mask mapping + single-site unmatched error at
  normalize and compile; AC-3 static tilemap across frames through
  sheet/GIF/APNG/HTML; AC-4 pre-1.5 byte-identity + 1.4/1.1 rejection naming
  1.5; AC-5 CLI/MCP passthrough with no new verbs/schemas; AC-6 integrated
  verify green with goldens/scores untouched.

## Post-review verification

`pnpm verify` after `74375bb`: exit 0, **137 files, 1273/1273 tests** (1256
pre-review + 16 newly gated + 1 critique regression).
