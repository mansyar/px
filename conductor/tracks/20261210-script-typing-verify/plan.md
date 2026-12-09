# Script Typing and Verify Coverage — Implementation Plan

**Track:** `20261210-script-typing-verify` · **Base:** `main` @ `abdd14c754616d9fa4c2b0f8dc7bde328101d80c`

## Phase 1: Framework + leaf scripts

- **Goal:** `tsconfig.scripts.json` and `typecheck:scripts` exist, and the 3 standalone leaf scripts typecheck at strict parity with byte-identical smoke output.
- **Depends on:** none
- **Covers:** FR-1, FR-2 (part), FR-4
- **Touches:** `tsconfig.scripts.json`, `package.json`, `scripts/rubric-report.mjs`, `scripts/calls-report.mjs`, `scripts/upscale.mjs`
- **Verification:** `pnpm typecheck:scripts` exits 0; leaf smoke outputs hash-identical to the P1.T1 baselines
- **Status:** verified

- [x] **P1.T1: Pre-change smoke baselines** — covers: FR-4
  - [x] **P1.T1.1:** Before editing anything, capture baseline outputs/hashes: `node scripts/rubric-report.mjs`, `node scripts/calls-report.mjs`, and `upscale.mjs` applied to an existing fixture PNG; save hashes under `.conductor/evidence/script-typing/`; record the `test/art/scores.json` sha256
- [x] **P1.T2: Scripts tsconfig + check script** — covers: FR-1
  - [x] **P1.T2.1:** Create `tsconfig.scripts.json` (`checkJs`, strict parity with `tsconfig.json`, `noEmit`, Node types) including initially `scripts/rubric-report.mjs`, `scripts/calls-report.mjs`, `scripts/upscale.mjs`
  - [x] **P1.T2.2:** Add `"typecheck:scripts": "tsc -p tsconfig.scripts.json"` to `package.json` (not yet chained into `verify`)
- [x] **P1.T3: Type the leaf scripts** — covers: FR-2
  - [x] **P1.T3.1:** JSDoc-type `scripts/rubric-report.mjs`, `scripts/calls-report.mjs`, and `scripts/upscale.mjs` until `pnpm typecheck:scripts` is green; re-run the P1.T1 smoke commands and confirm byte-identical output

## Phase 2: Scorer + calibrate core

- **Goal:** `rubric.mjs` and `calibrate.mjs` typecheck at strict parity with no behavior change and no credentialed/network execution.
- **Depends on:** Phase 1
- **Covers:** FR-2 (part), FR-5, FR-6
- **Touches:** `scripts/rubric.mjs`, `scripts/calibrate.mjs`, `tsconfig.scripts.json`
- **Verification:** `pnpm typecheck:scripts` exits 0 (include expanded); offline-safe invocations only (`--help`/usage/dry paths) behave identically
- **Status:** verified

- [x] **P2.T1: Type `rubric.mjs`** — covers: FR-2, FR-5, FR-6
  - [x] **P2.T1.1:** JSDoc-type `scripts/rubric.mjs` (env/credential JSON, fetch payloads, `scores.json` shapes) — annotations only; network/credential behavior untouched; any `@ts-expect-error` justified in one line
- [x] **P2.T2: Type `calibrate.mjs` + expand include** — covers: FR-2, FR-6
  - [x] **P2.T2.1:** JSDoc-type `scripts/calibrate.mjs` (`spawnSync` subprocess results, snapshot/restore logic untouched); expand `tsconfig.scripts.json` include to cover both files
  - [x] **P2.T2.2:** Confirm offline-safe paths (`--help`/usage errors) match pre-change behavior; run no credentialed scoring

## Phase 3: Calibrate subtools + verify closeout

- **Goal:** All 8 scripts typecheck, `typecheck:scripts` is chained into `pnpm verify`, suppressions are audited, and the dated note closes the debt.
- **Depends on:** Phase 2
- **Covers:** FR-2 (rest), FR-3, FR-4, FR-5, FR-7, NFR-1, NFR-2, NFR-3, AC-1–AC-6
- **Touches:** `scripts/calibrate/ceiling.mjs`, `scripts/calibrate/variants.mjs`, `scripts/calibrate/views.mjs`, `tsconfig.scripts.json`, `package.json`, `conductor/tech-stack.md`
- **Verification:** `pnpm verify`
- **Status:** verified

- [x] **P3.T1: Type the calibrate subtools** — covers: FR-2
  - [x] **P3.T1.1:** JSDoc-type `scripts/calibrate/ceiling.mjs`, `variants.mjs`, and `views.mjs`; expand `tsconfig.scripts.json` include to all `scripts/**/*.mjs` (8/8 files)
- [x] **P3.T2: Chain into verify + audits** — covers: FR-3, FR-5, FR-6
  - [x] **P3.T2.1:** Chain `pnpm typecheck:scripts` into the `verify` script in `package.json`; suppression audit (`grep -rn "@ts-nocheck" scripts/` = 0; every `@ts-expect-error` one-line justified and counted in the verification record)
  - [x] **P3.T2.2:** Re-run all offline smoke commands (byte-identical to P1.T1 baselines); confirm `test/art/scores.json` sha256 unchanged and `test/brief/no-network.test.ts` green
- [x] **P3.T3: Dated note + diff audit + full gate** — covers: FR-7, NFR-1, NFR-3
  - [x] **P3.T3.1:** Add the dated (2026-12-10) tech-stack note closing the checkJs debt (strict-parity bar, suppression count); `git diff --stat abdd14c754616d9fa4c2b0f8dc7bde328101d80c` confined to allowed files
  - [x] **P3.T3.2:** Run `pnpm verify` green (now including script typecheck, still network-free)
