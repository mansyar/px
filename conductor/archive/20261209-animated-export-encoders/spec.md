# GIF/APNG Animated Export

## Overview

`px render --gif` / `--apng` (CLI) and `px_render` `gif`/`apng` params (MCP)
write sibling animated-image files beside the normal PNG: every compiled
frame in order, honoring declared durations, looping forever, byte-identical
for identical inputs.

## Problem

Animation authoring shipped (frames, sheet packing, onion view, timeline
metadata) and RM-2 added the HTML preview, but sharing and engine use need
standard animated files. Today that means leaving px to convert externally,
losing palette fidelity and determinism. RM-2 settled the duration semantics
(declared-or-100ms); the encoders are the missing export surface.

## Goals

- One render call produces a ready-to-share `.gif` and/or `.apng` beside the
  PNG, on both CLI and MCP surfaces.
- Declared `duration`s are honored exactly; a frame without one (frame 0
  always) holds 100ms, matching the HTML preview.
- Output is deterministic: identical inputs produce byte-identical files.
- Success metric: golden byte tests for both formats; a framed fixture
  exports with correct frame counts, delays, and loop behavior; existing
  non-flag render bytes are unchanged.

## Scope

### In scope

- Hand-written GIF89a encoder (LZW compression) over the indexed frames
  through the recipe palette, with a reserved transparency index.
- APNG builder assembled from the existing per-frame `encodePng` bytes:
  `acTL` (frame count, `num_plays` 0), `fcTL` with exact-millisecond delays,
  frame 0 as the default image (`IDAT`), later frames as `fdAT`.
- CLI flags `--gif` / `--apng` writing sibling `<stem>.gif` / `<stem>.apng`
  (path derivation mirrors `--html`).
- MCP `gif`/`apng` boolean params on `px_render` writing identical bytes.
- Undersized frames padded transparently to the maximum canvas (sheet
  precedent).
- Static (frameless) recipes yield valid one-frame GIF/APNG outputs.
- Docs (`docs/animation.md`), CLI help, and MCP descriptions updated in-track.

### Out of scope

- GIF/APNG options: loop counts, fps override, disposal-method optimization,
  interlacing.
- Per-frame local palettes / palette optimization.
- Animated WebP, MP4/WebM, or any video format.
- Changes to the recipe schema or meta timeline sums.

## Functional Requirements

- **FR-1:** CLI `render --gif` writes a sibling `<stem>.gif` containing every
  compiled frame in order.
- **FR-2:** CLI `render --apng` writes a sibling `<stem>.apng` containing
  every compiled frame in order.
- **FR-3:** MCP `px_render` `gif:true` / `apng:true` write byte-identical
  artifacts to the CLI flags for the same recipe.
- **FR-4:** Durations are honored per frame: a declared `duration` is used
  exactly; a frame without one (frame 0 always) holds 100ms. GIF delays are
  centiseconds: round-to-nearest of ms/10, minimum 1cs. APNG delays are
  exact (`delay_num` = ms, `delay_den` = 1000). The recipe and its meta
  timeline are untouched.
- **FR-5:** Both formats loop forever by default (GIF NETSCAPE loop count 0;
  APNG `num_plays` 0).
- **FR-6:** Frame order is preserved; frames smaller than the maximum canvas
  are padded transparently (sheet precedent), for both formats.
- **FR-7:** A static recipe produces a valid one-frame GIF/APNG (uniform
  path with `--html`).
- **FR-8:** Output is deterministic: no timestamps, comments, or randomness;
  identical inputs produce byte-identical files.
- **FR-9:** Pixel fidelity: GIF pixels map through the recipe palette
  exactly, with transparency preserved via the reserved index; APNG reuses
  the existing `encodePng` frame bytes unchanged.
- **FR-10:** `docs/animation.md`, CLI `--help`, and MCP tool descriptions are
  updated in-track.

## Non-Functional Requirements

- **NFR-1:** No new dependencies — encoders are hand-written in
  `src/render/`, per the tech stack (no raster library).
- **NFR-2:** `pnpm verify` stays green; render outputs without the new flags
  are byte-unchanged.
- **NFR-3:** Encoding is linear in total pixels at benchmark sizes
  (256×256 × frames); no pathological blowup.

## Acceptance Criteria

- **AC-1:** Framed fixture with `--gif` exits 0 and writes a `GIF89a` whose
  parsed frame count and centisecond delays equal declared-or-100
  (cs-rounded) per frame.
- **AC-2:** `--apng` writes an APNG whose `acTL` frame count is correct,
  `num_plays` is 0, and `fcTL` delays are exact milliseconds.
- **AC-3:** MCP `gif`/`apng` outputs are byte-identical to CLI outputs for
  the same recipe.
- **AC-4:** A static recipe yields valid one-frame GIF and APNG outputs.
- **AC-5:** Loop extensions are present: GIF NETSCAPE loop 0; APNG
  `num_plays` 0.
- **AC-6:** Golden byte-identical reruns for both formats.
- **AC-7:** Existing golden suites pass without the new flags; combining
  `--gif` with `--html` writes both artifacts.
- **AC-8:** `docs/animation.md`, CLI help, and MCP descriptions mention the
  new flags/params.
- **AC-9:** Transparency and canvas-padding fixture verifies: transparent
  pixels stay transparent, undersized frames are padded (both formats).

## Edge Cases

- Palette plus transparency exceeding 256 GIF colors fails with a named
  `E_BAD_PARAM` (never silent color corruption).
- Declared durations under 10ms clamp to 1cs in GIF (APNG stays exact).
- Many frames: output size grows linearly; accepted, no cap this track.
- View/blockout/values/onion combinations mirror `--html` conflicts
  (rejected); `--export`/`--html` remain combinable.

## Dependencies

None. RM-2 (duration semantics, sibling-write pattern) is merged.

## Assumptions

- All frames share the recipe palette via one `SlotTable` (verified in the
  plan; union-with-cap fallback if a frame ever diverges).
- Sibling filenames derive from the PNG output path the same way as
  `--html` (`hero.png` → `hero.gif` / `hero.apng`).
