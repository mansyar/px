# Phase 1 Verification — Runbook core sections

- Track: 20261210-personal-runbook — Personal Runbook
- Phase: 1 — Runbook core sections
- Date: 2026-12-10
- Branch: `chore/20261210-personal-runbook`
- Base commit: `fc724191243912cfd026bb0ddae9583ffb2619eb`
- Head commit (at evidence writing): `074feb9b3d5940670ef4c3604d4c60b15dbfa797` (runbook commit); this evidence file is committed immediately after, as the final head.
- Result: **verified** (FR-1 / AC-2 link edit is a recorded primary hand-off, not a failure — see Deviations)

## Commands

| Layer | Command | Exit code | Summary |
|---|---|---|---|
| static + unit + integration + smoke + determinism + build | `pnpm verify` | 0 | Full chain in order — `tsc --noEmit`, `tsc -p tsconfig.scripts.json --noEmit`, `biome check .` (242 files, 1 pre-existing warning at `test/recipe/version-1-2.test.ts:50` `noNonNullAssertion`, untouched by this phase), `vitest run` (131 test files / 1234 tests passed), `tsc -p tsconfig.build.json` |

`pnpm verify` was run exactly as written in `plan.md`, synchronously in the
foreground, and exited 0 on the finished runbook content.

## Acceptance criteria

| ID | Criterion | Evidence | Status |
|---|---|---|---|
| FR-2 | Daily-loop section covers the `pnpm verify` chain (typecheck + typecheck:scripts + lint + test + build), the no-network rule for human-run scripts, status/doctor usage, and the new-track → implement → review flow | `conductor/runbook.md` §1 (verify chain table, individual commands table, human-run scripts + no-network rule, status/doctor, track flow) | Pass |
| FR-3 | Tower-ops section covers slot ledger, launch/report (`CONDUCTOR_REPORT` grammar)/decision/merge/cleanup loop, thread-identity verification from the ledger/run file (never recalled IDs), and the report-send failure fallback | `conductor/runbook.md` §3 (ledger, slots, identity verification, report grammar table, loop, send-failure fallback, secrets rule) | Pass |
| FR-4 | MCP section grounded in `opencode.json`: `px` local registration, `pnpm build` prerequisite for `dist/mcp/server.js`, how to confirm live, how to re-register | `conductor/runbook.md` §2; registration re-checked verbatim against `opencode.json` | Pass |
| FR-1 / AC-2 | `conductor/runbook.md` exists and is linked from `conductor/index.md`; link resolves | Runbook created (this phase). Link edit is primary-owned per the phase brief (P1.T4 hand-off) — not done here | Partial by hand-off (see Deviations) |
| NFR-2 | Every documented command/script/path verified against the repo; no invented commands | Documented-command inventory below, each row tied to its verifying repo source; ground truth re-read directly from `package.json`, `conductor/workflow.md`, `opencode.json`, `conductor/index.md` | Pass |
| NFR-3 / AC-6 (Phase 1 scope) | Docs-only diff; no `src/`, `test/`, `scripts/`, `package.json`, or `opencode.json` changes | Phase commits touch only `conductor/runbook.md` and this evidence file (`git status` clean apart from those) | Pass |
| NFR-1 (Phase 1) | No secret values, tokens, or credential files in the runbook | Runbook contains procedures/names only; no literal credentials, real thread ids, or links to live runtime state. Formal secret-pattern grep audit is Phase 2 (AC-5) | Pass by inspection |

Sections 4 (Gotcha log) and 5 (Recovery procedures) exist as headings with a
single sentence each, per the brief; Phase 2 fills them. No gotcha entries
were seeded in Phase 1.

## Documented command inventory (starts AC-3 evidence)

Every shell command named in `conductor/runbook.md`, with its verifying
source. No discrepancies were found between the brief's pre-verified ground
truth and the files read directly.

