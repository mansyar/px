# Personal Runbook — px

> **Purpose.** Single-operator runbook for the daily loop, MCP registration,
> tower operations, and (in later sections) recovery gotchas. This is the one
> document an operator re-derives nothing from: setup, verification, the `px`
> MCP server, and multi-track tower control, in one place.

- **Source of truth:** the `conductor/` tree. `workflow.md` owns commands and
  the verification chain; `tech-stack.md` owns dated stack notes;
  `package.json` owns script names; `opencode.json` owns MCP registration.
- **Rule for editing this file:** verify every command, script name, and path
  against `package.json`, `conductor/workflow.md`, and `opencode.json` before
  documenting a change. A command that is not in one of those sources is
  omitted, not invented.
- **No secrets:** procedures and names only. No secret values, tokens,
  credential files, or credential-shaped strings anywhere in this runbook.
- **Host:** Windows / pwsh. The `&&` chaining inside `pnpm verify` lives in
  `package.json` scripts run by pnpm, so it is shell-agnostic; paths in
  commands use forward slashes as in the repo docs.

## 1. Daily loop

### Setup and dev run

| Step | Command | Source |
|---|---|---|
| Install | `pnpm install` | `package.json` script `setup`; `workflow.md` `commands.setup` |
| Run CLI from source (no build) | `pnpm exec tsx src/cli.ts` | `workflow.md` `commands.dev` (`package.json` script `dev` runs the same entry) |

Node pin: `engines.node` is `>=24 <25` in `package.json`.

### Verify chain

`pnpm verify` is the single command a phase must pass
(`workflow.md` § Development Commands, `package.json` script `verify`):

```text
pnpm typecheck && pnpm typecheck:scripts && pnpm lint && pnpm test && pnpm build
```

| # | Step | What it checks | Source |
|---|---|---|---|
| 1 | `pnpm typecheck` | Typecheck of the TypeScript sources (`tsc --noEmit`) | `package.json` script `typecheck`; `workflow.md` `commands.typecheck` |
| 2 | `pnpm typecheck:scripts` | Typecheck of `scripts/**/*.mjs` only (`tsc -p tsconfig.scripts.json --noEmit`, `checkJs` at strict parity). Executes nothing | `package.json` script `typecheck:scripts`; `workflow.md:129` |
| 3 | `pnpm lint` | Lint/format check over the repo (`biome check .`) | `package.json` script `lint`; `workflow.md` `commands.lint` |
| 4 | `pnpm test` | Test suite (`vitest run`) | `package.json` script `test`; `workflow.md` `commands.test` |
| 5 | `pnpm build` | Build to `dist/` (`tsc -p tsconfig.build.json`) | `package.json` script `build`; `workflow.md` `commands.build` |

Coverage is deliberately a separate step, not part of `pnpm verify`
(`workflow.md` Workflow Config `coverage.enforced_by: "separate-step"`,
enforced at phase acceptance and in CI).

### Individual commands

Operator invocations are `pnpm <script>`; the underlying definitions below
are verbatim from `package.json` scripts.

| Script | Underlying command | Checks / effect |
|---|---|---|
| `setup` | `pnpm install` | Install dependencies |
| `dev` | `tsx src/cli.ts` | Run the CLI from source, no build |
| `test` | `vitest run` | Full test suite, single run |
| `test:watch` | `vitest` | Test suite in watch mode |
| `coverage` | `vitest run --coverage` | Test suite with coverage (separate gate; not in `verify`) |
| `lint` | `biome check .` | Lint/format check |
| `format` | `biome check --write .` | Lint/format check with autofixes written |
| `typecheck` | `tsc --noEmit` | Typecheck sources |
| `typecheck:scripts` | `tsc -p tsconfig.scripts.json --noEmit` | Typecheck `scripts/**/*.mjs` only; runs nothing |
| `build` | `tsc -p tsconfig.build.json` | Emit `dist/` (ESM + declarations) |
| `verify` | `pnpm typecheck && pnpm typecheck:scripts && pnpm lint && pnpm test && pnpm build` | The full gate, in order |

Verification layers exercised by `pnpm test` (`workflow.md` § Verification
Strategy): static (typecheck, lint, build), unit, integration, smoke
(`px --help` exits 0; `px-mcp` completes an MCP initialize handshake over
stdio), and determinism (golden recipes re-rendered against committed
SHA-256 hashes).

### Human-run scripts and the no-network rule

- Three `package.json` scripts are human-run reports, outside `pnpm verify`:
  `rubric:report` (`node scripts/rubric-report.mjs`),
  `rubric:calibrate` (`node scripts/calibrate.mjs`), and
  `calls:report` (`node scripts/calls-report.mjs`).
- Two networked scripts, `scripts/rubric.mjs` and `scripts/upscale.mjs`, are
  human-run, imported by nothing, and must stay outside `pnpm verify`
  (dated note 2026-11-13 in `conductor/tech-stack.md`).
- `typecheck:scripts` only typechecks those scripts. No script is executed
  by `verify` (`workflow.md:129`), and the engine and its tests never take
  a network dependency.

### Status and doctor

- Status reporting is read-only.
- The `conductor-status` skill has a read-only doctor mode
  (`status --doctor`): it reports problems and the exact repair commands,
  and never fixes anything itself. Detailed recovery procedures live in
  § Recovery procedures below (Phase 2).

### Track flow

```text
new-track -> implement -> review -> doc sync -> PR -> archive
```

- `new-track` plans the track (spec, plan, branch).
- `implement` runs one phase at a time via phase subagents; the primary
  verifies each phase independently and evidence lands in
  `conductor/tracks/<id>/verification/`.
