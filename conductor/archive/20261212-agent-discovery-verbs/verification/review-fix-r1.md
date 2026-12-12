# Review Fix R1 — Agent Discovery Verbs

- Track: 20261212-agent-discovery-verbs
- Date: 2026-12-12
- Round: 1 of max 2
- Result: verified

## Fixes applied (primary, per review.md)

- F1: duplicate-name tileset tie-break unit test (mutated parsed recipe,
  direct core call) — `test/unit/catalog.test.ts`.
- F2: MCP empty-kind test pins CLI-layer `E_USAGE` vs core `E_BAD_PARAM`
  split — `test/mcp/catalog.test.ts`.
- F3: `partEntry` copies vector facing arrays; unit test locks recipe
  immutability — `src/core/inspect/catalog.ts`, `test/unit/catalog.test.ts`.
- F4: `catalogEntries` name-sorts uniformly for all kinds before return
  (tileset `(tilemap,index)` tail preserved) — `src/core/inspect/catalog.ts`.

## Verification

| Command | Exit | Summary |
|---|---|---|
| `pnpm exec vitest run test/unit/catalog.test.ts test/mcp/catalog.test.ts` | 0 | 27 passed (after F1/F2/F3 tests; pre-type-narrow) |
| `pnpm verify` (1st) | 1 | TS2339 in new facing test (`CatalogEntry` union narrowing) |
| `pnpm verify` (final) | 0 | typecheck + typecheck:scripts + lint (1 pre-existing warning) + 148 files / 1365 tests + build |

Test count 1362 → 1365 (+3). No goldens/scores touched.
