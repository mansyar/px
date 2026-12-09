/**
 * Deterministic animated GIF (GIF89a) builder.
 *
 * Palette index 0 is reserved for transparency. Opaque slot colours follow
 * in `SlotTable.rgba` order, deduplicated by exact RGB (an opaque black
 * slot keeps its own entry even though it shares the reserved RGB, so it
 * stays distinguishable from transparency). Fully transparent slots and
 * `TRANSPARENT_SLOT` map to the reserved index. The global colour table
 * is padded to the next power of two (minimum size 2) with `0,0,0`.
 *
 * Frames smaller than the canvas (the maxima of the supplied frame
 * dimensions) are padded with the reserved index, anchored at the top
 * left. Delays resolve like the HTML preview: an absent duration is
 * {@link ANIMATED_DEFAULT_DURATION_MS}; the GIF delay is centiseconds,
 * `round(ms / 10)`, minimum 1cs.
 */

import { PxError } from '../core/errors.js';
import type { SlotTable } from '../core/palette.js';
import { TRANSPARENT_SLOT } from '../core/palette.js';

/** Declared-or-absent frame duration shared by the animated exporters. */
export const ANIMATED_DEFAULT_DURATION_MS = 100;

/** One frame of slot indices: row-major, length `width * height`. */
export interface GifFrame {
  indices: Int16Array;
  width: number;
  height: number;
  duration?: number;
}

/**
 * Resolve a frame duration like the preview: absent is the 100ms default
 * (frame 0 included), a declared duration must be a positive integer.
 */
export function frameDurationMs(duration: number | undefined, index: number): number {
  if (duration === undefined) {
    return ANIMATED_DEFAULT_DURATION_MS;
  }
  if (!Number.isInteger(duration) || duration < 1) {
    throw new PxError(
      'E_BAD_PARAM',
      `Frame ${index} declares a duration of ${duration}ms; durations must be positive integers`,
      'Omit the duration or declare a positive whole number of milliseconds',
    );
  }
  return duration;
}

function badParam(message: string): PxError {
  return new PxError('E_BAD_PARAM', message, 'Pass well-formed frames and a valid SlotTable');
}

function asciiBytes(text: string): Uint8Array {
  const bytes = new Uint8Array(text.length);
  for (let index = 0; index < text.length; index += 1) {
    bytes[index] = text.charCodeAt(index);
  }
  return bytes;
}

function uint16LE(value: number): Uint8Array {
  return new Uint8Array([value & 0xff, (value >>> 8) & 0xff]);
}

