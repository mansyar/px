# Phase 3 Verification — Docs, Diff-Scope Audit, Full-Suite Proof

- Track: 20261209-recipe-portability (Recipe Portability)
- Phase: 3 — Documentation + Audit + Full-Suite Proof
- Date: 2026-12-10
- Branch: chore/20261209-recipe-portability
- Base commit (phase): 4d660833fffc273ec742c3778fba13698147c2da
- Track base commit: 867ba37af14d5a4d4d90f673d1033f7211b138d7
- Head commit (code/docs, before this evidence commit): 54cc3f9e1e0e3000af0297e2c13e82de6d3948eb
- Result: verified

Task commits:

- P3.T1 + P3.T2 (docs and audit; verification has no code change) `54cc3f9e1e0e3000af0297e2c13e82de6d3948eb` — docs: document embedded style snapshot resolution

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| diff-scope audit vs track base (pre-edit) | `git diff --stat 867ba37af14d5a4d4d90f673d1033f7211b138d7 HEAD` | 0 | 17 files changed (Phases 1–2 only, at phase base `4d66083`); no `.px.json` corpus fixtures or `.sha256` goldens touched. |
| phase verification (brief command) | `pnpm verify` | 0 | `tsc --noEmit` clean; `biome check .` clean except 1 pre-existing warning (`test/recipe/version-1-2.test.ts:50` non-null assertion, untouched by this track); full suite 126 files / 1162 tests passed; build (`tsc -p tsconfig.build.json`) clean. Run synchronously to completion (not harness-background). |
| diff-scope audit vs track base (final, pre-evidence) | `git diff --stat 867ba37af14d5a4d4d90f673d1033f7211b138d7 HEAD` | 0 | 20 files changed, 1004 insertions, 23 deletions. Phase 3 contributes exactly 3 of them (`conductor/tech-stack.md`, `docs/art-profiles.md`, `docs/lint-thresholds.md`); the other 17 are the Phase 1–2 and track-init files listed under Changed files. |
| golden/fixture audit | `git diff --name-only 867ba37af14d5a4d4d90f673d1033f7211b138d7 HEAD` | 0 | No `.px.json` fixture and no `.sha256` golden appears in the track diff; no golden was re-baselined. |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| FR-6 / AC-6 | Resolution behavior documented (snapshot embed at init, precedence explicit > snapshot > adjacent, malformed snapshot fails loudly with no fallback, frozen at init, explicit-path recipes not embedded). | New section "Design style resolution: the embedded snapshot" in `docs/art-profiles.md` states embed-at-init (CLI `init` and MCP `px_init`), canonical re-serialization, the fixed three-step precedence (explicit path ignores any snapshot entirely), loud `PxError` naming `design.style_snapshot` with no fallback to an adjacent file, frozen-at-init semantics (nothing rewrites an existing embed; hand-removal resumes adjacent resolution), explicit-path non-embedding with unchanged `E_STYLE_MISSING`, and unchanged behavior for unembedded recipes. Cross-references added in the `strict` key section of `docs/art-profiles.md` and "Where effective strict comes from" in `docs/lint-thresholds.md` (snapshot `strict` is the frozen default for embedded recipes). Dated 2026-12-10 note added to `conductor/tech-stack.md` (Determinism Tooling), superseding for embedded recipes the 2026-11-17 "style must be copied with a moved recipe" sentence. | PASS |
| AC-4 / FR-4 / NFR-2 | Pre-existing unembedded fixtures render byte-identical; no corpus fixture or golden changed. | Track diff (above) contains no `.px.json` or `.sha256` file; the full suite including all golden suites passes under `pnpm verify` at the Phase 3 head (126 files / 1162 tests). Phase 2 already proved the moved-recipe byte-identity for embedded recipes (`test/integration/portability.test.ts`). | PASS |
| NFR-1 / NFR-3 | Determinism and CLI/MCP parity preserved. | Phase 3 changes no code: only `docs/*.md` and `conductor/tech-stack.md`. `pnpm verify` exit 0 with typecheck, lint, tests and build all green evidences no behavioral drift from the documentation pass. | PASS |
| P3.T2 | Diff-scope audit vs track base plus full-suite proof. | Audit recorded in Commands and Changed files below: 20 files vs track base `867ba37a`, of which this phase's 3 are confined to Touches (`docs/*.md`, `conductor/tech-stack.md`). No file outside Touches was modified by Phase 3. | PASS |

