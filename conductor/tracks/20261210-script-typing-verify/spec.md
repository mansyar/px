# Script Typing and Verify Coverage — Specification

**Track:** `20261210-script-typing-verify` · **Type:** refactor · **Priority:** low

## Overview & Problem

The eight calibration/rubric/reporting scripts under `scripts/` (~97 KB of `.mjs`:
`calibrate.mjs`, `rubric.mjs`, `rubric-report.mjs`, `calls-report.mjs`,
`upscale.mjs`, and `calibrate/{ceiling,variants,views}.mjs`) are outside every
typecheck — `tsconfig.json` includes only `src/`, `test/`, and
`vitest.config.ts`, so `pnpm verify` typechecks none of the instrument that
produces the art-quality record. The November engineering-debt sweep covered
`scripts/**/*.mjs` with Biome and explicitly left "full `checkJs` typing of the
scripts" as accepted debt (dated note 2026-11-19 in `conductor/tech-stack.md`).
A break in the rubric/calibration tooling is therefore invisible to CI and to
`pnpm verify` until someone runs it by hand. This track closes that debt.

## Goals & Success Metrics

- Every script file typechecks under strict parity inside `pnpm verify`
  (typecheck only — execution stays human-run).
- Zero runtime behavior change: outputs byte-identical, `scores.json` untouched.
- The network constraint is preserved: no script *execution* enters `verify`.

## Scope

**In scope:**

- `tsconfig.scripts.json` with `checkJs`, strict parity with the main tsconfig,
  `noEmit`, eventually including all `scripts/**/*.mjs`.
- JSDoc annotations across all 8 `.mjs` files — no `.ts` conversion, no build
  step, `node scripts/…` invocations unchanged.
- `package.json`: `typecheck:scripts` script, chained into `verify`.
- A dated `conductor/tech-stack.md` note closing the accepted debt.

**Out of scope:**

- Converting scripts to TypeScript, adding a scripts build step, or new
  dependencies.
- Executing any script (least of all the networked scorer) from `pnpm verify` —
  per the 2026-11-13 tech-stack note, the networked scripts "must stay outside
  `pnpm verify`"; typecheck inclusion does not change that.
- Any `src/`, test, golden, recipe, or `scores.json` change.

## Functional Requirements

| ID | Requirement |
| --- | --- |
| FR-1 | `tsconfig.scripts.json` exists with `checkJs`, strict parity with `tsconfig.json` (`strict`, `noImplicitOverride`, `noFallthroughCasesInSwitch`, `noUnusedLocals`, `noUnusedParameters`, Node types), and `noEmit`. |
| FR-2 | All 8 files under `scripts/` (`calibrate.mjs`, `rubric.mjs`, `rubric-report.mjs`, `calls-report.mjs`, `upscale.mjs`, `calibrate/ceiling.mjs`, `calibrate/variants.mjs`, `calibrate/views.mjs`) pass the script typecheck via JSDoc annotations. |
| FR-3 | `package.json` gains a `typecheck:scripts` script (`tsc -p tsconfig.scripts.json`) chained into `verify`; the main `typecheck` and `build` scripts are unchanged. |
| FR-4 | Zero behavior change: edits are JSDoc/comments only — `node scripts/rubric-report.mjs` and `node scripts/calls-report.mjs` outputs and `upscale.mjs` PNG bytes are identical before/after; `test/art/scores.json` hash is unchanged. |
| FR-5 | Suppression policy: real JSDoc types preferred; `@ts-expect-error` only with a one-line justification and counted in the verification record; no `@ts-nocheck` anywhere. |
| FR-6 | Network constraint preserved: no script execution is added to `verify`; credentialed/network paths are behaviorally untouched; `test/brief/no-network.test.ts` remains green. |
| FR-7 | A dated `conductor/tech-stack.md` note records that the checkJs debt is closed, with the strict-parity bar and suppression count. |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | Diff confined to `scripts/**`, `tsconfig.scripts.json`, `package.json`, the dated tech-stack note, and (at archive) conductor state. No `src/`, test, golden, recipe, score, or lockfile changes. |
| NFR-2 | No new dependencies; Node 24 builtins and `@types/node` only. |
| NFR-3 | `pnpm verify` remains network-free and fast (script typecheck adds seconds, not minutes). |

## Acceptance Criteria

| ID | Criterion | Maps to |
| --- | --- | --- |
| AC-1 | `pnpm typecheck:scripts` exits 0 over all 8 script files at strict parity. | FR-1, FR-2 |
| AC-2 | `pnpm verify` exits 0 with `typecheck:scripts` chained in. | FR-3 |
| AC-3 | Offline smoke outputs byte-identical to pre-change baselines (rubric-report, calls-report, upscale fixture); `scores.json` sha256 unchanged. | FR-4 |
| AC-4 | Suppression audit: zero `@ts-nocheck`; every `@ts-expect-error` justified in one line and counted in the record. | FR-5 |
| AC-5 | `test/brief/no-network.test.ts` green; no script execution added to `verify`. | FR-6 |
| AC-6 | Dated tech-stack note landed; diff audit against the base SHA shows only allowed files. | FR-7, NFR-1 |

## Edge Cases & Failure Modes

- Dynamic JSON (`scores.json`, transcripts), `process.env`, `spawnSync` results,
  and credential-file parsing need narrow JSDoc types or justified narrow casts —
  recorded individually, never blanket `any`.
- `calibrate.mjs` snapshot/restore of `scores.json` and its subprocess spawning
  of `rubric.mjs`/`upscale.mjs` are logic-untouched; only annotations change.
- Credentialed runs (`rubric.mjs`, `calibrate.mjs` scoring paths) are never
  executed for verification — offline-safe invocations only.
- If full strict parity proves infeasible for a specific construct, the track
  records it as a justified suppression (FR-5) rather than relaxing the tsconfig.

## Dependencies

- **Tracks:** none. Roadmap item RM-8 (promoted by the user 2026-12-10).
- **External:** none. All 8 scripts import only Node builtins; cross-script
  calls are subprocess spawns.

## Open Questions & Assumptions

- Full strict parity is achievable with JSDoc alone (settled at interview);
  any exception surfaces as a counted FR-5 suppression.
- `tsconfig.scripts.json` initially includes only the files typed so far and
  expands per phase, reaching all 8 files and `verify` chaining in Phase 3 —
  so every phase checkpoint keeps `pnpm verify` green.
- The main `typecheck` script remains src/tests only; script coverage is the
  separate `typecheck:scripts` step chained into `verify`.

## References

- `conductor/tech-stack.md` dated notes 2026-11-13 (scripts outside verify),
  2026-11-19 (checkJs left as accepted debt), 2026-12-09 (`calls-report.mjs`).
- `tsconfig.json`, `package.json` scripts, `test/brief/no-network.test.ts`.
- Roadmap RM-8 in `conductor/roadmap.md`.
