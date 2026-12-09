# Integrated Verification — 20261210-godot-export-hardening

**Date:** 2026-12-10 · **Branch:** `chore/20261210-godot-export-hardening` · **Base:** `6ef5d1b066ae3a79ef95d11beea805bf5653d92e`

## Reuse justification

Per-phase verification already ran the full `pnpm verify` gate (typecheck → lint → test → build)
after each phase's changes. The non-Conductor diff since the final phase checkpoint
(`bf1a69c`, phase-3) is empty — only `plan.md`/`metadata.json` changed after it — so the
Phase 3 gate result is reused without re-running:

- `pnpm verify` exit 0 at Phase 3 close (131 test files / 1234 tests passing in the Phase 1 run;
  same suite green at Phase 2 and Phase 3 runs). Output captured in the gitignored evidence dir
  (`pnpm-verify-phase{1,2,3}.txt`).

## Track-level results

| Layer | Result |
|---|---|
| Static (typecheck + lint via `pnpm verify`) | PASS |
| Unit + integration + smoke + determinism (Vitest via `pnpm verify`) | PASS |
| Godot headless cells, 4.7.2 | PASS — 20/20 assertions, `GODOT_VALIDATION=PASS`, exit 0 |
| Godot headless cells, 4.5.2 (downloaded official binary) | PASS — 20/20 assertions, exit 0 |
| Hash invariance (PNG/meta pre/post import, both versions; scores pre/post track) | PASS — all byte-identical |
| GUI import | pending-user (checklist in `godot-hardening.md`, never PASS) |

## Diff audit vs base

`git diff --stat 6ef5d1b…` confined to Conductor state plus the dated tech-stack note:
`conductor/roadmap.md` (track-setup RM link), `conductor/tracks.md`, `conductor/tech-stack.md`
(+2 lines, dated note), and this track's files. No `src/`, golden, recipe, or scores change;
no `.import` or export artifacts in the tree; all scratch work remains in the gitignored
`.conductor/evidence/godot-hardening/`.

**Verdict:** PASS (with the GUI checklist explicitly pending-user and product finding F1 recorded
for follow-up, per the validation-only scope).
