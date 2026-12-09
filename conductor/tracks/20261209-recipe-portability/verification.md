# Verification — Recipe Portability (20261209-recipe-portability)

## Phase 1: Embed + Resolution Core — verified 2026-12-10

- Commits: `1907d661`, `30a9074`, `84e30c4`, `e0f6db1`, evidence `bda5f8c`
- Evidence: `verification/phase-1.md`
- Primary independent check: `pnpm vitest run test/design/style.test.ts` — exit 0, 24/24 passed (re-run by primary, 2026-12-10).
- Subagent also ran full `pnpm verify` — exit 0 (1156 tests; 1 pre-existing lint warning in untouched `test/recipe/version-1-2.test.ts:50`).
- Acceptance: AC-2 (explicit > snapshot > adjacent precedence), AC-3 (malformed snapshot errors naming `style_snapshot`, no fallback), FR-4/NFR-2 core (unembedded unchanged), FR-5 resolution half (embedded strict gates without adjacent file).
- Deviations: none. `src/core/recipe/normalize.ts` required no edit (delegates to `normalizeDesign`/`resolveDesign`).