- `review` runs the read-only reviewer against spec, plan, and style guides.
- Doc sync, PR, and archive close the track. PR settings: tool `gh`, base
  `main`, merge method `merge`, `watch_ci: false`
  (`workflow.md` Workflow Config `pr`).

## 2. MCP (`px`)

### Registration

The project registration lives in `opencode.json` (`mcp.servers.px`),
verbatim shape:

```json
{
  "mcp": {
    "servers": {
      "px": {
        "type": "local",
        "command": ["node", "dist/mcp/server.js"]
      }
    }
  }
}
```

### Build prerequisite

- `pnpm build` emits `dist/mcp/server.js`. OpenCode spawns exactly that
  file (`node dist/mcp/server.js`), matching the `px-mcp` bin
  (`./dist/mcp/server.js` in `package.json`).
- A stale `dist/` means a stale server: rebuild before debugging tool
  behavior, and after any source change intended for the MCP surface.

### Confirm it is live

1. Run `pnpm build` so `dist/mcp/server.js` exists and is current.
2. (Re)start or reload OpenCode so it re-reads the project config in
   `opencode.json`.
3. Confirm the server named `px` (type `local`) is listed and its tools
   appear, i.e. the MCP initialize handshake succeeds.
4. The smoke layer in `pnpm verify` also covers this: `px-mcp` completes an
   MCP initialize handshake over stdio (`workflow.md` § Verification
   Strategy, Smoke).

### Re-register

1. Edit only the `opencode.json` registration, and only if the path or
   command changes. Do not invent other config keys.
2. Re-run `pnpm build`.
3. Restart or reload OpenCode so it re-reads the project config, then
   confirm liveness as above.

## 3. Tower ops

Multi-track control runs in the primary (tower) checkout. Configuration:
`tower.enabled: true`, `tower.max_parallel: 3`, `tower.report_mode: "queue"`
(`workflow.md` Workflow Config). Phase agents run as
`opencode:opencode-go/muse-ember-1.1-free`; the reviewer inherits
(`agents.phase`, `agents.reviewer: "inherit"`).

### Ledger

- **Location:** `.conductor/control-tower.json` in the **project-root**
  checkout. It is a gitignored runtime file — never commit it, and never
  copy a live ledger into documentation.
- **Tracks map:** each track id maps to one state:
  `queued | running | awaiting-decision | awaiting-merge | blocked |
  action-needed | failed | merging | merged | cleaned`.
- **Writers:** the tower is the ledger's only writer. An implementation
  (impl) thread is the sole writer of its own track state.

### Slots

- `queued` holds no slot.
- `running`, `awaiting-decision`, `awaiting-merge`, `blocked`,
  `action-needed`, `failed`, `merging`, and `merged` (not yet cleaned) each
  hold one slot, up to `max_parallel` (3) at a time.

### Identity verification (never recalled IDs)

- Re-read the ledger fresh from disk before any spawn, decision, or ledger
  entry. Never act on a remembered thread id.
- The impl thread takes its tower id only from its run file
  `.conductor/runs/<track-id>.json`, field `control_tower`, and verifies it
  (read the thread) before its first report.
- On a missing or unreadable `control_tower` field: fail locally, record
  `report_error` in the run file, and stop. Never guess an id.

### Report grammar

Reports are single-line, sent in `queue` mode **before** `CONDUCTOR_STOP`:

| Status | Grammar |
|---|---|
| awaiting-merge | `CONDUCTOR_REPORT track=<id> status=awaiting-merge pr=<url> head=<sha> archived=conductor/archive/<id>` |
| blocked | `CONDUCTOR_REPORT track=<id> status=blocked reason=<slug> evidence=<path\|none> next="<one-line decision needed>"` |
| failed | `CONDUCTOR_REPORT track=<id> status=failed reason=<slug> evidence=<path\|none>` |
| action-needed | `CONDUCTOR_REPORT track=<id> status=action-needed kind=secret thread=<impl link>` |
| running | `CONDUCTOR_REPORT track=<id> status=running note="<blocker cleared>"` |
| merged | `CONDUCTOR_REPORT track=<id> status=merged pr=<url> merge=<sha>` |
| cleaned | `CONDUCTOR_REPORT track=<id> status=cleaned` |

Decisions travel down from the tower (the tower asks the user first):

```text
CONDUCTOR_DECISION track=<id> action=merge|leave-open|stop|rework detail="<optional>"
```

### Launch / report / decision / merge / cleanup loop

1. **Launch:** the tower spawns an impl thread when a slot is free, records
   the track in the ledger, and the impl thread verifies its identity from
   its run file before reporting.
2. **Report:** the impl thread sends one `CONDUCTOR_REPORT` line per state
   change, before `CONDUCTOR_STOP`.
3. **Decision:** on `blocked` (or any state needing a call), the tower asks
   the user, then sends one `CONDUCTOR_DECISION`.
4. **Merge:** the merge queue is FIFO with one merge instruction outstanding
   at a time; the impl thread executes the merge decision in its own
   checkout.
5. **Cleanup:** after merge, the track is cleaned and its slot frees.

### Send-failure fallback

- Tower loss / send failure: **one** send attempt, no retry loop.
- On failure, record the intended report in the run file
  (`last_report` / `report_error`), surface it locally, and stop.

### Secrets

- Secret values never appear in reports or the ledger. The only form is
  `status=action-needed kind=secret` plus the impl thread link.
- Credential entry happens locally in the impl thread, never via the tower.

## 4. Gotcha log

Dated symptom → cause → fix/prevention entries will live here (Phase 2);
add a dated entry whenever a new gotcha bites.

## 5. Recovery procedures

Exact recovery commands for current doctor findings will live here
(Phase 2), stated with their expected outcomes.
