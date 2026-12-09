# Phase R1 evidence — review fixes (round 1)

Fast path (conductor-review §7.2): two Low findings, localized mechanical fixes.

## Findings resolved

- **F1** (`src/render/preview.ts` `togglePlay`): pressing Play on the last
  frame with loop off now resets `index = 0` and `show()` before
  `schedule()`, instead of holding the last frame for its duration and
  stopping with no visible replay. Structural assertion added to
  `test/render/preview.test.ts` (AC-4 test).
- **F2** (`test/integration/preview.test.ts`): two cases added — MCP
  `px_render {html:true, onion:1}` rejects with `E_USAGE` and writes no
  `.html`; CLI `--html --export` writes both `exported.html` and
  `exported.sheet.png` with `preview` and `sheet` envelope receipts.

## Verification

- `pnpm vitest run test/render/preview.test.ts test/integration/preview.test.ts` — 25 passed.
- `pnpm verify` — exit 0: typecheck clean; lint 1 pre-existing warning
  (`test/recipe/version-1-2.test.ts:50`, outside diff); vitest 127 files /
  1170 tests passed (incl. pre-existing goldens); build clean
  (`pnpm build` and `pnpm typecheck` re-confirmed exit 0 separately).
