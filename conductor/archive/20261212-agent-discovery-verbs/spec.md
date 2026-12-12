# Agent Discovery Verbs — Specification

> Requirements are stable. Once an `FR`, `NFR`, or `AC` ID is approved, do not
> renumber it. If a requirement is removed, mark it `Withdrawn` instead of
> deleting it.

## Overview

Add one JSON-first discovery verb — MCP `px_catalog` plus its CLI mirror — enumerating a target recipe's declared parts, materials (palette families), and tilesets, so agents discover identifiers and metadata programmatically instead of reading recipe files or learning names from validation errors after the fact.

## Problem / Motivation

The MCP surface (16 verbs in `src/mcp/tools.ts`) has no discovery verb: nothing enumerates declarations. Agents authoring recipes must read `.px.json` files directly or guess identifiers, learning the declared names only post-hoc from error hints (`E_MATERIAL_UNKNOWN` lists palette families; `partHint` lists declared parts). RM-9 tilemaps added another named, recipe-scoped list — each tilemap's `tileset` array of part names — that agents cannot enumerate through px at all. For the agent-primary workflow established by the product realignment, up-front discovery is core ergonomics. The GUI/editor question (RM-11) stays parked: recipes remain the text-diffable surface agents work best with.

## Goals & Success Metrics

- **Goal:** Agents can enumerate a recipe's declared parts, materials, and tilesets via MCP and CLI.
- **Metric:** `pnpm verify` green, plus task proof — a discover-only flow (no direct recipe-file reads) selects identifiers from catalog output, authors a recipe, and renders successfully.

## Scope

### In Scope

- MCP verb `px_catalog` with `kind ∈ {parts, materials, tilesets}` over a target recipe, addressed consistently with existing verbs.
- CLI mirror subcommand returning identical payload semantics.
- Optional name filter (semantics pinned in Phase 1 evidence, locked by tests); absent filter returns the full list.
- Standard response envelope; deterministic name-sorted output.
- Additive tool-count/parity test updates (16 → 17 MCP tools).
- Documentation sync per the implement skill (dated note where verb inventories live, mapped in Phase 1).

### Out of Scope

- Global or cross-recipe registries — none exist in the engine; all three kinds are recipe-scoped declarations by design. Corpus/workspace scanning is explicitly excluded.
- Tile-aware coordinates in inspect/crop (considered and deferred to a separate future track).
- GUI or editor surface (RM-11, parked by user decision).
- Translucent alpha (RM-10; promotion trigger unmet — no asset on record needs it).
- Pagination (declaration lists are small), metadata-field filtering (name filter only), and any write/edit operation — catalog is read-only.
- Any change to existing verb payloads, the recipe schema, goldens, or `test/art/scores.json`.
- Doctor hygiene (archived-metadata drift, stale run files, stale roadmap RM-12 row) — known cosmetic items, explicitly excluded.

## Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | MCP `px_catalog` enumerates declared entries for `kind ∈ {parts, materials, tilesets}` from the target recipe, in the standard response envelope | must |
| FR-2 | CLI mirror subcommand returns identical payload semantics for the same kind, filter, and recipe | must |
| FR-3 | Kind sources are the recipe's own declarations: parts = parts map (name plus declared metadata such as material/gloss/z/facing); materials = palette family names (plus ramp-role availability); tilesets = each tilemap's `tileset` array (plus tile size/dimensions). Exact per-kind fields are pinned by the Phase 1 inventory from `src/core` types. The catalog complements `px_inspect` (declaration inventory vs render/canvas inspection) and does not duplicate its payload | must |
| FR-4 | An optional name filter narrows results (semantics pinned in Phase 1 evidence and locked by tests); absent filter = full list; filter with no match = valid empty list | must |
| FR-5 | Unknown kind, missing recipe, or unreadable recipe produces a structured error envelope following existing `E_*` conventions — never a stack trace or crash | must |
| FR-6 | Additive only: existing verbs, their payloads, goldens, and `test/art/scores.json` remain byte-unchanged; tool-count/parity assertions are updated for the one new verb | must |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | Deterministic output: entries sorted by name, byte-stable across runs and operating systems (no filesystem or iteration-order dependence) |
| NFR-2 | Offline and dependency-free: no new dependencies; `pnpm verify` stays network-free |
| NFR-3 | Read-only: catalog operations never write files or mutate recipes or conductor state |

## Acceptance Criteria

| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | For a fixture recipe declaring ≥2 parts, ≥2 materials, and ≥1 tilemap, each kind returns exactly the declared names plus the inventoried metadata, with expectations derived from the recipe source of truth | FR-1, FR-3 |
| AC-2 | CLI and MCP payloads are equal for the same kind, filter, and recipe | FR-2 |
| AC-3 | The filter narrows per the pinned semantics; no filter returns the full list; a no-match filter returns an empty entry list in an ok envelope | FR-4 |
| AC-4 | Unknown kind and missing/unreadable recipe produce structured errors matching existing conventions (asserted codes/shape) | FR-5 |
| AC-5 | `pnpm verify` is green; goldens and `test/art/scores.json` byte-identical; repeated catalog runs byte-identical | FR-6, NFR-1, NFR-2 |
| AC-6 | Task proof: using only catalog output (no direct recipe-file reads in the proof flow), identifiers are selected, a recipe is authored, and it renders successfully; recorded as evidence | FR-1, FR-2, FR-3, FR-4 |

## Edge Cases

- A recipe declaring no parts, no materials (empty palette families), or no tilemap yields a valid empty list for that kind — not an error.
- Multiple tilemaps in one recipe: entries are identified per tilemap (identity scheme pinned in Phase 1).
- Tileset entries are unique declared part names by recipe validation; the catalog reports them as declared and does not re-validate.
- Filter matching applies to names only (metadata-field filtering is out of scope).
- Recipe addressing failures reuse the existing path/read error conventions of sibling verbs.

## Dependencies

- **Tracks:** none
- **External:** none

## Open Questions & Assumptions

- **Assumption:** Kind semantics are recipe-scoped because the engine has no global registries — verified against `src/core/parts.ts` (recipe-declared parts map), `src/core/recipe/validate.ts` (materials are palette families via `SlotTable.familyNames`), and `src/core/recipe/types.ts` (tileset is a per-recipe array of part names). Phase 1 inventory pins exact fields, filter semantics, multi-tilemap identity, and overlap with `px_inspect` before implementation code is written.
- **Assumption:** The CLI subcommand name mirrors existing CLI conventions (`px catalog`) unless the Phase 1 inventory shows a conflicting convention.
- **Assumption:** RM-10 (translucent alpha) and RM-11 (editor spike) remain in the roadmap `Later` bucket untouched; this track promotes no roadmap item.
- **Question:** none blocking.

## References

- `src/mcp/tools.ts` — the 16 existing MCP verbs and envelope conventions
- `src/core/parts.ts` — part declaration model (`partNames`, `partHint`)
- `src/core/recipe/validate.ts` — material = palette family validation (`E_MATERIAL_UNKNOWN`)
- `src/core/recipe/types.ts` — `tileset` declaration (schema 1.5+)
- `conductor/archive/20261211-agent-visual-inspection/` — JSON-first MCP+CLI precedent (AVI)
- `conductor/product.md` — promotion triggers for RM-10/RM-11 and future scope
