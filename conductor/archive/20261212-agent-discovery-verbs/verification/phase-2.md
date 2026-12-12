# Phase 2 Verification — CLI Mirror + Proofs

- Track: `20261212-agent-discovery-verbs` — Agent Discovery Verbs
- Phase: 2 — CLI Mirror + Proofs
- Date: 2026-12-12
- Branch: `feat/20261212-agent-discovery-verbs`
- Base commit: `1fa0420d6ed40a9d8cf0b9a79b7f251734e79bd3` (Phase 1 state)
- Head commit: `b7b4f33797fb5071ee668118de2da2571351a8ed` (docs sync; this evidence file is committed on top)
- Result: **PASS** — all Phase 2 tasks complete, `pnpm verify` green.

## Commits

| SHA | Subject |
| --- | --- |
| `a72365c` | test(catalog): prove CLI and MCP catalog parity |
| `dfc417d` | test(catalog): lock catalog determinism and read-only audits |
| `c641a4b` | test(catalog): add discover-only task scenario |
| `b7b4f33` | docs(catalog): record agent discovery verbs in tech stack |

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| Parity (P2.T1) | `pnpm exec vitest run test/mcp/catalog-parity.test.ts` | 0 | 5 tests passed (initial run; file later grew to 8 tests with P2.T2) |
| Catalog suites | `pnpm exec vitest run test/mcp/catalog-parity.test.ts test/mcp/catalog.test.ts test/unit/catalog.test.ts` | 0 | 3 files / 32 tests passed |
| Scenario (P2.T3) | `pnpm exec vitest run test/integration/catalog-scenario.test.ts` | 0 | 1 test passed |
| Full verify (run 1, pre-note) | `pnpm verify` | 0 | typecheck + typecheck:scripts + biome (263 files, 1 pre-existing warning) + vitest 148 files / 1362 tests + build |
| Full verify (run 2, final) | `pnpm verify` | 0 | identical: 148 files / 1362 tests passed, build clean |

The single biome warning is pre-existing and untouched by this phase:
`test/recipe/version-1-2.test.ts:50 lint/style/noNonNullAssertion`.

## Acceptance criteria

| ID | Criterion | Evidence | Verdict |
| --- | --- | --- | --- |
| AC-2 | CLI `catalog` payloads equal MCP `px_catalog` payloads | `test/mcp/catalog-parity.test.ts`: two-workspace parsed-envelope + raw-stdout equality for all three kinds with exact expected entries, `--filter` present/absent/empty/no-match, unknown-kind `E_BAD_PARAM`, missing-kind `E_USAGE`, missing-file `E_FILE_NOT_FOUND`, broken-recipe `E_PARSE`; help asserts the verb line, `--kind`/`--filter`/`--strict` flags, and `catalog` in `commands`; `--strict` asserts `argvFor` byte-equality with siblings `px_validate`/`px_inspect`/`px_histogram` plus identical strict-call envelopes | PASS |
| AC-5 | `pnpm verify` green; repeated catalog calls byte-identical | `pnpm verify` exit 0 twice (148 files / 1362 tests); determinism tests compare raw stdout across 3 repeated CLI calls per kind | PASS |
| AC-6 | Discover-only task proof | `test/integration/catalog-scenario.test.ts`: agent steps are MCP `callTool` only (recipe write is harness setup), exact catalog entries asserted at each step, then `px_draw` → `px_validate` (pixel_count 48) → `px_render` (sha256 + decoded pixels) using only discovered names | PASS |
| FR-6 | Additive only; goldens/scores byte-unchanged | `git diff <base>..HEAD -- test/art/scores.json test/goldens` empty (below); Phase 2 diff surface is 2 new test files + 1 tech-stack note; full suite (incl. pre-existing payload/parity tests) green | PASS |
| NFR-1 | Determinism | Scrambled-declaration fixture (parts, palette families, ramp roles reordered) yields byte-identical stdout to the forward fixture for all kinds, repeated twice each | PASS |
| NFR-2 | Offline, no new dependencies | Diff touches no `package.json`/`pnpm-lock.yaml`; tests use local tmp workspaces only | PASS |
| NFR-3 | Read-only verb stays read-only | Test locks recipe bytes and directory tree (only the fixture file) across all kinds, a filtered call, and error calls | PASS |

## Additive audit

```
$ git diff 1fa0420d6ed40a9d8cf0b9a79b7f251734e79bd3..HEAD -- test/art/scores.json test/goldens
(empty — no output)

$ git diff --name-only 1fa0420d6ed40a9d8cf0b9a79b7f251734e79bd3..HEAD
conductor/tech-stack.md
test/integration/catalog-scenario.test.ts
test/mcp/catalog-parity.test.ts

$ git diff --stat 1fa0420d6ed40a9d8cf0b9a79b7f251734e79bd3..HEAD
 conductor/tech-stack.md                   |   2 +
 test/integration/catalog-scenario.test.ts | 229 ++++++++++++++++++
 test/mcp/catalog-parity.test.ts           | 369 ++++++++++++++++++++++++++++++
 3 files changed, 600 insertions(+)
```

