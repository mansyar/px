## Summary

`px render --html` and MCP `px_render` with `html: true` now write a deterministic, self-contained animated HTML player beside the PNG — inline CSS/JS, base64 frames, play/pause/loop/step controls, pixelated integer scaling over a checkerboard — honoring each frame's declared `duration` (100 ms player-layer default where undeclared). Without the flag, render output is byte-identical to before; no schema, dependency, or golden changes.

## Track

- **ID:** `20261209-animated-html-preview`
- **Type:** `feature`
- **Spec:** [`conductor/archive/20261209-animated-html-preview/spec.md`](conductor/archive/20261209-animated-html-preview/spec.md)
- **Plan:** [`conductor/archive/20261209-animated-html-preview/plan.md`](conductor/archive/20261209-animated-html-preview/plan.md)
- **Review:** [`conductor/archive/20261209-animated-html-preview/review.md`](conductor/archive/20261209-animated-html-preview/review.md)

## What happened

| Phase | Goal | Result | Checkpoint | Notes |
| --- | --- | --- | --- | --- |
| 1: HTML Builder Core | Pure `buildPreviewHtml` deterministic builder | verified | `00e0cac` | DURATIONS declared-or-100 incl. frame 0 |
| 2: CLI + MCP Plumbing | `--html` / MCP `html` write `<stem>.html`, envelope `preview` receipt, `--html`+view rejected | verified | `db8f5eb` | CLI/MCP bytes identical |
| 3: Documentation + Full Gate | `docs/animation.md` section, tech-stack note, `pnpm verify` | verified | `9a92609` | 127 files / 1168 tests at phase gate |

## Requirements

- [x] `FR-1` — `px render --html` writes `<stem>.html` beside the PNG (test: `test/integration/preview.test.ts`)
- [x] `FR-2` — MCP `px_render html:true` identical output (test: integration AC-2, `test/mcp/reachability.test.ts`)
- [x] `FR-3` — declared duration honored, 100 ms default incl. frame 0
- [x] `FR-4` — play/pause, loop toggle, prev/next; stops at last frame when loop off
- [x] `FR-5` — checkerboard backdrop, pixelated integer scaling (min factor 1)
- [x] `FR-6` — single self-contained file, no external references
- [x] `FR-7` — byte-identical output for identical inputs
- [x] `FR-8` — `--help`, MCP description/schema, and docs document the flag
- [x] `NFR-1` — no new dependency (hand-written template in existing render layer)
- [x] `NFR-2` — default render path unchanged; pre-existing goldens pass
- [x] `NFR-3` — no frame-count cap; size linear in frames
- [x] `AC-1`..`AC-9` — covered by named tests (see review.md)

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| unit/integration | `pnpm verify` | pass — 127 files / 1170 tests | `conductor/archive/20261209-animated-html-preview/verification/phase-R1.md` |
| lint | `pnpm verify` | pass — 1 pre-existing warning outside diff | `verification/phase-3.md` |
| typecheck/build | `pnpm verify` | pass | `verification/phase-3.md` |

## Review

- **Verdict:** `PASS WITH FINDINGS`
- **Rounds:** 1
- **Fixed:** 2 findings (F1 Play restart at last frame; F2 MCP-rejection/export-combo tests)
- **Accepted/deferred:** 0 (see `review.md`)

## Deviations and risks

- Phase-3 `conductor/tech-stack.md` note was committed by the primary (phase guard treats conductor state as primary-owned); content unchanged.
- Duration semantics are player-layer only: compiler, renderer, schema, and meta timeline are untouched, so `--html` output cannot change existing artifacts.

## Follow-ups

- none

## Rollback

```bash
# Merge commit
git revert --no-edit -m 1 <merge-commit>

# Squash commit
git revert --no-edit <squash-commit>
```

No migration or data rollback needed: the feature is additive behind `--html` / `html:true`; reverting restores the previous render surface exactly.
