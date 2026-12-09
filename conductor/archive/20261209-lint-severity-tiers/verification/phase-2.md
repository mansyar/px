# Phase 2 verification — Profile strict default + unconditional lint gate

- Track: `20261209-lint-severity-tiers` (Lint Severity Tiers)
- Phase: 2 — Profile strict default + effective-strict plumbing
- Date: 2026-12-09
- Branch: `feat/20261209-lint-severity-tiers`
- Base commit: `0e123ac3f2da382f5ecd87095d67530a2547a7eb`
- Head commit (implementation): `89c7a7de5d5fc4677528401b1425bfefee4d7d0d`
  (`feat(cli): block lint errors unconditionally, add style strict default`).
  This evidence file is finalized in a follow-up documentation commit on the
  same branch.
- Result: **verified** (verification set green; see Notes for one pre-existing
  failure outside this phase's Touches)

## Commands run

| Layer | Command | Exit | Summary |
|---|---|---:|---|
| unit (test-first, before implementation) | `pnpm vitest run test/lint/feedback-cli.test.ts test/integration/cli.test.ts test/integration/frame.test.ts test/mcp/reachability.test.ts test/design/style.test.ts` | 1 | 11 failed / 82 passed — failures exactly the new strict-default, unconditional-error, framed-error, and style-parsing assertions (listed below) |
| unit (verification, exact) | `pnpm vitest run test/lint/feedback-cli.test.ts test/integration/cli.test.ts test/integration/frame.test.ts test/mcp/reachability.test.ts` | 0 | 4 files passed, 80 tests passed |
| unit (affected suite) | `pnpm vitest run test/design/` | 0 | 6 files passed, 65 tests passed |
| unit (verification + style) | same 5-file command as the red run | 0 | 5 files passed, 93 tests passed |
| static | `pnpm biome check .` | 0 | 229 files checked, 0 errors; 1 pre-existing warning in untouched `test/recipe/version-1-2.test.ts:50` (`noNonNullAssertion`). Three formatting errors in touched files were fixed with `biome check --write` on those files only, then re-checked clean. |
| static | `pnpm exec tsc --noEmit` | 0 | typecheck clean |
| static | `pnpm exec tsc -p tsconfig.build.json` | 0 | build typecheck clean |
| unit (full suite, informational) | `pnpm vitest run` | 1 | 1128 passed / 1 failed (122/123 files). The one failure is pre-existing at base — see Notes. A first full run showed one additional failure that did not reproduce on the second full run. |

Red-run failures (11), all for the intended reason — the behavior did not exist
yet: `test/design/style.test.ts` ×2 (`strict: true`/`strict: false` parse);
`feedback-cli` ×6 (corrected validate-clipping exit, strict-promotes-warning
fixture findings count, framed frame-1 error block, style-default block,
error-blocks-without-flag, error-blocks-under-`strict: false`);
`test/mcp/reachability` ×3 (style-default block, error block, CLI parity).

## Acceptance criteria

| ID | Criterion | Evidence | Status |
|---|---|---|---|
| AC-2 / FR-4 | Error-severity findings block regardless of strictness (no flag, no style, `strict: false` alike) | `test/lint/feedback-cli.test.ts` "error findings always block" (exit 3, `E_LINT_GATE`, no flag/no style file; still exit 3 under style `strict: false`); corrected validate-clipping test (exit 3, findings+warnings intact in gate envelope). Gate: `src/cli/main.ts:178` evaluates `lintBlocks(findings, effectiveStrict)` unconditionally; `lintBlocks` itself untouched. | pass |
| AC-3 / FR-4 | Warnings pass when effective strict is off; block when the flag or the style default turns it on | `feedback-cli` "profile strict default": warning-only `LOW_CONTRAST` fixture → exit 0 (no flag/no style), exit 3 (`--strict`), exit 3 (no flag + style `strict: true`), exit 0 (no flag + style `strict: false`). Pre-existing `--strict` promotion test re-fixtured to the warning-only recipe (see Deviations). | pass |
| AC-4 / FR-3 | `strict` is a closed-schema style key (boolean only); default resolved from the recipe directory | `test/design/style.test.ts`: `strict: true`/`false` parse onto `ProjectStyle.strict`; absent key leaves it unset; `"yes"` and `1` reject with `E_BAD_PARAM` via the existing style reader. Resolver: `src/core/design.ts:273` `resolveStyleStrictDefault` (see Resolver semantics). CLI matrix in AC-3 proves the recipe-directory fallback (recipes declare no `design.style`). | pass |
| AC-7 / FR-4 | Error fixture blocks with neither flag nor style default | Same tests as AC-2 (no-flag/no-style case). | pass |
| FR-5 | MCP parity: per-call `strict` forces on; absent param falls back to the style default; absent+absent passes warnings; errors block | `test/mcp/reachability.test.ts` "effective strict through MCP": `px_validate` with `strict: true` blocks over no style and over `strict: false`; absent param + style `strict: true` blocks; absent param + absent key passes; error fixture blocks with neither. One test asserts the MCP envelope (`ok`/`error.code`/`isError`) equals the CLI's for the same workspace. `src/mcp/tools.ts` is unchanged — parity comes from argv forwarding into `runCli` (audit below). | pass |
| P2.T5 | Multi-frame: error confined to frame > 0 blocks a non-strict render | `feedback-cli` framed test: clean frame 0 + out-of-bounds frame 1, `render --export` without `--strict` → exit 3, `E_LINT_GATE`, frame-1 finding present, sha still emitted, no `.sheet.png`/`.sheet.meta.json` written. Sheet gate: `src/cli/commands.ts:1225,1229`. | pass |

## Gate-site audit

Every `.strict` / `lintBlocks(` site in `src/` (grep at implementation head):

| Site | Before (`0e123ac`) | After (`89c7a7d`) |
|---|---|---|
| `src/cli/main.ts` gate | `:169` `if (parsed.strict && lintBlocks(findings, true))` | `:178` `if (lintBlocks(findings, parsed.strict \|\| styleStrict))`; `styleStrict` computed at `:174-177` only for `render`/`validate` with `--file`, via `styleStrictDefaultForFile(resolve(io.cwd, parsed.file))`. `E_LINT_GATE`, exit 3, critique/fix exclusion, and message wording unchanged (Phase 3 owns wording). |
| `src/cli/commands.ts` sheet gate | `:1207` `!(args.strict && lintBlocks(frameFindings, true))` | `:1229` `!lintBlocks(frameFindings, effectiveStrict)` with `effectiveStrict` at `:1225` = `args.strict \|\| resolveStyleStrictDefault(baseDir, design?.style)` from the already-read source. |
| `src/cli/args.ts:271` | `--strict` sets `parsed.strict = true` | unchanged |
| `src/mcp/tools.ts:450` | `params.strict === true` forwards `--strict` argv; `callTool` runs `runCli` | unchanged — no source change needed; the style default resolves inside `runCli`, so MCP inherits it (FR-5 tests above) |
| `src/lint/index.ts:74` | `lintBlocks` definition | untouched (Phase 1 constraint) |
| `src/core/design.ts` | no `strict` key | `:193` `parseProjectStyle` accepts optional boolean `strict` (`:240-244`); `:273` `resolveStyleStrictDefault` |

Payload `findings:` sites in `src/cli/commands.ts` (so the unconditional gate
reads the intended sets): `:966` bring-up `[]`, `:995` critique, `:1086` fix,
`:1190` render (frame findings), `:1496` validate. `payloadFindings`
(`src/cli/main.ts:114`) still excludes critique/fix; all other commands carry
no `findings` key, so the gate sees `[]` for them.

Explicit negatives:

- **No `check` command exists**: `COMMANDS` (`src/cli/args.ts:68-82`) lists 13
  verbs with no `check`, and `dispatch` (`src/cli/main.ts:122-157`) has no
  check case. Nothing to plumb.
- **`runFrame` emits no findings**: the `findings:` grep above shows no frame
  site; frame authoring is unaffected by the gate.
- **MCP `px_frame` maps to the CLI `frame` verb** (`src/mcp/tools.ts:505-506`
  pushes `'frame'` plus the subcommand positional), i.e. `runFrame` — no gate
  surface there either.

## Resolver semantics

- Base directory is the recipe file's directory — the same `baseDir`
  `readSource` (`src/cli/commands.ts:102`) already passed to `parseRecipe`.
- If the recipe declares `design.style`, the design already resolved a style
  during parsing (`ResolvedDesign.style`, `@project` and custom refs alike via
  `resolveDesign`); the helper returns that style's `strict ?? false` without
  re-reading any file.
- If the recipe declares no design, `px.style.json` in the recipe directory is
  used when it exists, read through the same closed reader
  (`parseProjectStyle`, `src/core/design.ts:193`); its `strict ?? false` is the
  default. Absent file (or absent key) → `false`. This path never raises
  `E_STYLE_MISSING` (`readProjectStyle` is not used); a missing file beside a
  declared `@project` design still fails at parse time exactly as before.
- Invalid `strict` type (`"yes"`, `1`) → `styleError` → `E_BAD_PARAM`
  ("strict must be a boolean"), the existing style-reader error path.
- Effective strict is per-call flag OR style default at both gate sites; there
  is no force-off anywhere (audit above). MCP absent param + absent key →
  `false`.
- Consequence, deliberate: for `render`/`validate`, a recipe with no declared
  design beside an *invalid* `px.style.json` now fails with the style reader's
  `E_BAD_PARAM` instead of silently ignoring the style file, because the
  fallback goes through the same resolver (brief P2.T2.1). Non-gated commands
  never read the fallback file. The repo-root `px.style.json` was not modified
  (absent key → `false`, so existing fixtures keep working — NFR-2).

## Deviations

- `test/design/style.test.ts` (outside Touches): additive `strict` parsing
  tests only — pre-approved in the brief.
- `test/lint/feedback-cli.test.ts` existing-test corrections (file is in
  Touches; assertions corrected because the new semantics are correct):
  1. validate clipping test expected exit 0 for an `OUT_OF_BOUNDS` finding;
     now expects exit 3 + `E_LINT_GATE` with findings/warnings intact.
  2. "promotes a warning to exit 3" used the out-of-bounds fixture; re-fixtured
     to the warning-only `LOW_CONTRAST` recipe (lenient exit 0 preserved) and
     its exact findings-length assertion relaxed to "a `LOW_CONTRAST` finding
     is present" (the fixture fires a second finding).
  3. Framed "writes the sheet when not strict" test used an out-of-bounds
     frame 1; now passes a clean frame-1 rect via a new optional `writeFramed`
     parameter, preserving the sheet/byte-identity intent. The out-of-bounds
     framed case is covered by the new P2.T5 test.
- `src/core/errors.ts` E_STYLE_MISSING hint still enumerates the five
  *required* style keys; left unchanged because the file is outside Phase 2
  Touches (Phase 3) and the list stays accurate — `strict` is optional, so it
  is not a required key. The invalid-JSON hint inside `src/core/design.ts`
  was de-counted ("five style keys" → "the style keys") since six keys are now
  accepted; no test pins that string.
- `src/mcp/tools.ts` unchanged, including its schema description text for
  `strict` ("defaults to false" now omits the style-default half). Per brief:
  no source change was needed, so no churn; wording is Phase 3's.
- Pre-existing failure, not introduced here: `test/art-lint/attribution.test.ts`
  "pins the severity of every code" still expects `OUT_OF_BOUNDS`/
  `ORPHAN_PIXEL` at `warning`. Verified failing at base `0e123ac` (stashed
  Phase 2 changes, ran the file: 1 failed / 9 passed) — a Phase 1 leftover
  outside Phase 2 Touches. Recorded here for the primary to route; fixing it
  was not done in this phase.

## Notes

- `lintBlocks()` semantics untouched: error always blocks, warning only under
  effective strict, info never (`src/lint/index.ts` unmodified).
- Test-first per brief: tests were written and observed red (11 failures)
  before any `src/` change; implementation followed with no further test
  changes except the one findings-count relaxation noted above (made during
  the red phase, before implementation).
- All new tests write recipes/style files into per-test temp directories
  (`writeStyleFile` pattern); the repo-root `px.style.json` is never modified.
- Full-suite informational run: second run 1128 passed / 1 failed (the
  pre-existing attribution pin). The first full run additionally showed one
  failure in an unnamed file that did not reproduce; not observed again in
  the second run or in any targeted run.
- Out of scope and untouched: goldens, help/envelope wording (`--strict` hint
  text, exit-code descriptions), `src/cli/args.ts`, `src/mcp/tools.ts`,
  `src/lint/index.ts`.

## Result

Phase 2 verified against AC-2, AC-3, AC-4, AC-7 (FR-3, FR-4, FR-5) and
P2.T5: exact verification command exit 0 (80 tests), biome clean, both
typechecks clean. One pre-existing base failure (`attribution.test.ts`
severity pin) documented above for primary routing.

## Primary verification

- Verified by: primary implementer (independent re-run, 2026-12-09T12:03:45Z)
- Result: **pass**
- Head verified: `853972e6aa2477ec0d1e90d8c09ed284e089740a` (implementation `89c7a7d` + subagent evidence commit)

| Check | Command / method | Exit | Result |
|---|---|---:|---|
| Phase guard | `phase_guard.py --track 20261209-lint-severity-tiers --phase 2 --phase-base 0e123ac… --reported-commits 89c7a7d…` | 0 | `ok: true`, no blockers; changed files within Touches plus pre-approved `test/design/style.test.ts`; clean tree |
| Verification (exact) | `pnpm vitest run test/lint/feedback-cli.test.ts test/integration/cli.test.ts test/integration/frame.test.ts test/mcp/reachability.test.ts` | 0 | 4 files, 80 tests passed |
| Lint (`verify_phase`) | `pnpm biome check .` | 0 | pass; 1 pre-existing warning in untouched `test/recipe/version-1-2.test.ts` |
| Typecheck (`verify_phase`) | `pnpm exec tsc --noEmit` | 0 | clean |
| Build (`verify_phase`) | `pnpm exec tsc -p tsconfig.build.json` | 0 | clean |
| AC-2/3/4/7, FR-3/4/5 | `git diff 0e123ac..89c7a7d -- src/` read directly | — | `strict` optional boolean-only style key with existing reader error path; `resolveStyleStrictDefault` (resolved design style wins, else recipe-dir `px.style.json`, absent = false, never `E_STYLE_MISSING`); `main.ts` gate unconditional with effective strict; sheet gate uses effective strict; `lintBlocks` and `src/mcp/tools.ts` untouched (parity via argv forwarding) |
| Pre-existing failure claim | `pnpm vitest run test/art-lint/attribution.test.ts` | 1 | 1 failed / 9 passed — confirms the stale tier pin predates Phase 2 (Phase 1 leftover); routed to Phase 3 as a declared deviation |

Deviations accepted: `test/design/style.test.ts` additive tests (pre-approved);
`feedback-cli` assertion corrections for the new correct semantics (exit 3 on
errors, warning-only fixture for strict promotion, clean frame-1 ops) — all
intent-preserving. `src/mcp/tools.ts` unchanged is correct: MCP parity comes
from `--strict` argv forwarding into `runCli`, where the style default
resolves.

Phase 2 is verified. Phase 3 (golden re-baseline audit, `E_LINT_GATE` text,
docs, plus the routed `attribution.test.ts` tier-pin fix) is next.
