# Godot Export Hardening — Specification

**Track:** `20261210-godot-export-hardening` · **Type:** chore · **Priority:** medium

## Overview & Problem

Godot 4 export was validated once (track `20261119-godot-export-validation`, PR #19):
one 16×16 golden fixture exported with `--export` (non-strict) and checked in real
Godot `4.7.2.stable.mono` via a headless GDScript validator — five assertions PASS
(texture loads as full canvas; `texture_path` and `filter=false`/`centered=false`
correct; `godot.offset == generic.origin == [-trim.x,-trim.y]`; anchor pivot maps
inside the trim box). That validation explicitly left empty-trim assets, other
Godot versions, GUI import, and the v2 assets unexercised. The export contract is
the product's delivery surface into its primary engine target, and it remains the
thinnest-evidenced link in an otherwise complete loop. This track hardens that
evidence without changing product code.

## Goals & Success Metrics

- Every covered asset×version cell exercised headlessly with assertion evidence.
- PNG/meta hash invariance proven across Godot import in every cell.
- An honest PASS/FAIL record: GUI import covered by checklist only, never claimed.

## Scope

**In scope:**

- Canonical `--export` (non-strict) exports of: the golden hero fixture
  (`test/goldens/fixtures/hero.px.json`), a newly authored empty-trim fixture,
  and one v2 asset (`test/art/v2/humanoid/humanoid.px.json`).
- Scratch Godot project + GDScript validator under
  `.conductor/evidence/godot-hardening/` (gitignored), parameterized by binary path.
- Validation runs on installed Godot 4.7.2 (`C:\Godot\godot.exe`) and on an
  agent-downloaded official Godot 4.4.x/4.5.x stable placed in the evidence dir.
- Manual GUI-import checklist (pending-user item, never recorded as PASS).
- Committed verification record + dated `conductor/tech-stack.md` note.

**Out of scope:**

- Engine, metadata emitter, CLI, MCP, or linter changes (findings only).
- Committed validator harness under `test/`; a CI Godot job.
- GUI automation; versions other than 4.7.2 and the chosen 4.4.x/4.5.x.

## Functional Requirements

| ID | Requirement |
| --- | --- |
| FR-1 | Golden hero, empty-trim fixture, and humanoid v2 asset are exported canonically (`--export`, non-strict); pre-import PNG and meta sha256 values are recorded per asset. |
| FR-2 | Headless Godot 4.7.2 assertions per asset in a scratch project: texture loads at full canvas dimensions; `texture_path` matches; `filter=false`; `centered=false`; `godot.offset == generic.origin == [-trim.x, -trim.y]`; anchors map into the trim box where present; the empty-trim asset yields offset `[0, 0]`. |
| FR-3 | Second version: an official Godot 4.4.x or 4.5.x stable is downloaded into the gitignored evidence dir and the same validator runs against it; provenance recorded (version string, download URL, zip/exe sha256). The validator is parameterized by binary path. |
| FR-4 | PNG and meta hashes are unchanged after Godot import in every cell; `test/art/scores.json` hash is recorded pre-track and proven unchanged post-track. |
| FR-5 | A manual GUI-import checklist (import dock behavior, Texture2D import settings persistence) is delivered as a dated item in the verification record, marked pending-user; it is never recorded as PASS. |
| FR-6 | Validation-only policy: product/export defects found are recorded in the verification record and dated note with follow-up proposals; validator-authoring defects may be fixed and re-run transparently with both runs recorded. No re-rolls of product cells. |
| FR-7 | A committed verification record (`verification/godot-hardening.md`) holds the per-cell command/exit/assertion table, the hash-invariance table, and the validator source transcribed for reproducibility. |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | No product, golden, score, recipe, or dependency changes. The diff is confined to track files, the dated tech-stack note, and (at archive) conductor state. |
| NFR-2 | Network use is limited to the official Godot download into the gitignored evidence dir. Download failure degrades the second-version cells to a recorded limitation; the track is not blocked. |
| NFR-3 | `pnpm verify` remains green (no `src/` changes). |

## Acceptance Criteria

| ID | Criterion | Maps to |
| --- | --- | --- |
| AC-1 | Golden hero cell PASS on Godot 4.7.2 (texture, path/filter/centered, offset/origin, anchor assertions). | FR-2 |
| AC-2 | Empty-trim cell PASS on both versions: full-canvas load, offset `[0, 0]` with no `-0`. | FR-2, FR-3 |
| AC-3 | Humanoid v2 cell PASS on both versions at production size. | FR-1, FR-2, FR-3 |
| AC-4 | Second-version provenance recorded (version string, URL, sha256); validator run is binary-path-parameterized. | FR-3 |
| AC-5 | Hash-invariance table complete for every cell (PNG + meta pre/post import); `scores.json` pre/post hashes equal. | FR-1, FR-4 |
| AC-6 | GUI checklist delivered in the record, explicitly pending-user. | FR-5 |
| AC-7 | Dated tech-stack note summarizes the matrix honestly, carrying remaining limitations forward. | FR-6, FR-7 |
| AC-8 | Diff audit against the base SHA shows only allowed files changed; `pnpm verify` green. | NFR-1, NFR-3 |

## Edge Cases & Failure Modes

- Golden fixture `--strict` exits 3 on pre-existing lint warnings (`LOW_CONTRAST`,
  `DITHER_NOISE`): expected; the canonical validation export is non-strict and the
  record notes this (November precedent).
- Godot import creates `.import` caches only inside the scratch evidence project;
  none may appear in the repository tree.
- Validator-authoring defects (GDScript parse errors, wrong expectations) are
  fixed and re-run transparently; both attempts remain in the record.
- Second-version download unavailable: those cells are recorded as limitations
  with the failure evidence; 4.7.2 cells still complete.

## Dependencies

- **Tracks:** none. Prior validation `20261119-godot-export-validation` is complete.
- **External:** Godot 4.7.2 installed at `C:\Godot\godot.exe`; network access for
  the official 4.4.x/4.5.x download into the evidence dir.

## Open Questions & Assumptions

- The v2 asset is `humanoid` (32×32, anchors at production scale); settled at
  planning, recorded here.
- The empty-trim fixture is authored in-track under the evidence dir (a recipe
  whose canvas is fully transparent, trim `{0,0,0,0}` — unit-covered in
  `test/mcp/meta.test.ts`, here exercised in real Godot for the first time).
- "Newer 4.x" means the latest official 4.4.x or 4.5.x stable available at
  execution time; the exact version string is recorded in the evidence.

## References

- `conductor/archive/20261119-godot-export-validation/verification/godot-validation.md`
  — the November validation record this track extends.
- `conductor/tech-stack.md` dated note (2026-11-19, Godot 4 export validation).
- `src/meta/index.ts` (`GodotMetadata`, `buildMetadata`), `test/mcp/meta.test.ts`,
  `test/mcp/meta-export.test.ts`.