| Documented command | Verifying source |
|---|---|
| `pnpm install` | `package.json:19` (script `setup`); `conductor/workflow.md:21` |
| `pnpm exec tsx src/cli.ts` | `conductor/workflow.md:22` (`commands.dev`); `package.json:20` (script `dev`) |
| `pnpm verify` | `package.json:29`; `conductor/workflow.md:29` and `:129` |
| `pnpm typecheck` | `package.json:26`; `conductor/workflow.md:27` |
| `pnpm typecheck:scripts` | `package.json:27`; `conductor/workflow.md:117` and `:129` (typechecks `scripts/**/*.mjs` only, executes nothing) |
| `pnpm lint` | `package.json:24`; `conductor/workflow.md:25` |
| `pnpm test` | `package.json:21`; `conductor/workflow.md:23` |
| `pnpm test:watch` | `package.json:22` |
| `pnpm coverage` | `package.json:23`; separate-step gate per `conductor/workflow.md:30-42` |
| `pnpm format` | `package.json:25`; `conductor/workflow.md:26` |
| `pnpm build` | `package.json:28`; `conductor/workflow.md:28` |
| `rubric:report` / `rubric:calibrate` / `calls:report` (human-run) | `package.json:30-32` |
| Networked scripts `scripts/rubric.mjs`, `scripts/upscale.mjs` human-run/outside verify | `conductor/tech-stack.md` dated note 2026-11-13 |
| `node dist/mcp/server.js` (MCP registration, build prerequisite) | `opencode.json:7`; `package.json:13` (bin `px-mcp`) |
| `px-mcp` smoke handshake in verify | `conductor/workflow.md:169` (Smoke layer) |
| Tower config `max_parallel: 3`, `report_mode: "queue"` | `conductor/workflow.md:69-75` |
| `status --doctor` (read-only; reports fixes, never applies) | Phase brief External Inputs (conductor-status skill, primary-verified); procedure wording only — no shell command invented |
| `CONDUCTOR_REPORT` / `CONDUCTOR_DECISION` grammar, ledger path/states, slot rules, identity verification, send-failure fallback | Phase brief External Inputs (conductor-implement T3 reference §7, primary-read); schema/grammar only — no live ledger, thread ids, or links copied |

Observation (not a discrepancy): `conductor/workflow.md:178` shows a
short-hand static-layer command without `typecheck:scripts`, while
`conductor/workflow.md:129` and `package.json:29` include it. The runbook
follows the latter, matching the brief.

## Evidence paths

- `conductor/runbook.md` — the Phase 1 deliverable (daily-loop, MCP, tower-ops sections; Gotcha log and Recovery procedures headings for Phase 2).
- This file: `conductor/tracks/20261210-personal-runbook/verification/phase-1.md`.

## Deviations

- `conductor/index.md` — not edited. Per the phase brief, the index link
  (P1.T4, FR-1/AC-2) is the primary agent's job; this is recorded as a
  hand-off/deviation, not a failure. Everything else stayed within
  Touches: no edits to `plan.md`, `spec.md`, `metadata.json`, `tracks.md`,
  product docs, `review.md`, `pr.md`, or any `src/`/`test/`/`scripts/`/
  config file.

## Notes

- Phase base `fc72419…` was confirmed as HEAD before editing; branch
  `chore/20261210-personal-runbook` was not switched.
- The one Biome warning shown by `pnpm verify`
  (`test/recipe/version-1-2.test.ts:50`) is pre-existing and in an untouched
  file; the same single warning appears in prior phase evidence.
- Windows/pwsh note included where it changes a command (`&&` chaining is
  inside `package.json` scripts run by pnpm; forward-slash paths).

## Primary verification

- Verified by: primary (orchestrator) agent, independently of the phase subagent.
- Files changed vs `Touches`: phase commits `074feb9` + `cbcb16e` touched only
  `conductor/runbook.md` and this evidence file; primary added the
  `conductor/index.md` runbook link (P1.T4 hand-off) in the same phase.
- Independent re-run: `pnpm verify` exited 0 on the finished content
  (typecheck, typecheck:scripts, lint with the one pre-existing warning at
  `test/recipe/version-1-2.test.ts:50`, 131 test files / 1234 tests passed,
  build).
- AC check: FR-2, FR-3, FR-4 documented in runbook §1–§3 with a verifying
  source per command (§ Documented command inventory above); FR-1/AC-2
  satisfied by the primary index link (`[Personal Runbook](./runbook.md)` in
  `conductor/index.md`, Workflow section; target `conductor/runbook.md`
  exists). Docs-only diff confirmed for this phase.
- Verdict: **verified**.
