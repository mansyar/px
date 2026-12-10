# Personal Runbook — Specification

> Requirements are stable. Once an `FR`, `NFR`, or `AC` ID is approved, do not
> renumber it. If a requirement is removed, mark it `Withdrawn` instead of
> deleting it.

## Overview

Create `conductor/runbook.md` — the operator's single runbook for the daily
development loop, MCP registration, tower operations, and recovery gotchas —
linked from `conductor/index.md`.

## Problem / Motivation

Operational knowledge (the verify chain including the `typecheck:scripts`
step, tower report grammar, the MCP server's build prerequisite, doctor
recovery) lives scattered across `conductor/workflow.md`,
`conductor/tech-stack.md` dated notes, and chat history. On 2026-12-10 a
transposed tower thread ID silently broke executor reporting for a full track
cycle — exactly the class of lesson that gets lost between sessions. Without
a runbook, each session re-derives setup and repeats avoidable failures.

## Goals & Success Metrics

- **Goal:** One verified, living operator document for this project's daily loop.
- **Metric:** `pnpm verify` green on a docs-only diff; every documented
  command/path checked against the repo; all internal links resolve.

## Scope

### In Scope

- `conductor/runbook.md` plus its link from `conductor/index.md`.
- Daily-loop section: verify chain, no-network rule, status/doctor usage,
  new-track → implement → review flow.
- Tower-ops section: slot ledger, launch/report/decision/merge/cleanup loop,
  identity verification, send-failure fallback.
- MCP section grounded in `opencode.json`.
- Dated gotcha log seeded with 2026-12-10 lessons, plus a maintenance rule.
- Recovery procedures for the current doctor findings.

### Out of Scope

- Any code, script, or config change (`src/`, `test/`, `scripts/`,
  `package.json`, `opencode.json`).
- Product documentation realignment (roadmap RM-12).
- Secret values or credential material of any kind.
- Mirroring upstream MCP/OpenCode documentation.

## Functional Requirements

| ID | Requirement | Priority |
|---|---|---|
| FR-1 | `conductor/runbook.md` exists and is linked from `conductor/index.md` | must |
| FR-2 | Daily-loop section covers: `pnpm verify` chain (typecheck + typecheck:scripts + lint + test + build), the no-network rule for human-run scripts, status/doctor usage, and the new-track → implement → review flow | must |
| FR-3 | Tower-ops section covers: slot ledger, the launch/report (`CONDUCTOR_REPORT` grammar)/decision/merge/cleanup loop, thread-identity verification from the ledger/thread list (never recalled IDs), and the report-send failure fallback | must |
| FR-4 | MCP section is grounded in `opencode.json`: `px` local server registration, the `pnpm build` prerequisite for `dist/mcp/server.js`, how to confirm the server is live, and how to re-register | must |
| FR-5 | Dated gotcha log (symptom → cause → fix/prevention) seeded with 2026-12-10 entries: thread-ID transposition breaking report sends; worktree self-removal must run from the main checkout; stale `.conductor/runs/*` doctor warnings and the `conductor-implement recover` remedy; archived-metadata drift is cosmetic. Includes a maintenance rule: add a dated entry whenever a new gotcha bites | must |
| FR-6 | Recovery procedures for the current doctor findings (1 error / 7 warnings), stated as exact commands with expected outcomes | should |

## Non-Functional Requirements

| ID | Requirement |
|---|---|
| NFR-1 | No secret values, tokens, or credential files anywhere in the runbook — procedures and names only |
| NFR-2 | Every command, script name, and path is verified against the repo (`package.json`, `conductor/workflow.md`, `opencode.json`, `conductor/index.md`) during implementation; no invented commands |
| NFR-3 | Zero behavior change: docs-only diff, no `src/`, `test/`, `scripts/`, or config edits |

## Acceptance Criteria

| ID | Criterion | Verifies |
|---|---|---|
| AC-1 | `pnpm verify` exits 0 on the finished branch | NFR-3 |
| AC-2 | `conductor/index.md` links to `conductor/runbook.md` and the link resolves | FR-1 |
| AC-3 | Evidence lists each documented command with its verifying repo source | FR-2, FR-4, FR-6, NFR-2 |
| AC-4 | Gotcha log contains dated 2026-12-10 entries covering FR-5's seed lessons plus the maintenance rule | FR-5 |
| AC-5 | Secret-pattern grep over the runbook finds no credential-shaped strings | NFR-1 |
| AC-6 | Diff contains no `src/`, `test/`, `scripts/`, `package.json`, or `opencode.json` changes | NFR-3 |

## Edge Cases

- Commands that exist only on other hosts must be marked as such or omitted.
- Windows/pwsh shell notes included where they change a command.
- The runbook must not present archived/drifted track state as current truth.

## Dependencies

- **Tracks:** none
- **External:** none required to execute (gh/OpenCode referenced as procedures only)

## Open Questions & Assumptions

- **Assumption:** Single-operator personal tool on a Windows host with OpenCode + T3 Code; `conductor/` remains the source-of-truth tree.

## References

- `conductor/roadmap.md` RM-7
- `conductor/workflow.md`
- `opencode.json`
- `conductor/tech-stack.md` dated notes