## Golden hash results

No golden files, fixtures, or corpus files were changed anywhere in this track. `git diff --name-only` against track base `867ba37af14d5a4d4d90f673d1033f7211b138d7` lists no `.px.json` and no `.sha256` path, so no golden was re-baselined at any phase. The golden suites pass unchanged as part of `pnpm verify` (126 files / 1162 tests) at the Phase 3 head, evidencing AC-4 for pre-existing unembedded fixtures.

## Changed files vs track base

`git diff --stat 867ba37af14d5a4d4d90f673d1033f7211b138d7 HEAD` (pre-evidence): 20 files changed, 1004 insertions, 23 deletions.

Phase 3 (this phase, commit `54cc3f9`):

- `conductor/tech-stack.md` — dated 2026-12-10 recipe-portability note
- `docs/art-profiles.md` — "Design style resolution: the embedded snapshot" section + `strict` cross-references
- `docs/lint-thresholds.md` — embedded-snapshot `strict` qualifiers

Earlier phases and track init (unchanged by Phase 3):

- `conductor/roadmap.md`, `conductor/tracks.md`, `conductor/tracks/20261209-recipe-portability/index.md`, `metadata.json`, `plan.md`, `spec.md`, `verification.md`, `verification/phase-1.md`, `verification/phase-2.md` — track state and prior evidence (primary-owned; listed for audit completeness)
- `src/cli/commands.ts`, `src/core/design.ts`, `src/core/recipe/serialize.ts`, `src/core/recipe/types.ts`, `src/mcp/tools.ts` — Phases 1–2 implementation
- `test/design/authoring.test.ts`, `test/design/style.test.ts`, `test/integration/portability.test.ts` — Phases 1–2 tests (Phase 2 deviation for `authoring.test.ts` recorded in `phase-2.md`)

## Evidence paths

- This report: `conductor/tracks/20261209-recipe-portability/verification/phase-3.md`
- Prior phase evidence: `conductor/tracks/20261209-recipe-portability/verification/phase-1.md`, `verification/phase-2.md`
- Docs: `docs/art-profiles.md`, `docs/lint-thresholds.md`, `conductor/tech-stack.md`
- Behavior tests (Phases 1–2): `test/design/style.test.ts`, `test/integration/portability.test.ts`

## Deviations

None for Phase 3. All Phase 3 edits stayed within Touches (`docs/*.md`, `conductor/tech-stack.md`); no production code, tests, fixtures, or goldens were touched. The one Phase 2 deviation (`test/design/authoring.test.ts` expectation update) is recorded in `phase-2.md` and was not reimplemented here.

## Notes

- `pnpm verify` was run synchronously to completion at head `54cc3f9` (typecheck → lint → test → build): exit 0, 126 files / 1162 tests passed. The single Biome warning (`test/recipe/version-1-2.test.ts:50` non-null assertion) predates this track and is outside Touches.
- The tech-stack note is placed with the other dated Determinism Tooling notes and explicitly supersedes, for embedded recipes, the 2026-11-17 sentence requiring a moved recipe's style file to be copied with it; unembedded recipes still need their adjacent `px.style.json`.
- Documentation wording was checked against the implementation (`resolveDesign` / `parseEmbeddedStyle` in `src/core/design.ts`, init capture in `src/cli/commands.ts`): the snapshot is re-serialized from the parsed style (snake_case keys, `default_light`/`strict` only when present), the adjacent file is never consulted when a snapshot is present under `@project`, and an explicit style path ignores the snapshot entirely.
