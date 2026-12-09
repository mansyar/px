# Plan: Recipe Portability

Track: `20261209-recipe-portability` · Branch: `chore/20261209-recipe-portability` · Base: `main` @ `867ba37af14d5a4d4d90f673d1033f7211b138d7`

## Phase 1: Embed + Resolution Core

- **Goal:** Recipes can carry a validated whole-style snapshot, and resolution honors explicit path > snapshot > adjacent `@project` file.
- **Depends on:** none
- **Covers:** FR-2, FR-3, FR-4 (core), FR-5; AC-2, AC-3
- **Touches:** `src/core/design.ts`, `src/core/recipe/types.ts`, `src/core/recipe/normalize.ts`, `src/core/recipe/serialize.ts`, `test/design/style.test.ts`
- **Verification:** `pnpm vitest run test/design/style.test.ts`
- **Status:** complete

- [x] **P1.T1: Embed snapshot field in recipe shape** — covers: FR-1 (shape prerequisite), FR-4
  - [x] **P1.T1.1: Add `style_snapshot` to `DESIGN_FIELDS` and the `Design` type** — raw style-file JSON object, sibling to `style`
  - [x] **P1.T1.2: Normalizer accepts the field** — record shape-checked only; style validation happens at resolve (FR-3)
  - [x] **P1.T1.3: Canonical serializer emits the snapshot deterministically** when present, existing key-order conventions
- [x] **P1.T2: Precedence in `resolveDesign`** — covers: FR-2, FR-3
  - [x] **P1.T2.1: Explicit style path reference wins** — file read unchanged, snapshot ignored
  - [x] **P1.T2.2: `@project` with snapshot parses the snapshot** via `parseProjectStyle`; malformed snapshot raises `PxError` naming the recipe and `style_snapshot`, never falls back to a file
  - [x] **P1.T2.3: `@project` without snapshot reads adjacent `px.style.json`** (unchanged); `ResolvedDesign.stylePath` reports the embedded origin
- [x] **P1.T3: Strict-default flow + unit tests** — covers: FR-5 (resolution half), AC-3
  - [x] **P1.T3.1: Embedded `strict: true` gates with no adjacent file** (`resolveStyleStrictDefault` already prefers the resolved style)
  - [x] **P1.T3.2: Malformed snapshot tests** — unknown key and wrong-typed value both error
  - [x] **P1.T3.3: Precedence unit tests** — explicit > snapshot > adjacent, in `test/design/style.test.ts`

## Phase 2: Init Embedding + Moved-Recipe Proof

- **Goal:** New recipes embed their resolved style at init and render byte-identically after being moved alone.
- **Depends on:** Phase 1
- **Covers:** FR-1, FR-4, FR-5; AC-1, AC-4, AC-5
- **Touches:** `src/cli/commands.ts`, `src/mcp/tools.ts`, `test/integration/portability.test.ts`
- **Verification:** `pnpm vitest run test/integration/portability.test.ts test/mcp/init-ramps.test.ts test/art/style-contract.test.ts`
- **Status:** complete

- [x] **P2.T1: `runInit` embeds the snapshot** — covers: FR-1
  - [x] **P2.T1.1: Capture at init** — when the style came from the `@project` file, write the parsed style re-serialized deterministically into `design.style_snapshot`
  - [x] **P2.T1.2: No snapshot otherwise** — explicit-path style or absent style file leaves the recipe unembedded; init error paths unchanged
  - [x] **P2.T1.3: `px_init` description documents embedding** (`src/mcp/tools.ts`)
- [x] **P2.T2: Moved-recipe integration test** — covers: AC-5, NFR-1
  - [x] **P2.T2.1: Lone-move byte-identity** — init+draw+render in temp dir A; copy the lone `.px.json` to empty temp dir B; re-render; PNG+JSON byte-identical
  - [x] **P2.T2.2: Conflicting adjacent file ignored** — a different `px.style.json` in B does not change the embedded recipe's output (FR-5)
  - [x] **P2.T2.3: Explicit path reference ignores snapshot** (FR-2)

## Phase 3: Docs + Final Verification

- **Goal:** Resolution behavior documented; full suite proves unembedded recipes unchanged.
- **Depends on:** Phase 2
- **Covers:** FR-6; AC-4, AC-6; NFR-1, NFR-2, NFR-3
- **Touches:** `docs/*.md`, `conductor/tech-stack.md`
- **Verification:** `pnpm verify`
- **Status:** complete

- [x] **P3.T1: Documentation** — covers: FR-6
  - [x] **P3.T1.1: Document snapshot, precedence, freeze-at-init** in the style-resolution docs under `docs/`
  - [x] **P3.T1.2: Dated note in `conductor/tech-stack.md`**
- [x] **P3.T2: Final audit + verify** — covers: AC-4, NFR-2, NFR-3
  - [x] **P3.T2.1: Diff-scope audit vs base** — only plan Touches changed; corpus recipes untouched
  - [x] **P3.T2.2: `pnpm verify` exit 0** — goldens prove unembedded recipes unchanged
