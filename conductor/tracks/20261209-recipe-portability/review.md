# Review — Recipe Portability (20261209-recipe-portability)

- Reviewed diff: `867ba37af14d5a4d4d90f673d1033f7211b138d7..f7bd779662ca087b0caf995ef9908406b1ef30b8`
- Date: 2026-12-10
- Reviewer: `conductor-reviewer` subagent (inherited target), strict mode (`review.strict: true` — warnings block)
- Verification run by reviewer: `pnpm verify` — exit 0 (126 files / 1162 tests; 1 pre-existing Biome warning in untouched `test/recipe/version-1-2.test.ts:50`)
- Diff-scope check: no `.px.json` / `.sha256` corpus files changed vs base (AC-4/NFR-2 supported)

## Verdict: BLOCK

Core embedding/precedence/freeze behavior is implemented and verified, but FR-3's required recipe naming is unmet and the FR-6 precedence docs overstate the explicit-path behavior. Under strict review, unresolved High/Medium findings block.

## Requirements coverage (reviewer assessment)

| ID | Status | Note |
| --- | --- | --- |
| FR-1 | covered | Init embed tests (CLI + MCP path) |
| FR-2 | covered | Explicit > snapshot > adjacent, incl. conflicting-adjacent integration proof |
| FR-3 | partial | Loud failure + no fallback proven; "naming the recipe" unmet (F1) |
| FR-4 | covered | Full suite green; no corpus/golden changes in diff |
| FR-5 | covered | Conflicting adjacent ignored after move; init-path freeze test gap (F3) |
| FR-6 | partial | Docs present; precedence wording inaccurate (F2) |
| NFR-1 | covered | Lone-move byte-identity test |
| NFR-2 | covered | `pnpm verify` green |
| NFR-3 | covered | `pnpm verify` exit 0 |
| AC-1 | covered | |
| AC-2 | covered | |
| AC-3 | partial | F1 |
| AC-4 | covered | |
| AC-5 | covered | |
| AC-6 | partial | F2 |

## Findings

### F1 (High, FR-3) — Malformed embedded-snapshot errors do not name the specific recipe

- File: `src/core/design.ts` (`EMBEDDED_STYLE_PATH`, `parseEmbeddedStyle`)
- What: Errors name only the generic sentinel `recipe design.style_snapshot (embedded)`; the specific recipe is never named, contrary to FR-3 / plan P1.T2.2 requiring a `PxError` naming the recipe and `style_snapshot`. Tests assert only that messages contain `style_snapshot`.
- Why: With multiple recipes in a corpus the error does not identify which recipe carries the malformed embed, weakening the loud-failure diagnosability FR-3 mandates.
- Fix direction: Thread the recipe identity into resolution (recipe label from `parseRecipe`'s meta name and from the init file at `runInit`/`designFromFlag`) and include it in embedded-snapshot error messages, keeping `design.style_snapshot` in the message. Add a malformed-snapshot test asserting the message contains the recipe label as well as `style_snapshot`.

### F2 (Medium, FR-6) — Docs overstate explicit-path snapshot handling

- File: `docs/art-profiles.md` (precedence rule 1 and loud-failure bullet)
- What: Docs say an explicit style path makes any embedded snapshot "ignored entirely — not even parsed", but `resolveDesign` always returns `normalizeDesign(merged)`, whose snapshot shape-check rejects a non-object `style_snapshot` for any style reference. Closed-key style parsing is skipped; the record shape check is not.
- Fix direction (chosen): Qualify the docs (and the dated `conductor/tech-stack.md` note) — under an explicit path, style validation of the snapshot is skipped, but a present `style_snapshot` must still be an object. Pin with a test: explicit style path + non-object `style_snapshot` → `E_BAD_PARAM` naming `style_snapshot`.

### F3 (Medium, FR-5) — Already-embedded snapshot at init is untested

- File: `src/cli/commands.ts` (capture guard in `designFromFlag`)
- What: No test passes a `--design` input already carrying `style_snapshot` at init, so the "left as authored / never overwritten" freeze semantics are unverified for the init path.
- Fix direction: Add an integration test: init with a `--design` carrying a `style_snapshot` that differs from the adjacent `px.style.json`; assert the written recipe preserves the authored snapshot and renders from it.

## Deviation judgments (reviewer)

- `test/design/authoring.test.ts` updated in Phase 2 (outside Touches): **acceptable** — smallest necessary expectation update for the new embed behavior; no scope creep.
- `src/core/recipe/normalize.ts` untouched in Phase 1: **acceptable** — behavior landed via `types.ts`/`design.ts`/`serialize.ts`; `normalizeRecipe` delegates to the injected resolver.

## Cleared (no finding)

- `canonicalDesign` skipping `undefined` is byte-neutral (only the new optional field can be undefined; JSON dropped it anyway).
- `projectStyleSnapshot` re-serializes all six closed style keys faithfully (optionals only when present).
- MCP `px_init` delegates to the CLI `init` path, so CLI/MCP parity holds.
- No `.px.json`/`.sha256` changes in the diff; golden suite green.

## Resolution plan

Fix F1–F3 with a bounded fix subagent (files: `src/core/design.ts`, `src/core/recipe/parse.ts`, `src/cli/commands.ts`, `test/design/style.test.ts`, `test/integration/portability.test.ts`, `docs/art-profiles.md`, `conductor/tech-stack.md` wording), re-run `pnpm verify`, then dispatch a fresh strict re-review. This review.md will be updated with the re-review verdict; findings are not accepted-with-reason.
