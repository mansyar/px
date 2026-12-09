# Phase 1 Verification — Personal Fixtures and Guard

- **Track:** 20261209-quality-gate-hygiene
- **Phase:** 1
- **Date:** 2026-12-09
- **Branch:** chore/20261209-quality-gate-hygiene
- **Base commit:** b25fe858bd6566f84cc8a4e4ad3ed802683c891d
- **Head commit:** 73ca7c4e94888e6169af1f47111f5f20d2db7c10

## Result

Verified. Both personal assets are authored complete (recipe, design note, calls transcript, sha256 digest), strict-render clean, and guarded by `test/art/personal.test.ts` (9 tests passing). Task-level commits only; this evidence file is left uncommitted per the brief.

## Commands

| Layer | Command | Exit code | Summary |
|---|---|---|---|
| CLI authoring | `pnpm exec tsx src/cli.ts frame add --file test/art/personal/ember-slime/ember-slime.px.json --from 0 --id squash --duration 120` (and `--id stretch`) | 0 | Frames 1–2 added to ember-slime (recipe promoted to version 1.4). |
| CLI validate | `pnpm exec tsx src/cli.ts validate --file test/art/personal/ember-slime/ember-slime.px.json` | 0 | Zero parse warnings; findings info-only (`BANDING`). |
| CLI strict render | `pnpm exec tsx src/cli.ts render --file test/art/personal/ember-slime/ember-slime.px.json --out .conductor/evidence/ember-slime.png --strict` | 0 | Digest `98c96268e2f16163b0635c7ff5814ab224891cedb99f28ae47fc1e0494cb4d75` (frame 0); info-only findings across all 3 frames. |
| CLI validate | `pnpm exec tsx src/cli.ts validate --file test/art/personal/forest-shrine/forest-shrine.px.json` | 0 | Zero parse warnings; findings info-only (`BANDING`, `CLUSTER_THIN`). |
| CLI strict render | `pnpm exec tsx src/cli.ts render --file test/art/personal/forest-shrine/forest-shrine.px.json --out .conductor/evidence/forest-shrine.png --strict` | 0 | Digest `5820ea453d40ba276ebf4a9a697c89e14c37943db682d058cba80aef3d53ede7`; info-only findings. |
| Lint/format | `pnpm biome check --write test/art/personal.test.ts` | 0 | No fixes needed; file already conformant. |
| Test (brief verification, run before and after commits) | `pnpm vitest run test/art/personal.test.ts` | 0 | 1 file passed, 9/9 tests passed. |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
|---|---|---|---|
| AC-1 | Author one medium-or-larger personal landscape scene deriving `medium`/`large` profile | `test/art/personal/forest-shrine/forest-shrine.px.json` (160×96); guard asserts dimensions and `profileFor(160,96)==='large'` | Pass |
| AC-2 | Author one small personal animated sprite | `test/art/personal/ember-slime/ember-slime.px.json` (24×24, version 1.4, 3 frames); guard asserts `recipe.frames.length===2` and transcript contains a `frame` call | Pass |
| AC-3 | Personal assets pass the strict gate with zero error/warning findings | Both assets' recorded strict renders exit 0 with info-only findings; guard re-renders twice from committed sources, exit ≠ `EXIT_LINT`, zero error/warning findings, digests equal committed `.sha256` | Pass |

## Evidence paths

- `test/art/personal/ember-slime/ember-slime.px.json`
- `test/art/personal/ember-slime/ember-slime.design.md`
- `test/art/personal/ember-slime/ember-slime.calls.json`
- `test/art/personal/ember-slime/ember-slime.sha256`
- `test/art/personal/forest-shrine/forest-shrine.px.json`
- `test/art/personal/forest-shrine/forest-shrine.design.md`
- `test/art/personal/forest-shrine/forest-shrine.calls.json`
- `test/art/personal/forest-shrine/forest-shrine.sha256`
- `test/art/personal.test.ts`
- `.conductor/evidence/ember-slime.png`, `.conductor/evidence/forest-shrine.png` (scratch strict renders)

## Deviations

- **Spec FR-1 vs plan dimensions (planned, followed the plan):** FR-1 says the personal scene's longest side exceeds every v2 asset, but v2 root `scene` is 256×256 and the plan fixes `forest-shrine` at 160×96 deriving `large`; AC-1 requires only medium-or-larger. Authored exactly 160×96; the guard asserts 160×96 and `profileFor` = `large` (and ember-slime `small`).
- **Authoring route:** Frame-0 recipes were written as JSON directly under `Touches` (mirroring the anim-duo/potion fixtures); ember-slime frames 1–2 were then added with genuine CLI `frame add --from 0` calls, and both assets were validated/inspected/strict-rendered through the CLI. Transcripts record only CLI calls actually made. Inline `--ops` JSON could not pass through this shell (quotes stripped, `E_USAGE` at position 2), so fully inline frame authoring was not used; frame op lists were authored in the recipe JSON instead.
- **Temporary style copies:** the root `px.style.json` was copied beside each recipe during CLI authoring (the CLI resolves `@project` from the recipe directory) and removed before commit; neither asset directory contains a style copy in the committed tree.

## Notes

- Strictness here is today's gate: zero error/warning findings; `info` findings (e.g. `BANDING`) remain and do not block. The parallel `20261209-lint-severity-tiers` track's strict-gate semantics are not in this branch and were not pre-empted.
- Ember-slime `.sha256` is the frame-0 digest, matching the anim-duo precedent and the guard's default-render comparison; strict rendering lints all frames.
- The guard deliberately does not pin v1 digests of existing goldens; that diff audit belongs to Phase 3.

## Primary verification

Independently re-run by the orchestrator on checkpoint `f5de0b9` (squashed from the three reported task commits `d1d5033`, `a4a0a82`, `73ca7c4`):

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| guard (deterministic) | `phase_guard.py --track 20261209-quality-gate-hygiene --phase 1 --reported-commits d1d5033,a4a0a82,73ca7c4` | 0 | `ok: true`; working tree clean; no state/secret violations; all 9 changed files within Touches; `can_squash: true` |
| unit | `pnpm vitest run test/art/personal.test.ts` | 0 | 1 file, 9/9 tests passed |
| full verify | `pnpm verify` | 0 | typecheck + lint (1 pre-existing warning in `test/recipe/version-1-2.test.ts`, non-blocking) + 124 files / 1120 tests passed + build |

Accepted deviations: (1) plan's 160×96 followed over spec FR-1's "exceeds every v2 asset" wording (v2 scene is 256×256; AC-1 requires only medium/large derivation); (2) frame-0 recipes authored as JSON mirroring existing fixtures, frames 1–2 via genuine CLI `frame add` calls, transcripts record only CLI calls actually made.
