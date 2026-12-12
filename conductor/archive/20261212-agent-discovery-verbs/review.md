# Review — Agent Discovery Verbs

## Round 1 (2026-12-12)

- Reviewer: `conductor-reviewer` subagent (inherit), strict mode
- Verdict: **PASS WITH FINDINGS** — no blocking/major findings; 1 medium
  (test-gap) + 3 low findings, all small-fix resolvable.
- Reviewer re-ran the four catalog suites: 33/33 pass.

### Recorded deviations judged acceptable

- Minimal CLI wiring in Phase 1 outside plan Touches: MCP `callTool` runs
  the CLI in-process, so no MCP-only path exists; wiring is minimal.
- Tilesets pinned per-member with `tilemap: 0`: `Recipe.tilemap` is a single
  optional tilemap; per-member entries are the only name-bearing shape
  satisfying AC-1.

### Findings and resolution (Phase R1, primary-applied)

| ID | Severity | Resolution |
|---|---|---|
| F1 | Medium | Unit test: duplicate tileset names via mutated parsed recipe assert (name, index) tie order — `test/unit/catalog.test.ts` |
| F2 | Low | MCP test pins `--kind ''` → `E_USAGE` (CLI layer) vs core `E_BAD_PARAM` split — `test/mcp/catalog.test.ts` |
| F3 | Low | `partEntry` copies array facing (`[...part.facing]`) + unit test locks recipe immutability |
| F4 | Low | `catalogEntries` sorts entries by name uniformly for all kinds before return (tileset tail preserved) |

All four findings resolved in R1; no findings deferred, none recorded as
GitHub-issue debt (all closed by fixes/tests). Round 1 of max 2 used; no
round 2 needed.

### Final verdict

**PASS** after R1 fixes. Verification: see verification/review-fix-r1.md.