## Determinism audit

Covered by `catalog CLI determinism and read-only audits (P2.T2, NFR-1, NFR-3)` in
`test/mcp/catalog-parity.test.ts`:

- Byte-identical raw stdout across 3 repeated CLI calls for `parts`, `materials`, `tilesets`.
- Byte-identical output after rewriting the fixture with scrambled parts/palette/ramp-role
  declaration order (entries remain name-sorted, roles canonical).
- Recipe bytes identical and directory still contains only the fixture after success,
  filtered, and error invocations.

## Scenario walkthrough

`test/integration/catalog-scenario.test.ts` (AVI precedent: harness writes the fixture;
every agent step is an MCP `callTool`; no step reads the recipe source):

1. `px_catalog materials` — exact entries: `leaf` flat, `steel` ramp (slots
   `steel.outline/shadow/base/highlight`, all four roles), `wood` ramp
   (`wood.t0..t3`, roles shadow/base/highlight).
2. `px_catalog parts` — exact entries: `bark` (wood/matte/z0), `blade` (steel/metal/z2/facing right).
3. `px_catalog tilesets` — exact entries: `bark` index 1, `blade` index 0 (tilemap 0, 4×4 tiles, 4×4 grid).
4. Selection from payloads only: tileset index 0 → `blade`; its part entry → material `steel`;
   steel's slots → `steel.highlight`.
5. `px_draw` authors a 4×4 rect in `steel.highlight`, edge-adjacent to the painted strip.
6. `px_validate` — canvas 16×16, `pixel_count` 48 (2×16 prototypes + 16 authored).
7. `px_render` — envelope sha256 matches file bytes; decoded pixels at (8,2)/(11,5) are
   `#c8d4e0` (the discovered slot) and (0,0) is `#7d8a9a`.
8. `px_catalog parts` again — entries unchanged by the edit.

Fixture constraints found while authoring (recorded, not worked around silently): the
tilemap grid must exactly cover the canvas (4×4 grid on 16×16); every tileset member needs
a 4×4 part-tagged prototype in the base layers for draw-time validation; the authored rect
is therefore untagged (tagged pixels would widen the member's prototype bounds), and the
fixture declares only the two prototype-owning parts (a declared part owning no pixels is
`E_EMPTY_PART` at draw).

## Evidence paths

- `test/mcp/catalog-parity.test.ts` — P2.T1 parity + P2.T2 determinism/read-only audits (8 tests)
- `test/integration/catalog-scenario.test.ts` — P2.T3 discover-only scenario (1 test)
- `conductor/tech-stack.md` — dated note (2026-12-12, agent discovery verbs): `catalog`/`px_catalog`, 16 → 17 tools, `src/core/inspect/catalog.ts`, pinned semantics, 148 files / 1362 tests, no dependency/schema/golden change
- `conductor/tracks/20261212-agent-discovery-verbs/verification/phase-1.md` — pinned Phase 1 semantics (contract)

## Primary verification

- Guard: `phase_guard.py --phase 2 --phase-base 1fa0420...` → squash allowed,
  tree clean, no outside-Touches files. The guard's generic state-file list
  flags `conductor/tech-stack.md`; accepted because the plan's Phase 2
  Touches explicitly include it (docs-sync task P2.T3).
- Independent `pnpm verify` → exit 0 (148 files / 1362 tests passed, build
  clean, 1 pre-existing biome warning untouched).
- Independent additive audit: `git diff f1233d3..HEAD -- test/art/scores.json
  test/goldens` empty (byte-unchanged across the whole track).
- Accepted by primary; squashed to single phase commit `fcd84ec`.

## Deviations

- No `src/cli/**` change was needed: the Phase 1 CLI verb was already at parity; P2.T1 is
  proof-only. No parity gap was found (help text, `--strict` forwarding, and error envelopes
  all match the pinned contract).
- Docs sync grep: `README.md` does not exist in this repo; `docs/**` contains no
  `px_catalog` mention and no tool-count/list enumeration (grep for `px_catalog|seventeen|16 tools|17 tools` in `docs/` — no matches); `opencode.json` registers the MCP server only
  (no tool list or count). Nothing outside the Phase 2 touches was stale, so no product-doc
  edits were made here; the in-scope sync is the `conductor/tech-stack.md` dated note.
- Scenario fixture shaping (see walkthrough) was required by pre-existing draw/tilemap
  validation, not by catalog semantics; catalog behavior itself is unchanged.

## Notes

- Phase 1 semantics were not redesigned or modified; Phase 2 added tests and documentation only.
- `pnpm verify` was run twice end-to-end with identical results (148 files / 1362 tests);
  the second run is the final-state run after the tech-stack note.
- Working tree clean at evidence time; no goldens, scores, schema, dependency, or CI changes.
