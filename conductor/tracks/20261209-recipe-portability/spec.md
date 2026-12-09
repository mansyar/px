# Recipe Portability

## Overview

`px.style.json` is resolved relative to a base directory, so a recipe that is
copied or moved on its own silently loses its design: palette constraints,
allowed ramps, edge vocabulary, and (since the lint-severity-tiers track) the
`strict` gate default all vanish with no error. For a single-file authoring
tool, the recipe should carry its design with it.

## Problem

Moving a `.px.json` away from its `px.style.json` changes renders — or breaks
resolution outright — without any signal that the design inputs changed. The
author discovers it only as wrong output.

## Goals and Success Metrics

A lone `.px.json` renders identically anywhere. Success: a deterministic
moved-recipe test (render, move the lone recipe to an empty directory,
re-render byte-identical) and zero behavior change for recipes without an
embedded snapshot (existing goldens green).

## Scope

### In Scope
- Whole-style snapshot embedded into the recipe at init.
- Precedence: explicit style reference > embedded snapshot > adjacent
  `px.style.json` discovery, identical on CLI and MCP.
- Snapshot validated through the existing closed-key style reader; malformed
  embeds fail loudly.
- Resolution documentation updated in-track.

### Out of Scope
- Copy-alongside bundling (`px.style.json` written next to the recipe).
- Auto-embedding on render or any other input mutation outside init.
- Migrating or rewriting existing recipes/corpus assets.
- Compatibility with pre-track binaries reading new embedded recipes (the
  closed key sets are extended in-track; this private tool ships one version).

## Functional Requirements

- **FR-1:** Init (CLI `init` and MCP `px_init`, which delegates to it) embeds
  the whole resolved `px.style.json` content as a snapshot inside the recipe's
  `design` block when the style came from the `@project` file. When no style
  file resolves, nothing is embedded and init behavior is unchanged.
- **FR-2:** Style resolution precedence is explicit style path reference >
  embedded snapshot > adjacent `px.style.json`, identical on CLI and MCP.
- **FR-3:** The embedded snapshot is validated by the existing
  `parseProjectStyle` reader; a malformed snapshot raises a `PxError` naming
  the recipe and the snapshot field. It never silently falls back to a file.
- **FR-4:** Recipes without a snapshot resolve exactly as today, byte-for-byte.
- **FR-5:** The snapshot is frozen at init; later edits to an adjacent
  `px.style.json` do not affect an embedded recipe (precedence consequence).
- **FR-6:** Style-resolution documentation (snapshot, precedence,
  freeze-at-init) and a dated `conductor/tech-stack.md` note are updated
  in-track.

## Non-Functional Requirements

- **NFR-1:** Determinism — a moved lone recipe renders byte-identical PNG and
  JSON; the snapshot serializes through the canonical recipe serializer.
- **NFR-2:** No behavior change for unembedded recipes (golden suites green).
- **NFR-3:** `pnpm verify` green.

## Acceptance Criteria

- **AC-1:** Init embeds the then-resolved whole style file as the recipe's
  snapshot (FR-1, FR-5).
- **AC-2:** Conflicting sources resolve explicit path > embedded snapshot >
  adjacent file (FR-2).
- **AC-3:** A malformed embedded snapshot (unknown key or wrong type) errors
  loudly and does not fall back (FR-3).
- **AC-4:** Pre-existing unembedded fixtures render byte-identical to today
  (FR-4, NFR-2).
- **AC-5:** A recipe moved alone to an empty directory re-renders
  byte-identical PNG+JSON (FR-1, NFR-1).
- **AC-6:** Docs describe the snapshot and precedence (FR-6).

## Edge Cases

- Init with no `px.style.json` anywhere: nothing embedded; today's init error
  path unchanged.
- Hand-removing the snapshot from a recipe: adjacent-file resolution resumes.
- Snapshot without `strict`: gate default false, as today.

## Dependencies

None. The RM-1 `strict` style key rides along automatically as part of the
whole-file snapshot.

## Assumptions

- The embed home is a `style_snapshot` field inside `design`, added to the
  closed key sets (`DESIGN_FIELDS`, normalizer, canonical serializer) in this
  track. Post-track readers parse embedded recipes; unembedded recipes are
  untouched.
- Init capture writes the parsed style re-serialized deterministically, not a
  raw file byte copy, so key order/formatting of the source file cannot leak
  into recipe bytes.

## References

- `src/core/design.ts` — `parseProjectStyle`, `readProjectStyle`,
  `resolveStyleStrictDefault`, `resolveDesign`.
- `src/core/recipe/normalize.ts` (`unknownKeys`, meta/design closed sets),
  `src/core/recipe/serialize.ts` (`canonicalDesign`, `canonicalRecipe`).
- `src/cli/main.ts` (`init` dispatch), `src/cli/commands.ts` (`runInit`),
  `src/mcp/tools.ts` (`px_init`).
