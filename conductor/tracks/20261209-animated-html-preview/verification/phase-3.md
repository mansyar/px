# Phase 3 Verification — Docs + Final Verification

- Track: 20261209-animated-html-preview — Animated HTML Preview
- Phase: 3 — Docs + Final Verification
- Date: 2026-12-10
- Branch: `feat/20261209-animated-html-preview`
- Base commit: `cc37fecd962ab2fa1452cdc83c41bc40c74ad140`
- Head commit: `6f60014b56144129f71603e83810274b7ebc85c9` (docs; this evidence file left uncommitted for the primary state commit)

## Result

verified

`docs/animation.md` documents the shipped animated HTML preview (CLI `--html`
and MCP `html: true`, envelope receipt, frame order and self-containment,
player-only duration timing with the 100 ms default, controls and
presentation, determinism, and scope guards), and `conductor/tech-stack.md`
records the builder in the render layer with a 2026-12-10 dated note. The full
`pnpm verify` chain passed on the final tree, including the pre-existing
goldens suite, unchanged.

## Commands

| Layer | Command | Exit | Summary |
|---|---|---:|---|
| verification (overall) | `pnpm verify` | 0 | `$ pnpm typecheck && pnpm lint && pnpm test && pnpm build` — all four stages passed |
| typecheck | `tsc --noEmit` | 0 | clean |
| lint | `biome check .` | 0 | 235 files checked, no fixes applied; 1 pre-existing warning only: `test/recipe/version-1-2.test.ts:50` forbidden non-null assertion (outside Touches, untouched) |
| test | `vitest run` | 0 | 127 test files passed, 1168 tests passed (duration 84.90s), including the pre-existing goldens suite |
| build | `tsc -p tsconfig.build.json` | 0 | clean |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
|---|---|---|---|
| FR-8 | `docs/animation.md`, CLI `--help` text, and MCP tool descriptions document the preview in the same change | `docs/animation.md` gains "The animated HTML preview" section (after the onion view) plus the `walk` worked-example `--html` line naming `walk.html`; the two `duration` passages (intro, timeline block) now state the HTML player — not the compiler/renderer — interprets it. `--help` / MCP `html` mentions were shipped and verified in Phase 2 (`test/integration/preview.test.ts`, `test/mcp/reachability.test.ts`) | verified |
| AC-9 | `docs/animation.md` documents the preview and `--help` / MCP descriptions mention `--html` / `html` | New section covers: sibling `<stem>.html` via `--html` / MCP `html: true` with byte-identical output; additive envelope `preview {out, bytes, sha256}` (absent without the flag); every compiled frame embedded in order through the same deterministic PNG pipeline, fully self-contained (inline CSS/JS, base64, no external references/network); declared `duration` is the hold time, undocumented frames including frame 0 hold 100 ms, compiler/renderer semantics unchanged; play/pause, loop toggle (on by default, stops on last frame when off), previous/next step, checkerboard backdrop, integer pixelated scaling (minimum factor 1); determinism (pure function of the recipe, no timestamps/paths/random ids); `--html` rejected with `E_USAGE` beside `--blockout`/`--values`/`--onion`, allowed with `--debug`/`--export`; static recipes get a one-frame player. Every claim checked against `src/render/preview.ts` and the Phase 2 CLI/MCP hunks before writing | verified |
| AC-8 | Existing golden/render outputs are unchanged when `--html` is absent; `pnpm verify` green | `pnpm verify` exit 0 on the final tree (commands table above): 127 files / 1168 tests passed including the pre-existing goldens suite, with no `*.sha256` fixture touched (docs-only diff) | verified |
| NFR-2 | `pnpm verify` passes, and render outputs without `--html` remain byte-identical to current goldens | Same `pnpm verify` run; `git diff --stat` at base showed only the two Touches files modified, and the commit contains only `docs/animation.md` and `conductor/tech-stack.md` | verified |

## Evidence paths

- `docs/animation.md` — preview section, worked-example `--html` line and `walk.html` mention, duration-wording adjustments
- `conductor/tech-stack.md` — render/ layout line gains "animated HTML preview builder"; new 2026-12-10 dated note (track name, `src/render/preview.ts` pure builder + CLI/MCP wiring, duration player-only with 100 ms default, no new dependency, no schema change, determinism; test counts deliberately omitted from the note)
- `src/render/preview.ts`, `src/cli/commands.ts`, `src/cli/main.ts`, `src/mcp/tools.ts` — shipped contract the docs were verified against (read-only this phase)
- This file: `conductor/tracks/20261209-animated-html-preview/verification/phase-3.md`

## Deviations

- The tech-stack dated note also records that it supersedes the "player UI /
  static HTML previews remain out of scope" wording in the 2026-11-19
  animation-playback note, insofar as the HTML preview player is concerned;
  GIF/APNG/video encoders, interpolation and in-player editing/scrubbing
  remain out of scope. No history note was rewritten.
- The existing "No browser surface" line in the tech-stack Constraints
  section was left untouched (outside the brief's tech-stack scope items;
  the dated note carries the current position).
- No files outside the phase Touches were changed; no `src/`, test, or
  golden (`*.sha256`) file was modified.

## Notes

- Commit: `6f60014` docs(animation): document the animated HTML preview
  (`docs/animation.md`, `conductor/tech-stack.md` only).
- This evidence file is left uncommitted for the primary state commit,
  matching the Phase 2 pattern.
- Lint's single warning (`test/recipe/version-1-2.test.ts:50` non-null
  assertion) is pre-existing, outside Touches, and does not fail the gate;
  it was also present in the Phase 2 runs.
- No test counts were put in the tech-stack note; the numbers above are
  copied verbatim from this phase's `pnpm verify` output.

## Primary verification

- Command: `pnpm verify` — exit 0, run by primary (`typecheck && lint && test && build`): tsc clean; biome 235 files, 1 pre-existing warning (`test/recipe/version-1-2.test.ts:50`, outside Touches); vitest 127 files / 1168 tests passed including pre-existing goldens; build clean.
- `phase_guard.py` (phase 3, reported `9a92609`): ok — clean tree (evidence ignored), no state/secret/outside-Touches violations.
- Ownership note: the subagent's `conductor/tech-stack.md` hunk was transferred to the primary phase-complete state commit (the guard treats all conductor state as primary-owned); content unchanged, docs-only phase commit is `9a92609` (`docs/animation.md`).
- Result: pass. AC-8, AC-9, NFR-2 accepted.
