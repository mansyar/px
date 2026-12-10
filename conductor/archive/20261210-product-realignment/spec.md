# Product Realignment — Specification

> Requirements are stable. Once an `FR`, `NFR`, or `AC` ID is approved, do not
> renumber it. If a requirement is removed, mark it `Withdrawn` instead of
> deleting it.

## Overview

Rewrite the body of `conductor/product.md` so it states current truth —
shipped scope, private-tool personas, roadmap-owned future scope — removing
Phase-1 framing that contradicts the dated notes and shipped reality.

## Problem / Motivation

Body sections still say "Phase 1: static sprite rendering, single-frame",
list pixel-artist/solo-dev fictional-public personas, carry a "scope creep
toward animation" risk row (animation shipped 2026-11-19), and defer
tilemaps/GUI/alpha as blanket non-goals — while the dated notes below already
record different truth. The file contradicts itself, and every future spec
(RM-9 tilemaps, RM-11 editor) cites it as the source of truth.

## Goals & Success Metrics

- **Goal:** One internally consistent `conductor/product.md` stating current truth.
- **Metric:** `pnpm verify` green; consistency audit clean (no stale claims;
  every rewritten body claim traced to a shipped source).

## Scope

### In Scope

- `conductor/product.md` body reframe: Vision trim, Personas, Scope, Metrics, Risks.
- Future-scope section for deferred items, owned by `conductor/roadmap.md`.
- Dated-note cleanup (remove superseded notes after folding) + one new dated note.
- Consistency audit evidence mapping claims to shipped sources.

### Out of Scope

- Any code, test, script, or config change.
- `conductor/product-guidelines.md` or `conductor/tech-stack.md` edits (only if
  review proves a contradiction — expected none).
- Implementing any deferred item (tilemaps, GUI, alpha).
- Roadmap restructuring beyond linking the future-scope section to it.

## Functional Requirements

| ID | Requirement | Priority |
|---|---|---|
| FR-1 | Scope section states shipped reality: static rendering **plus** delivered animation (`frames` model, onion-skin view, sprite-sheet packing, timeline metadata), GIF/APNG animated export, and Godot 4 export + hardening. "Phase 1 single-frame" framing removed | must |
| FR-2 | Personas reframed to private-tool reality: AI agent primary; single operator as the human user. Fictional-public personas (solo dev secondary / pixel artist tertiary as external users) removed | must |
| FR-3 | Deferred items (tilemaps = RM-9, GUI editor = RM-11, translucent alpha = RM-10, RNG, npm publishing) become a **Future scope** section owned by `conductor/roadmap.md`, each with a one-line decision criterion; no longer blanket non-goals. Section links the roadmap | must |
| FR-4 | Metrics and Risks aligned: "scope creep toward animation" row removed (delivered); gate/legibility metrics restated as achieved/current state, not Phase-1 targets | must |
| FR-5 | Dated notes: the 2026-11-18 and 2026-11-19 notes are removed **after** their truth is folded into the body; one new dated note (2026-12-10) records this realignment as docs-only | must |
| FR-6 | Consistency audit evidence: a table mapping each rewritten body claim to its shipped source (archived track, roadmap item, or workflow/config fact) | must |

## Non-Functional Requirements

| ID | Requirement |
|---|---|
| NFR-1 | Docs-only diff: `conductor/product.md` plus Conductor state files only. No `src/`, `test/`, `scripts/`, config, guidelines, or tech-stack edits |
| NFR-2 | Zero internal contradiction: the body must not state shipped capabilities as deferred, nor deferred items as shipped |

## Acceptance Criteria

| ID | Criterion | Verifies |
|---|---|---|
| AC-1 | `pnpm verify` exits 0 on the finished branch | NFR-1 |
| AC-2 | Stale-claim grep over body sections finds no "Phase 1 static/single-frame" scope claim, no animation-as-deferred/non-goal claim, and no pixel-artist persona | FR-1, FR-2, FR-4, NFR-2 |
| AC-3 | Future-scope section lists RM-9/RM-10/RM-11 with decision criteria and links `conductor/roadmap.md` | FR-3 |
| AC-4 | Audit evidence table exists; each row traces a body claim to a shipped source | FR-6 |
| AC-5 | Diff touches only `conductor/product.md` plus Conductor state files | NFR-1 |
| AC-6 | The 2026-11-18/19 dated notes are absent; a 2026-12-10 dated note recording the realignment is present | FR-5 |

## Edge Cases

- Vision's determinism and indexed-canvas principles are still true and stay untouched.
- Integrations section facts (MCP hosts, Godot 4, Node zlib) are verified and preserved where true.
- Open Questions status ("none blocking") is preserved.

## Dependencies

- **Tracks:** none
- **External:** none

## Open Questions & Assumptions

- **Assumption:** Single operator + AI agents is the true user set; the roadmap owns future-scope ordering.
- **Assumption:** Removing superseded dated notes is safe because git history and archived tracks preserve the record.

## References

- `conductor/product.md` (including dated notes 2026-11-18/19)
- `conductor/roadmap.md` RM-9, RM-10, RM-11, RM-12
- Archived tracks: `20261119-animation-foundations`, `20261119-animation-playback`, `20261209-animated-export-encoders`, `20261210-godot-export-hardening`
