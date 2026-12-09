# Phase 2 Verification — CLI + MCP Plumbing (GIF/APNG Animated Export)

- Track: `20261209-animated-export-encoders`
- Phase: 2 (`--gif`/`--apng` CLI flags and MCP `px_render` `gif`/`apng` params writing sibling `<stem>.gif`/`<stem>.apng`)
- Date: 2026-12-10
- Branch: `feat/20261209-animated-export-encoders`
- Base: `2e8355a91e543582d6abbdfd715f53a73d54fb37`
- Head: `bc3d2a9eb89dfef8b0f634eee7a6a1d22e211801` (task commits: `523b0f238dc46f943c6abcf950ba6b279f619d34` CLI flags + writers, `4c0e9e0548e88ea7136084c768a9b3b232dce9fe` MCP parity, `aa1b3d13f390d1b8aca49ec56e6d65d63ad2dce3` help/usage, `e2af8762aeddc1a3014a38e2194650e7e256ef08` import-sort fix for the CLI writers commit, `bc3d2a9eb89dfef8b0f634eee7a6a1d22e211801` integration tests; this evidence file is committed after that head)
- Result: pass

## Primary verification

| Command | Exit code | Result |
| --- | --- | --- |
| `pnpm vitest run test/integration/animated-export.test.ts test/mcp/reachability.test.ts` | 0 | 2 test files passed, 27 tests passed (run twice: before and after the import-sort fix, both green) |
| Primary (orchestrator) independent rerun of the same command | 0 | 27 passed; spot-checked `writeGif`/`writeApng`/`gifPath`/`apngPath` in `src/cli/commands.ts`; task commits squashed into `4a85c80`. Primary also ran `biome check --write` on the Phase 1 files (`src/render/gif.ts`, `test/render/{gif,apng}.test.ts`) whose formatting failed lint, committed separately as `2e72609`; unit goldens re-verified green (28 passed) and `pnpm lint` now exits 0 with only the pre-existing `version-1-2.test.ts` warning |
| `pnpm typecheck` (supplementary) | 0 | `tsc --noEmit` clean |

## Acceptance criteria

| Criterion | Evidence | Result |
| --- | --- | --- |
| AC-3 MCP byte-parity | `px_render` with `gif: true, apng: true` via `callTool` produces byte-identical `<stem>.gif`/`<stem>.apng` (and PNG) to the CLI run; MCP envelope receipts match the files' sha256 (`test/integration/animated-export.test.ts`) | pass |
| AC-4 static recipes | Static recipe: `--gif` writes a `GIF89a`/`NETSCAPE2.0` file with a matching receipt; `--apng` writes a PNG-signature file containing `acTL` with a matching receipt (`test/integration/animated-export.test.ts`) | pass |
| AC-7 help/usage plumbing | `--help` flags contain `--gif`/`--apng`; the `px render` usage line contains `[--gif] [--apng]` and the looping-animation clause; exhaustive reachability suite maps both flags to `px_render` params (`test/integration/animated-export.test.ts`, `test/mcp/reachability.test.ts`) | pass |
| AC-8 `--gif --html` combo | `--gif --apng --html` together write all three siblings with `gif`/`apng`/`preview` receipts (`test/integration/animated-export.test.ts`) | pass |
| AC-9 integration level (where covered) | Framed recipe (3 frames: one 250ms declared, one undeclared): `--gif` receipt `{out, bytes, sha256}` matches file bytes/sha256, header + `NETSCAPE2.0`, rerun byte-identical; `--apng` receipt matches, PNG signature + `acTL`, rerun byte-identical; structural frame/delay detail stays in the Phase 1 unit tests | pass |
| CLI `--gif`/`--apng` plumbing | `--gif` on the framed recipe exits 0 and writes `<stem>.gif`; `--apng` writes `<stem>.apng`; no-flag render writes neither sibling and carries no `gif`/`apng` receipt; `gifPath`/`apngPath` derivation mirrors `previewPath` (`test/integration/animated-export.test.ts`) | pass |
| View conflicts | `--gif --blockout` and `--apng --values 3` fail with exit 1, `ok: false`, `E_USAGE`, and no sibling written (`test/integration/animated-export.test.ts`) | pass |
| NFR-1 no new dependencies | `package.json` untouched; writers use only the Phase 1 encoders (`encodeGif`/`encodeApng`) already in the tree | pass |
| NFR-2 non-flag bytes unchanged | Writers run only under the new flags, after the existing payload blocks; the no-flag integration case asserts no siblings/receipts appear | pass |

## Evidence paths

- `src/cli/args.ts`
- `src/cli/commands.ts`
- `src/cli/main.ts`
- `src/mcp/tools.ts`
- `test/integration/animated-export.test.ts`
- `test/mcp/reachability.test.ts`
- `conductor/tracks/20261209-animated-export-encoders/verification/phase-2.md` (this file)

## Deviations

- Mixed-frame-size integration case skipped, per the brief's fallback: the recipe schema has no per-frame dimensions (`Frame` is `{ id, layers, duration? }` over one shared meta canvas), so a mixed-size recipe cannot be expressed end-to-end. The APNG writer still implements the brief's padding (canvas maxima with `TRANSPARENT_SLOT` row padding) and the GIF builder pads itself; builder-level padding is covered by the Phase 1 unit tests.

## Notes

- Parse cases for `gif`/`apng` follow the existing `html` case in `setBooleanFlag` (early `return`), matching the code as written rather than the brief's `break` sketch.
- `pnpm lint` was run during the phase: it surfaced two findings in Phase 2 files (import order in `src/cli/commands.ts`, one format line in the new test), both fixed (`e2af876` plus the test formatting in `bc3d2a9`) and the targeted verification rerun green. `pnpm lint` still exits 1 on four pre-existing errors and one warning outside this phase's Touches (`src/render/gif.ts` format, `test/render/apng.test.ts` import order/format, `test/render/gif.test.ts` format from Phase 1; `test/recipe/version-1-2.test.ts` non-null-assertion warning) — none in files touched by Phase 2.
- MCP schema descriptions carry the brief's notes verbatim in substance: sibling paths, declared durations with 100ms default, GIF sub-10ms delays rounding to 1cs, APNG exact-millisecond delays, static recipe as a one-frame loop, and the blockout/values/onion conflicts.