function concat(parts: readonly Uint8Array[]): Uint8Array {
  let total = 0;
  for (const part of parts) {
    total += part.length;
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

/** LSB-first bit packer for GIF variable-width codes. */
class BitWriter {
  private readonly bytes: number[] = [];
  private accumulator = 0;
  private bits = 0;

  write(code: number, size: number): void {
    this.accumulator |= code << this.bits;
    this.bits += size;
    while (this.bits >= 8) {
      this.bytes.push(this.accumulator & 0xff);
      this.accumulator >>>= 8;
      this.bits -= 8;
    }
  }

  finish(): Uint8Array {
    if (this.bits > 0) {
      this.bytes.push(this.accumulator & 0xff);
      this.accumulator = 0;
      this.bits = 0;
    }
    return Uint8Array.from(this.bytes);
  }
}

/**
 * GIF LZW compression of palette indices.
 *
 * The emitted code width is tracked by simulating the decoder: a decoder
 * lagging one entry behind the encoder widens its codes when its next
 * available entry reaches the current width's limit, and simulating that
 * state keeps every emitted code (the final prefix and EOI included) in
 * the width a conforming decoder reads it with. The dictionary holds at
 * most 4096 entries; a clear code resets it.
 */
function lzwEncode(indices: Uint8Array, minimumCodeSize: number): Uint8Array {
  const clearCode = 1 << minimumCodeSize;
  const eoiCode = clearCode + 1;
  const writer = new BitWriter();

  let dictionary = new Map<number, number>();
  let encoderNextCode = eoiCode + 1;
  // Simulated decoder state: width used for the next emitted code.
  let decoderNextCode = eoiCode + 1;
  let codeSize = minimumCodeSize + 1;
  let decoderHasPrevious = false;

  const emit = (code: number): void => {
    writer.write(code, codeSize);
    if (code === clearCode) {
      decoderNextCode = eoiCode + 1;
      codeSize = minimumCodeSize + 1;
      decoderHasPrevious = false;
    } else if (code === eoiCode) {
      return;
    } else if (!decoderHasPrevious) {
      decoderHasPrevious = true;
    } else {
      decoderNextCode += 1;
      if (decoderNextCode === 1 << codeSize && codeSize < 12) {
        codeSize += 1;
      }
    }
  };

  emit(clearCode);
  let prefix = indices[0] ?? 0;
  for (let position = 1; position < indices.length; position += 1) {
    const pixel = indices[position] ?? 0;
    const key = (prefix << 8) | pixel;
    const existing = dictionary.get(key);
    if (existing !== undefined) {
      prefix = existing;
      continue;
    }
    emit(prefix);
    if (encoderNextCode < 4096) {
      dictionary.set(key, encoderNextCode);
      encoderNextCode += 1;
    } else {
      emit(clearCode);
      dictionary = new Map<number, number>();
      encoderNextCode = eoiCode + 1;
    }
    prefix = pixel;
  }
  emit(prefix);
  emit(eoiCode);
  return writer.finish();
}

function splitIntoSubBlocks(data: Uint8Array): Uint8Array {
  const parts: Uint8Array[] = [];
  for (let offset = 0; offset < data.length; offset += 255) {
    const chunk = data.subarray(offset, Math.min(offset + 255, data.length));
    parts.push(new Uint8Array([chunk.length]), chunk);
  }
  parts.push(new Uint8Array([0]));
  return concat(parts);
}

/** Encode frames through one shared palette as a looping GIF89a. */
export function encodeGif(frames: readonly GifFrame[], slots: SlotTable): Uint8Array {
  if (frames.length === 0) {
    throw badParam('A GIF needs at least one frame');
  }

  let canvasWidth = 0;
  let canvasHeight = 0;
  const durationsMs: number[] = [];
  for (const [index, frame] of frames.entries()) {
    if (
      !Number.isInteger(frame.width) ||
      !Number.isInteger(frame.height) ||
      frame.width < 1 ||
      frame.height < 1
    ) {
      throw badParam(
        `Frame ${index} declares dimensions ${frame.width}x${frame.height}; dimensions must be positive integers`,
      );
    }
    if (frame.width > 0xffff || frame.height > 0xffff) {
      throw badParam(`Frame ${index} exceeds the GIF dimension limit of 65535`);
    }
    if (!frame.indices || frame.indices.length !== frame.width * frame.height) {
      throw badParam(
        `Frame ${index} carries ${frame.indices?.length ?? 0} indices for a ${frame.width}x${frame.height} frame`,
      );
    }
    durationsMs.push(frameDurationMs(frame.duration, index));
    if (frame.width > canvasWidth) {
      canvasWidth = frame.width;
    }
    if (frame.height > canvasHeight) {
      canvasHeight = frame.height;
    }
  }
  if (canvasWidth > 0xffff || canvasHeight > 0xffff) {
    throw badParam('The GIF canvas exceeds the GIF dimension limit of 65535');
  }

  // Palette: reserved transparency first, then opaque slot colours in
  // SlotTable order, deduplicated by exact RGB. Fully transparent slots
  // map to the reserved index and contribute no colour entry.
  const paletteRgb: [number, number, number][] = [[0, 0, 0]];
  const slotToPalette = new Int16Array(slots.rgba.length).fill(0);
  const byRgb = new Map<number, number>();
  for (const [slot, colour] of slots.rgba.entries()) {
    if (colour.a === 0) {
      slotToPalette[slot] = 0;
      continue;
    }
    const rgbKey = (colour.r << 16) | (colour.g << 8) | colour.b;
    const existing = byRgb.get(rgbKey);
    if (existing !== undefined) {
      slotToPalette[slot] = existing;
      continue;
    }
    const paletteIndex = paletteRgb.length;
    paletteRgb.push([colour.r, colour.g, colour.b]);
    byRgb.set(rgbKey, paletteIndex);
    slotToPalette[slot] = paletteIndex;
  }
  if (paletteRgb.length > 256) {
    throw badParam(
      `The palette needs ${paletteRgb.length} GIF entries including transparency; the limit is 256`,
    );
  }

  let gctSize = 2;
  while (gctSize < paletteRgb.length) {
    gctSize <<= 1;
  }
  let paletteBits = 1;
  while (1 << paletteBits < gctSize) {
    paletteBits += 1;
  }
  const minimumCodeSize = Math.max(2, paletteBits);

  const parts: Uint8Array[] = [];
  parts.push(asciiBytes('GIF89a'));
  // Logical screen descriptor: colour resolution 8 bits (0x70), no sort.
  parts.push(
    uint16LE(canvasWidth),
    uint16LE(canvasHeight),
    new Uint8Array([0x80 | 0x70 | (paletteBits - 1), 0, 0]),
  );
  const gct = new Uint8Array(gctSize * 3);
  for (const [paletteIndex, [r, g, b]] of paletteRgb.entries()) {
    gct[paletteIndex * 3] = r;
    gct[paletteIndex * 3 + 1] = g;
    gct[paletteIndex * 3 + 2] = b;
  }
  parts.push(gct);
  // NETSCAPE2.0 looping extension: loop count 0 (forever).
  parts.push(
    new Uint8Array([0x21, 0xff, 0x0b]),
    asciiBytes('NETSCAPE2.0'),
    new Uint8Array([0x03, 0x01, 0x00, 0x00, 0x00]),
  );

  for (const [index, frame] of frames.entries()) {
    const durationMs = durationsMs[index] ?? ANIMATED_DEFAULT_DURATION_MS;
    const delayCs = Math.max(1, Math.round(durationMs / 10));
    if (delayCs > 0xffff) {
      throw new PxError(
        'E_BAD_PARAM',
        `Frame ${index} declares a duration of ${durationMs}ms; GIF delays cap at 65535cs (655350ms)`,
        'Shorten the frame duration to at most 655350ms',
      );
    }
    // Rasterise onto the canvas: the reserved index pads the remainder.
    const raster = new Uint8Array(canvasWidth * canvasHeight);
    for (let y = 0; y < frame.height; y += 1) {
      for (let x = 0; x < frame.width; x += 1) {
        const slot = frame.indices[y * frame.width + x] ?? TRANSPARENT_SLOT;
        if (slot < TRANSPARENT_SLOT || slot >= slots.rgba.length) {
          throw badParam(
            `Frame ${index} references slot ${slot} outside the SlotTable of ${slots.rgba.length} slots`,
          );
        }
        raster[y * canvasWidth + x] = slot === TRANSPARENT_SLOT ? 0 : (slotToPalette[slot] ?? 0);
      }
    }
    // Graphic control extension: disposal 2 (restore to background, which is
    // the reserved transparent index 0) so a transparent or padded pixel in a
    // later frame never retains the previous frame's colour.
    parts.push(
      new Uint8Array([0x21, 0xf9, 0x04, 0x09]),
      uint16LE(delayCs),
      new Uint8Array([0x00, 0x00]),
    );
    // Image descriptor at the origin, full canvas, no local table.
    parts.push(
      new Uint8Array([0x2c]),
      uint16LE(0),
      uint16LE(0),
      uint16LE(canvasWidth),
      uint16LE(canvasHeight),
      new Uint8Array([0x00]),
    );
    parts.push(new Uint8Array([minimumCodeSize]));
    parts.push(splitIntoSubBlocks(lzwEncode(raster, minimumCodeSize)));
  }

  parts.push(new Uint8Array([0x3b]));
  return concat(parts);
}
