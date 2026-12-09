# Phase 1 Verification — HTML Builder Core

- **Track:** 20261209-animated-html-preview — Animated HTML Preview
- **Phase:** 1 — HTML Builder Core
- **Date:** 2026-12-09
- **Branch:** `feat/20261209-animated-html-preview`
- **Base commit:** `e42c219fe7fbe066270e5446dcadb736da904e35`
- **Head commit:** `3aaad78282f3db3d0af91d3a9b784aae8da5b263`
- **Result:** verified

## Commits

| Commit | Summary |
|---|---|
| `829b7f7c4b0ccc8a04e8a4ba78d982b9efcea1a3` | `test(render): add failing preview builder tests` |
| `3aaad78282f3db3d0af91d3a9b784aae8da5b263` | `feat(render): add deterministic animated HTML preview builder` |

## What was built

`buildPreviewHtml(frames)` in `src/render/preview.ts` is a pure builder: it takes
compiled frame PNGs with optional declared durations (`PreviewFrame`) and returns
one deterministic, self-contained HTML string. Timings are emitted as a
machine-readable `DURATIONS` JSON array alongside the base64 `FRAMES` data URIs;
a frame without a declared duration (frame 0 included) holds for the 100ms
player-layer default (`PREVIEW_DEFAULT_DURATION_MS`), leaving the recipe and its
meta timeline untouched. The inline player implements play/pause toggle, loop
toggle (on by default, so playback stops at the last frame when loop is off),
prev/next stepping, and integer scaling fitted to the window with a minimum
factor of 1 over a CSS checkerboard backdrop (`image-rendering: pixelated`,
conic-gradient). No external references, timestamps, paths, or random ids are
emitted. An empty frame list, an empty PNG, or a non-positive-integer duration
throws `PxError` `E_BAD_PARAM`, consistent with the render layer.

## Commands

| Layer | Command | Exit | Summary |
|---|---|---|---|
| Test (red, test-first) | `pnpm vitest run test/render/preview.test.ts` | 1 | Failed before implementation as expected: `Cannot find module '../../src/render/preview.js'` |
| Test (verification) | `pnpm vitest run test/render/preview.test.ts` | 0 | 1 test file passed; 14 tests passed |
| Typecheck | `pnpm typecheck` | 0 | `tsc --noEmit` clean |
| Lint | `pnpm exec biome check src/render/preview.ts test/render/preview.test.ts` | 0 | 2 files checked, no fixes applied |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
|---|---|---|---|
| AC-3 | Declared durations honoured exactly; undeclared frames (incl. frame 0) hold 100ms in the player only | `preview.test.ts` timing tests: mixed declared/default, all-default, extreme declared values (1ms, 3600000ms), single-frame; emitted `DURATIONS` array asserted | PASS |
| AC-4 | Prev / play-pause / next / loop controls present and functional, incl. stop at last frame with loop off | `preview.test.ts` control tests: button/toggle elements and `setTimeout`/`DURATIONS[index]` scheduling, play-toggle, step, and loop-off stop logic asserted in the emitted script | PASS |
| AC-5 | Pixelated integer scaling fitted to the window, minimum factor 1 | `preview.test.ts`: `image-rendering: pixelated`, `Math.floor` + `Math.max(1, ...)` fit on natural dimensions, resize handling asserted | PASS |
| AC-6 | Self-contained: no external URLs/resources, no timestamps or absolute paths | `preview.test.ts`: no `http(s)://`, `<link`, `//cdn`, non-data `src=`, `href=`, `Date.now`/`new Date`, generated markers, ISO timestamps, or absolute paths in output | PASS |
| AC-7 | Deterministic: two builds over the same inputs are byte-identical | `preview.test.ts` golden rerun: two builds (incl. freshly re-encoded PNGs) produce identical strings | PASS |

Additional coverage: frame order preserved with base64 round-trip back to the
input PNG bytes; `Uint8Array` subarray offsets embedded correctly; empty frames,
empty PNG, and invalid durations rejected with `E_BAD_PARAM`.

## Evidence paths

- `conductor/tracks/20261209-animated-html-preview/verification/phase-1.md` (this file)
- `src/render/preview.ts`
- `test/render/preview.test.ts`

## Deviations

None. Work stayed within Touches (`src/render/preview.ts`,
`test/render/preview.test.ts`) plus this evidence file.

## Notes

- API kept minimal and pure for Phase 2 reuse: `buildPreviewHtml(frames:
  readonly PreviewFrame[]): string`, with `PreviewFrame { png: Uint8Array;
  duration?: number }` and `PREVIEW_DEFAULT_DURATION_MS = 100`.
- Empty input behaviour (smallest sensible, per brief): throw `PxError`
  `E_BAD_PARAM`, consistent with the render layer; covered by tests.
- Loop toggle defaults on (checkbox checked) in the emitted player; with loop
  off, playback stops at the last frame.
- Browser playback itself is not exercised in this phase (no DOM/browser rig in
  the unit suite); Phase 3 owns the end-to-end preview path. Timing/control
  assertions read the machine-readable `DURATIONS` array and emitted script
  structure.

## Primary verification

- Command: `pnpm vitest run test/render/preview.test.ts` — exit 0 (1 file, 14 tests passed), run by primary on the reported head `3aaad78`.
- Command: `pnpm typecheck` — exit 0.
- Command: `pnpm exec biome check src/render/preview.ts test/render/preview.test.ts` — exit 0.
- `phase_guard.py` (track 20261209-animated-html-preview, phase 1, reported 829b7f7,3aaad78): ok — clean tree (evidence ignored), no state/secret/outside-Touches violations, `can_squash: true`.
- Result: pass. AC-3..AC-7 accepted on structural/golden evidence above.
