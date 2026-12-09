# Animated HTML Preview — Specification

> Requirements are stable. Once an `FR`, `NFR`, or `AC` ID is approved, do not
> renumber it. If a requirement is removed, mark it `Withdrawn` instead of
> deleting it.

## Overview

`px render --html` (CLI) and the MCP `px_render` tool with `html: true` write a
single self-contained HTML player beside the normal PNG output. Every frame
(frame 0 plus declared frames from a v1.4 recipe) is embedded as base64 PNG with
inline CSS/JS and no external references. The player honors each frame's declared
`duration` (milliseconds), applies a 100ms default hold where no duration is
declared, and offers play/pause, loop toggle, and step controls over a
checkerboard backdrop with pixelated integer scaling. Output bytes are
deterministic: identical inputs produce byte-identical HTML.

## Problem / Motivation

Animation authoring has shipped — frames, deterministic sheet packing, onion
view, and timeline metadata (`start_ms`, `duration_ms`) — but px offers no way
to watch motion inside its own loop. Previews are still PNGs, and `duration` is
explicitly "recorded for a future playback slice and is never interpreted by the
compiler" (`src/core/recipe/types.ts`). Timing defects (holds that run long,
step order, a frame that flashes past) are invisible in a still frame, so the
author pays for external tooling or conversion to GIFs that do not exist yet.
This track is that playback slice: the first consumer of declared durations.

## Goals & Success Metrics

- **Goal:** Watch any animation in a browser from the same render call that
  produces its PNG, with timing as authored.
- **Metric:** One render (CLI `--html` or MCP `html: true`) produces the
  preview; repeated runs are byte-identical (golden test); the 3-frame
  `ember-slime` personal-corpus asset previews with correct order and holds.

## Scope

### In Scope

- CLI `px render --html` writes a sibling `.html` next to the PNG output.
- MCP `px_render` gains an `html` parameter writing the identical artifact.
- Frame order and durations: declared durations honored; frame 0 and frames
  without a declared duration hold 100ms in the player only.
- Player controls: play/pause, loop toggle, step previous/next; with loop off,
  playback stops at the last frame.
- Presentation: checkerboard backdrop (alpha legible), `image-rendering:
  pixelated`, integer scaling fitted to the window (minimum factor 1).
- Self-contained output: inline CSS/JS, base64 frame PNGs, no external
  references and no network use.
- Deterministic bytes: no timestamps, absolute paths, or random identifiers.
- Docs updated in-track: `docs/animation.md`, CLI `--help`, MCP tool
  descriptions.

### Out of Scope

- GIF/APNG/video encoders (roadmap RM-4; they will reuse the duration
  semantics settled here).
- Interpolation, tweening, or playback-runtime easing.
- Editing, scrubbing, or onion-skinning inside the player.
- Changes to the recipe schema or the meta timeline sums (`start_ms` keeps its
  declared-only accumulation; the 100ms default is a player-layer rule).
- Browser/UI test automation (no browser harness in this repo).

## Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | CLI `render --html` writes a sibling `.html` player for framed recipes, derived from the PNG output path the same way `sheetPath` derives `.sheet.png` | must |
| FR-2 | MCP `px_render` with `html: true` writes the byte-identical artifact the CLI flag writes for the same recipe and inputs | must |
| FR-3 | Frames play in recipe order (frame 0, then declared frames); a declared `duration` is honored exactly; frame 0 and undeclared durations hold 100ms in the player only — the recipe and meta timeline are unchanged | must |
| FR-4 | Player offers play/pause, a loop toggle, and step previous/next; with loop off, playback stops on the last frame | must |
| FR-5 | Frames render over a checkerboard backdrop with pixelated integer scaling fitted to the window (minimum factor 1) | must |
| FR-6 | The HTML is self-contained: inline CSS/JS and base64-embedded frame PNGs, with no external references | must |
| FR-7 | Output is deterministic: identical inputs produce byte-identical HTML (no timestamps, absolute paths, or random ids) | must |
| FR-8 | `docs/animation.md`, CLI `--help` text, and MCP tool descriptions document the preview in the same change | must |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | No new dependencies: the player is a hand-written template string in the existing render layer (no bundler, no raster/HTML library), per `conductor/tech-stack.md` |
| NFR-2 | `pnpm verify` passes, and render outputs without `--html` remain byte-identical to current goldens |
| NFR-3 | Output size grows linearly with frames × pixels; no caps or streaming tricks in this track |

## Acceptance Criteria

| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | A framed fixture rendered with `--html` exits 0 and writes the `.html`; embedded frames are in recipe order | FR-1 |
| AC-2 | MCP `html: true` output bytes equal CLI `--html` bytes for the same recipe | FR-2 |
| AC-3 | The embedded timing array equals each frame's declared duration, or 100 for frame 0 / undeclared frames | FR-3 |
| AC-4 | The HTML contains the play/pause, loop, and step controls and their playback logic (structural assertions on the emitted document) | FR-4 |
| AC-5 | The CSS provides the checkerboard backdrop and pixelated integer scaling | FR-5 |
| AC-6 | The HTML contains no external URLs/references and no timestamps | FR-6, FR-7 |
| AC-7 | Two runs over the same inputs produce byte-identical HTML (golden) | FR-7, NFR-1 |
| AC-8 | Existing golden/render outputs are unchanged when `--html` is absent; `pnpm verify` green | NFR-2 |
| AC-9 | `docs/animation.md` documents the preview and `--help` / MCP descriptions mention `--html` / `html` | FR-8 |

## Edge Cases

- Static (single-frame) recipe with `--html`: a valid one-frame player is
  written (uniform path, no special error).
- No frame declares a duration: every frame holds the uniform 100ms default.
- Many frames: HTML grows linearly (accepted; no cap this track).
- Extreme declared durations (1ms, very large): honored as authored; upstream
  validation already guarantees positive integers.

## Dependencies

- **Tracks:** none. (RM-1 severity tiers and RM-3 are merged; RM-4 will later
  reuse this track's duration semantics.)
- **External:** none.

## Open Questions & Assumptions

- **Assumption:** The preview filename derives from the PNG output path
  (`hero.png` → `hero.html`), mirroring `sheetPath`'s `.sheet.png` derivation.
- **Assumption:** The 100ms default hold is a player-layer rule only; meta
  timeline reporting (`start_ms` accumulation over declared durations) is
  unchanged.
- **Assumption:** No browser harness exists in-repo, so player behavior is
  verified structurally on the emitted HTML plus the deterministic golden.

## References

- Roadmap item RM-2 (`conductor/roadmap.md`)
- `conductor/tracks/archive/20261209-quality-gate-hygiene` inputs (ember-slime fixture corpus)
- `docs/animation.md` (existing animation surface documentation)
