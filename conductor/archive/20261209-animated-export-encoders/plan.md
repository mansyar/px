# Implementation Plan: GIF/APNG Animated Export

Base: `main` @ `7bd4782848017857da705590ffe1463f065fd9de` (integrate
`origin/main` first if it has advanced before implementation starts).

## Phase 1: Encoder Cores

**Goal:** Pure deterministic GIF89a and APNG builders in `src/render/`,
mirroring `preview.ts`'s input discipline (declared-or-100ms durations,
structural validation, no timestamps/randomness).

**Depends on:** None

**Covers:** FR-4, FR-5, FR-8, FR-9; AC-1, AC-2, AC-5, AC-6, AC-9 (builder level)

**Touches:**
- `src/render/gif.ts` (new)
- `src/render/apng.ts` (new)
- `test/render/gif.test.ts` (new)
- `test/render/apng.test.ts` (new)

**Verification:** `pnpm vitest run test/render/gif.test.ts test/render/apng.test.ts`

**Status:** verified

- [x] P1.T1 GIF encoder core — Covers FR-4 (GIF), FR-5 (GIF), FR-8, FR-9
  - [x] P1.T1.1 Frame input shape: slot indices + dimensions + optional duration per frame (mirrors `PreviewFrame`); durations resolved declared-or-100, frame 0 = 100
  - [x] P1.T1.2 Palette assembly via `SlotTable` (shared recipe palette — verify the color accessor; fallback union in order of first appearance; hard cap 256 including the reserved transparency index, else `E_BAD_PARAM`)
  - [x] P1.T1.3 GIF89a assembly: header/LSD/GCT, NETSCAPE loop-0 extension, per-frame GCE (delay = round(ms/10) centiseconds, min 1cs; transparent index) + image descriptor + LZW (minimum code size from palette bits)
  - [x] P1.T1.4 Pad undersized frames transparently to max canvas inside the builder (sheet precedent)
- [x] P1.T2 APNG builder core — Covers FR-4 (APNG), FR-5 (APNG), FR-8, FR-9
  - [x] P1.T2.1 Assemble from `encodePng` frame bytes: signature, `IHDR` + `acTL` (`num_frames`, `num_plays` 0), frame 0 `fcTL` (delay_num = ms, delay_den = 1000) + its `IDAT` chunks as-is
  - [x] P1.T2.2 Subsequent frames: `fcTL` + `fdAT` with correct sequence numbers, reusing exported `encodeChunk`/`crc32` from `src/render/png.ts`
  - [x] P1.T2.3 Shared duration resolution with GIF (declared-or-100); uniform-dimension assertion (padding happens in the write layer, P2)
- [x] P1.T3 Encoder unit tests — Covers AC-1, AC-2, AC-5, AC-6, AC-9 (builder level)
  - [x] P1.T3.1 GIF structural parse: signature, frame count, delays (declared, default-100, sub-10ms clamp), loop extension, transparency index
  - [x] P1.T3.2 GIF golden byte-identical fixture; >256-color `E_BAD_PARAM` case
  - [x] P1.T3.3 APNG structural parse: `acTL`/`fcTL`/`fdAT` order and sequence numbers, exact-ms delays, `num_plays` 0; frame 0 `decodePng` roundtrip
  - [x] P1.T3.4 APNG golden byte-identical fixture

## Phase 2: CLI + MCP Plumbing

**Goal:** `--gif`/`--apng` CLI flags and MCP `gif`/`apng` params write the
artifacts beside the PNG, mirroring `writePreview` (ungated writes,
`{out, bytes, sha256}` receipts, sibling-path derivation).

**Depends on:** Phase 1

**Covers:** FR-1, FR-2, FR-3, FR-6 (APNG side), FR-7; AC-1…AC-4, AC-7

**Touches:**
- `src/cli/args.ts`
- `src/cli/commands.ts`
- `src/cli/main.ts`
- `src/mcp/tools.ts`
- `test/integration/animated-export.test.ts` (new)
- `test/mcp/reachability.test.ts`

**Verification:** `pnpm vitest run test/integration/animated-export.test.ts test/mcp/reachability.test.ts`

**Status:** verified

- [x] P2.T1 CLI flags + writers — Covers FR-1, FR-2, FR-7
  - [x] P2.T1.1 `args.ts`: `--gif` / `--apng` boolean flags
  - [x] P2.T1.2 `commands.ts`: `gifPath`/`apngPath` + `writeGif`/`writeApng` mirroring `writePreview`; conflicts mirror `--html` (views/blockout/values/onion rejected; `--html`/`--export` combinable)
  - [x] P2.T1.3 APNG-side padding: pad flattened indices transparently to max canvas before rasterize (GIF builder pads itself)
  - [x] P2.T1.4 Static-recipe one-frame path for both formats
- [x] P2.T2 MCP parity — Covers FR-3
  - [x] P2.T2.1 `tools.ts`: `gif`/`apng` boolean params via `booleanFlag`, descriptions updated
- [x] P2.T3 Help text — `main.ts` usage lines for `--gif`/`--apng`
- [x] P2.T4 Integration tests — Covers AC-1…AC-4, AC-7
  - [x] P2.T4.1 CLI fixture: both flags, frame counts/delays, `--gif --html` combo writes both artifacts
  - [x] P2.T4.2 MCP byte parity vs CLI for gif and apng
  - [x] P2.T4.3 Static recipe one-frame outputs via CLI and MCP

## Phase 3: Documentation + Full Gate

**Goal:** Docs describe the new export surface; the full verify gate proves
non-flag bytes unchanged.

**Depends on:** Phase 2

**Covers:** FR-10, AC-8; NFR-1, NFR-2

**Touches:**
- `docs/animation.md`
- `conductor/tech-stack.md`

**Verification:** `pnpm verify`

**Status:** verified

- [x] P3.T1 Docs: `docs/animation.md` export section (`--gif`/`--apng`, loop and duration semantics, MCP params)
- [x] P3.T2 Dated `conductor/tech-stack.md` note + full `pnpm verify`
