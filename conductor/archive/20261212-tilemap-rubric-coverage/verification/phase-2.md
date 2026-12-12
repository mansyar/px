# Phase 2 Verification — Dry-run proofs, audits, tech-stack note

Verdict: **verified**
Date: 2026-12-12
Checkpoint: recorded in plan.md (tech-stack.md commit)

## P2.T1 — Dry-run proof (offline, `PX_RUBRIC_API_KEY` unset)

Independently re-run by the orchestrator:

- `node scripts/rubric.mjs --asset meadow --pass A --dry-run` → exit 0,
  `meadow pass A: (dry run: nothing written to …/test/art/scores.json)`
- `node scripts/rubric.mjs --asset shore --pass B --dry-run` → exit 0,
  `shore pass B: (dry run: nothing written to …/test/art/scores.json)`
- `node scripts/rubric.mjs --asset nope --pass A --dry-run` → exit 1,
  `unknown asset "nope"; expected one of potion, sword, humanoid, chest, character, prop, scene, meadow, shore` + usage (unknown-asset behavior unchanged; nine names listed)

Phase 2 subagent reported identical results. No live/credentialed scoring was run at any point in this track.

## P2.T2 — Audits (independently re-run)

- `git diff <base 3e45795> -- src/` → empty (zero `src/` changes).
- `git diff <base> -- test/art/scores.json test/art/{potion,sword,humanoid,chest,character,prop,scene}` → empty (byte-identical). Also empty for `rubric.test.ts`, `assets-v2.test.ts`, `scoring-artifacts.test.ts`, `personal.test.ts`.
- Full diff vs base after the note: 17 files — `conductor/tech-stack.md` (+2), new `test/art/meadow/**` (4) and `test/art/shore/**` (4), modified `test/art/assets.test.ts`, `scripts/rubric.mjs`, plus expected `conductor/**` track state (scaffold, in-progress, phase records, evidence). Nothing else.

## P2.T3 — Dated note

One paragraph added at `conductor/tech-stack.md` line 155 (`## Determinism Tooling`, after the 2026-12-11 note):

> **Dated note (2026-12-12, tilemap rubric coverage).** Track `20261212-tilemap-rubric-coverage` brings both shipped v1.5 tilemap modes under the rubric gate as scored-asset candidates: `meadow` (explicit `tiles` tilemap with drawn layers composited above the bottom tilemap layer) and `shore` (auto-terrain neighbor-mask tilemap with grass and sand terrains exercising corner, edge and interior masks), each with a committed per-asset `.sha256` golden that `test/art/assets.test.ts` re-render-checks. The rubric gate asset list is extended from seven to nine in `scripts/rubric.mjs` (`ASSETS`) and `assets.test.ts` discovery, and `scripts/rubric.mjs --dry-run` now works fully offline; `test/art/scores.json` and the seven scored assets remain byte-identical — no scores were fabricated, and a live scoring pass for the new assets is still pending a future credentialed run.

Diff confirmed by orchestrator: exactly this one paragraph (+ blank line), no other tech-stack.md changes.

## P2 verification command

`pnpm verify` (phase subagent, key unset): exit 0 first run — typecheck ✓, typecheck:scripts ✓, lint ✓ (1 pre-existing warning in untouched `test/recipe/version-1-2.test.ts`), 144 test files / 1329 tests passed, build ✓. Orchestrator independently ran full verify green during Phase 1 acceptance and re-ran the phase-2 read-only proofs/audits above; integrated verification runs again before review.

## Acceptance criteria covered

AC-2 (byte-identical), AC-3 (dry-run exits 0 offline), AC-5 (zero `src/`), AC-6 (unknown-asset exit 1 unchanged). AC-1/AC-4 closed in Phase 1.
