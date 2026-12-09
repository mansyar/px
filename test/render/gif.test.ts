/**
 * Structural tests for the GIF89a encoder core.
 *
 * The parser here is an independent reader: it walks the emitted bytes
 * (header, logical screen descriptor, global colour table, extensions,
 * image descriptors, LZW sub-blocks) and LZW-decodes every frame back to
 * palette indices, so pixel fidelity, padding and transparency are proved
 * from the bytes rather than from encoder internals.
 */

import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { PxError } from '../../src/core/errors.js';
import type { Rgba, SlotTable } from '../../src/core/palette.js';
import {
  ANIMATED_DEFAULT_DURATION_MS,
  encodeGif,
  frameDurationMs,
  type GifFrame,
} from '../../src/render/gif.js';

function rgba(r: number, g: number, b: number, a = 255): Rgba {
  return { r, g, b, a };
}

function slotTable(colours: readonly Rgba[]): SlotTable {
  return {
    names: colours.map((_colour, index) => `c.${index}`),
    rgba: [...colours],
    familyNames: [],
    families: [],
    resolve: () => undefined,
  };
}

const RED = rgba(255, 0, 0);
const GREEN = rgba(0, 255, 0);
const BLUE = rgba(0, 0, 255);
const BLACK = rgba(0, 0, 0);

function frame(
  indices: readonly number[],
  width: number,
  height: number,
  duration?: number,
): GifFrame {
  const gifFrame: GifFrame = {
    indices: Int16Array.from(indices),
    width,
    height,
  };
  if (duration !== undefined) {
    gifFrame.duration = duration;
  }
  return gifFrame;
}

function codeOf(error: unknown): string | undefined {
  return (error as PxError).code;
}

function thrownCode(run: () => unknown): string | undefined {
  let caught: unknown;
  try {
    run();
  } catch (error) {
    caught = error;
  }
  return codeOf(caught);
}

function sha256(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

interface ParsedGifFrame {
  delayCs: number;
  transparencyFlag: boolean;
  transparentIndex: number;
  disposal: number;
  left: number;
  top: number;
  width: number;
  height: number;
  descriptorPacked: number;
  minCodeSize: number;
  indices: number[];
}

interface ParsedGif {
  width: number;
  height: number;
  packed: number;
  backgroundIndex: number;
  aspectRatio: number;
  gct: Array<[number, number, number]>;
  loopCounts: number[];
  frames: ParsedGifFrame[];
}

function lzwDecode(minCodeSize: number, compressed: Uint8Array, expected: number): number[] {
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;
  let dictionary: Array<readonly number[] | null> = [];
  let codeSize = minCodeSize + 1;
  let nextCode = eoiCode + 1;
  let previous: readonly number[] | null = null;

  const reset = (): void => {
    dictionary = [];
    for (let index = 0; index < clearCode; index += 1) {
      dictionary.push([index]);
    }
    dictionary.push(null); // clear code occupy its slot, never an entry
    dictionary.push(null); // end-of-information code likewise
    codeSize = minCodeSize + 1;
    nextCode = eoiCode + 1;
    previous = null;
  };
  reset();

  let byteOffset = 0;
  let bitBuffer = 0;
  let bitCount = 0;
  const readCode = (): number => {
    while (bitCount < codeSize) {
      const byte = compressed[byteOffset];
      if (byte === undefined) {
        throw new Error('LZW stream ended before the end-of-information code');
      }
      byteOffset += 1;
      bitBuffer |= byte << bitCount;
      bitCount += 8;
    }
    const code = bitBuffer & ((1 << codeSize) - 1);
    bitBuffer >>= codeSize;
    bitCount -= codeSize;
    return code;
  };

  const output: number[] = [];
  for (;;) {
    const code = readCode();
    if (code === clearCode) {
      reset();
      continue;
    }
    if (code === eoiCode) {
      break;
    }
    let entry: readonly number[];
    const existing = dictionary[code];
    if (existing !== undefined && existing !== null) {
      entry = existing;
    } else if (code === nextCode && previous !== null) {
      entry = [...previous, previous[0] ?? 0];
    } else {
      throw new Error(`LZW code ${code} has no dictionary entry (next is ${nextCode})`);
    }
    output.push(...entry);
    if (previous !== null) {
      dictionary[nextCode] = [...previous, entry[0] ?? 0];
      nextCode += 1;
      if (nextCode === 1 << codeSize && codeSize < 12) {
        codeSize += 1;
      }
    }
    previous = entry;
    if (output.length > expected) {
      throw new Error(`LZW decoded past the expected ${expected} pixels`);
    }
  }
  return output;
}

let pendingGce:
  | { delayCs: number; transparencyFlag: boolean; transparentIndex: number; disposal: number }
  | undefined;

function parseGif(bytes: Uint8Array): ParsedGif {
  const header = String.fromCharCode(...bytes.subarray(0, 6));
  if (header !== 'GIF89a') {
    throw new Error(`expected GIF89a header, received ${header}`);
  }
  let offset = 6;
  const readByte = (): number => {
    const byte = bytes[offset];
    if (byte === undefined) {
      throw new Error('GIF ended unexpectedly');
    }
    offset += 1;
    return byte;
  };
  const readUint16LE = (): number => readByte() | (readByte() << 8);
  const width = readUint16LE();
  const height = readUint16LE();
  const packed = readByte();
  const backgroundIndex = readByte();
  const aspectRatio = readByte();
  const gct: Array<[number, number, number]> = [];
  if ((packed & 0x80) !== 0) {
    const gctSize = 1 << ((packed & 0x07) + 1);
    for (let index = 0; index < gctSize; index += 1) {
      gct.push([readByte(), readByte(), readByte()]);
    }
  }
  const loopCounts: number[] = [];
  const frames: ParsedGifFrame[] = [];
  pendingGce = undefined;
  for (;;) {
    const marker = readByte();
    if (marker === 0x3b) {
      break;
    }
    if (marker === 0x21) {
      const label = readByte();
      if (label === 0xf9) {
        const blockSize = readByte();
        if (blockSize !== 4) {
          throw new Error(`graphic control extension block size is ${blockSize}`);
        }
        const gcePacked = readByte();
        const delayCs = readUint16LE();
        const transparentIndex = readByte();
        const terminator = readByte();
        if (terminator !== 0) {
          throw new Error('graphic control extension is not terminated');
        }
        // A GCE precedes the image descriptor it applies to.
        pendingGce = {
          delayCs,
          transparencyFlag: (gcePacked & 0x01) !== 0,
          transparentIndex,
          disposal: (gcePacked >> 2) & 0x07,
        };
        continue;
      }
      if (label === 0xff) {
        const blockSize = readByte();
        const identifier = String.fromCharCode(...bytes.subarray(offset, offset + blockSize));
        offset += blockSize;
        // Skip sub-blocks, capturing the NETSCAPE loop count.
        for (;;) {
          const size = readByte();
          if (size === 0) {
            break;
          }
          const data = bytes.subarray(offset, offset + size);
          offset += size;
          if (identifier === 'NETSCAPE2.0' && size === 3 && data[0] === 1) {
            loopCounts.push((data[1] ?? 0) | ((data[2] ?? 0) << 8));
          }
        }
        continue;
      }
      throw new Error(`unexpected extension label 0x${label.toString(16)}`);
    }
    if (marker === 0x2c) {
      const left = readUint16LE();
      const top = readUint16LE();
      const imageWidth = readUint16LE();
      const imageHeight = readUint16LE();
      const descriptorPacked = readByte();
      if ((descriptorPacked & 0x80) !== 0) {
        const lctSize = 1 << ((descriptorPacked & 0x07) + 1);
        offset += lctSize * 3;
      }
      const minCodeSize = readByte();
      const compressedParts: number[] = [];
      for (;;) {
        const size = readByte();
        if (size === 0) {
          break;
        }
        for (let index = 0; index < size; index += 1) {
          compressedParts.push(readByte());
        }
      }
      const pending = pendingGce;
      pendingGce = undefined;
      frames.push({
        delayCs: pending?.delayCs ?? -1,
        transparencyFlag: pending?.transparencyFlag ?? false,
        transparentIndex: pending?.transparentIndex ?? -1,
        disposal: pending?.disposal ?? -1,
        left,
        top,
        width: imageWidth,
        height: imageHeight,
        descriptorPacked,
        minCodeSize,
        indices: lzwDecode(minCodeSize, Uint8Array.from(compressedParts), imageWidth * imageHeight),
      });
      continue;
    }
    throw new Error(`unexpected GIF block marker 0x${marker.toString(16)} at ${offset - 1}`);
  }
  if (offset !== bytes.length) {
    throw new Error(`trailing bytes after the GIF trailer: ${bytes.length - offset}`);
  }
  return { width, height, packed, backgroundIndex, aspectRatio, gct, loopCounts, frames };
}

const rgbSlots = slotTable([RED, GREEN, BLUE]);

describe('GIF encoder core', () => {
  it('exports the shared 100ms default duration', () => {
    expect(ANIMATED_DEFAULT_DURATION_MS).toBe(100);
    expect(frameDurationMs(undefined, 0)).toBe(100);
    expect(frameDurationMs(undefined, 3)).toBe(100);
    expect(frameDurationMs(250, 1)).toBe(250);
  });

  it('writes header, LSD, GCT, loop extension and per-frame delays (AC-1, AC-5)', () => {
    const bytes = encodeGif(
      [
        frame([0, 1, -1, 0], 2, 2),
        frame([1, 2, 2, 1], 2, 2, 250),
        frame([2, -1, -1, 2], 2, 2, 1),
        frame([0, 0, 0, 0], 2, 2, 15),
        frame([1, 1, 1, 1], 2, 2, 5),
      ],
      rgbSlots,
    );
    expect(String.fromCharCode(...bytes.subarray(0, 6))).toBe('GIF89a');
    const parsed = parseGif(bytes);
    expect(parsed.width).toBe(2);
    expect(parsed.height).toBe(2);
    // Reserved index 0, then slot colours in SlotTable order.
    expect(parsed.gct).toEqual([
      [0, 0, 0],
      [255, 0, 0],
      [0, 255, 0],
      [0, 0, 255],
    ]);
    // LSD packed low bits must match the actual (4-entry) GCT size.
    expect((parsed.packed & 0x80) !== 0).toBe(true);
    expect(1 << ((parsed.packed & 0x07) + 1)).toBe(parsed.gct.length);
    expect(parsed.loopCounts).toEqual([0]);
    expect(parsed.frames).toHaveLength(5);
    // Declared-or-100ms, centiseconds rounded with a 1cs floor:
    // 100ms -> 10, 250ms -> 25, 1ms -> 1 (clamped), 15ms -> 2, 5ms -> 1.
    expect(parsed.frames.map((entry) => entry.delayCs)).toEqual([10, 25, 1, 2, 1]);
    for (const entry of parsed.frames) {
      expect(entry.transparencyFlag).toBe(true);
      expect(entry.transparentIndex).toBe(0);
      expect(entry.disposal).toBe(2);
      expect(entry.left).toBe(0);
      expect(entry.top).toBe(0);
      expect(entry.width).toBe(2);
      expect(entry.height).toBe(2);
      expect(entry.descriptorPacked).toBe(0);
    }
    // Slot order maps to palette order 1..3, transparency to reserved 0.
    expect(parsed.frames[0]?.indices).toEqual([1, 2, 0, 1]);
    expect(parsed.frames[1]?.indices).toEqual([2, 3, 3, 2]);
  });

  it('maps opaque black to its own entry, distinct from the reserved index (FR-9)', () => {
    const slots = slotTable([BLACK, rgba(9, 9, 9, 0)]);
    const bytes = encodeGif([frame([-1, 0, 1, 0], 2, 2)], slots);
    const parsed = parseGif(bytes);
    // Reserved (0,0,0) plus the opaque black entry (0,0,0): same RGB,
    // different indices, and the fully transparent slot joins the reserved.
    expect(parsed.gct).toEqual([
      [0, 0, 0],
      [0, 0, 0],
    ]);
    expect(parsed.frames[0]?.indices).toEqual([0, 1, 0, 1]);
    expect(parsed.frames[0]?.transparentIndex).toBe(0);
  });

  it('deduplicates identical RGB slots to one palette entry', () => {
    const slots = slotTable([RED, rgba(255, 0, 0), GREEN]);
    const parsed = parseGif(encodeGif([frame([0, 1, 2, -1], 2, 2)], slots));
    expect(parsed.gct).toEqual([
      [0, 0, 0],
      [255, 0, 0],
      [0, 255, 0],
      [0, 0, 0],
    ]);
    expect(parsed.frames[0]?.indices).toEqual([1, 1, 2, 0]);
  });

  it('sizes and pads the GCT from the entry count and sets the LZW minimum code size', () => {
    // One opaque colour: reserved + 1 = 2 entries, GCT size 2, min code 2.
    const one = parseGif(encodeGif([frame([0, -1], 2, 1)], slotTable([RED])));
    expect(one.gct).toHaveLength(2);
    expect(one.frames[0]?.minCodeSize).toBe(2);
    // Five opaque colours: reserved + 5 = 6 entries, padded to 8, min code 3.
    const fiveColours = [RED, GREEN, BLUE, rgba(1, 2, 3), rgba(4, 5, 6)];
    const five = parseGif(encodeGif([frame([0, 4, -1, 2], 2, 2)], slotTable(fiveColours)));
    expect(five.gct).toHaveLength(8);
    expect(five.gct[6]).toEqual([0, 0, 0]);
    expect(five.gct[7]).toEqual([0, 0, 0]);
    expect(five.frames[0]?.minCodeSize).toBe(3);
    expect(five.frames[0]?.indices).toEqual([1, 5, 0, 3]);
  });

  it('pads undersized frames transparently to the maximum canvas (AC-9)', () => {
    const bytes = encodeGif(
      [frame([0, 1, 2, -1, 0, 1], 3, 2), frame([2], 1, 1), frame([1, 2], 2, 1)],
      rgbSlots,
    );
    const parsed = parseGif(bytes);
    expect(parsed.width).toBe(3);
    expect(parsed.height).toBe(2);
    for (const entry of parsed.frames) {
      expect(entry.width).toBe(3);
      expect(entry.height).toBe(2);
    }
    expect(parsed.frames[1]?.indices).toEqual([3, 0, 0, 0, 0, 0]);
    expect(parsed.frames[2]?.indices).toEqual([2, 3, 0, 0, 0, 0]);
  });

  it('takes the canvas width and height maxima independently', () => {
    const parsed = parseGif(
      encodeGif([frame([0, 1, 2, 0], 4, 1), frame([1, -1, 2], 1, 3)], rgbSlots),
    );
    expect(parsed.width).toBe(4);
    expect(parsed.height).toBe(3);
    expect(parsed.frames[1]?.indices).toEqual([2, 0, 0, 0, 0, 0, 0, 0, 3, 0, 0, 0]);
  });

  it('LZW-decodes a large pseudo-random frame back to the exact indices (FR-9)', () => {
    const colours: Rgba[] = [];
    for (let index = 0; index < 64; index += 1) {
      colours.push(rgba(index, (index * 3) % 256, (index * 7) % 256));
    }
    const slots = slotTable(colours);
    let state = 0x02f6e2b1;
    const next = (): number => {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state;
    };
    const width = 128;
    const height = 128;
    const expected: number[] = [];
    const indices: number[] = [];
    for (let index = 0; index < width * height; index += 1) {
      const slot = next() % 64;
      indices.push(slot);
      expected.push(slot + 1); // palette index = slot + reserved
    }
    const parsed = parseGif(encodeGif([frame(indices, width, height)], slots));
    expect(parsed.frames[0]?.indices).toEqual(expected);
  });

  it('LZW-decodes a solid frame (long runs) back to the exact indices', () => {
    const parsed = parseGif(
      encodeGif([frame(new Array<number>(64 * 64).fill(2), 64, 64)], rgbSlots),
    );
    expect(parsed.frames[0]?.indices).toEqual(new Array<number>(64 * 64).fill(3));
  });

  it('accepts exactly 255 opaque colours plus the reserved index', () => {
    const colours: Rgba[] = [];
    for (let index = 0; index < 255; index += 1) {
      colours.push(rgba(index, 0, 0));
    }
    const parsed = parseGif(encodeGif([frame([254, 0, -1, 100], 2, 2)], slotTable(colours)));
    expect(parsed.gct).toHaveLength(256);
    expect(parsed.frames[0]?.minCodeSize).toBe(8);
    expect(parsed.frames[0]?.indices).toEqual([255, 1, 0, 101]);
  });

  it('rejects a palette whose entries plus the reserved index exceed 256', () => {
    const colours: Rgba[] = [];
    for (let index = 0; index < 256; index += 1) {
      colours.push(rgba(index, 0, 0));
    }
    expect(thrownCode(() => encodeGif([frame([0, 1], 2, 1)], slotTable(colours)))).toBe(
      'E_BAD_PARAM',
    );
  });

  it('rejects empty frames, bad dimensions, length mismatches and bad slots', () => {
    expect(thrownCode(() => encodeGif([], rgbSlots))).toBe('E_BAD_PARAM');
    expect(thrownCode(() => encodeGif([frame([], 0, 2)], rgbSlots))).toBe('E_BAD_PARAM');
    expect(thrownCode(() => encodeGif([frame([0, 1], 2, 0)], rgbSlots))).toBe('E_BAD_PARAM');
    expect(thrownCode(() => encodeGif([frame([0, 1, 2], 1.5, 2)], rgbSlots))).toBe('E_BAD_PARAM');
    expect(thrownCode(() => encodeGif([frame([0, 1], 2, 2)], rgbSlots))).toBe('E_BAD_PARAM');
    expect(thrownCode(() => encodeGif([frame([3, 0], 2, 1)], rgbSlots))).toBe('E_BAD_PARAM');
    expect(thrownCode(() => encodeGif([frame([-2, 0], 2, 1)], rgbSlots))).toBe('E_BAD_PARAM');
  });

  it('rejects durations that are not positive integers', () => {
    for (const duration of [0, -5, 1.5, Number.NaN]) {
      expect(thrownCode(() => encodeGif([frame([0], 1, 1, duration)], rgbSlots))).toBe(
        'E_BAD_PARAM',
      );
      expect(thrownCode(() => frameDurationMs(duration, 0))).toBe('E_BAD_PARAM');
    }
  });

  it('restores to the transparent background after each frame so later frames cannot ghost (F1)', () => {
    const bytes = encodeGif([frame([0, 1, 2, -1], 2, 2), frame([-1, -1, 1, -1], 2, 2)], rgbSlots);
    const parsed = parseGif(bytes);
    // Simulate a disposal-2 compositor: draw non-transparent pixels, display,
    // then clear the frame rect to the background (the transparent index).
    const background = parsed.backgroundIndex;
    let canvas = (parsed.frames[0]?.indices ?? []).map(() => background);
    const displayed: number[][] = [];
    for (const entry of parsed.frames) {
      expect(entry.disposal).toBe(2);
      canvas = canvas.map((pixel, index) =>
        entry.indices[index] === entry.transparentIndex ? pixel : (entry.indices[index] ?? pixel),
      );
      displayed.push([...canvas]);
      canvas = canvas.map(() => background);
    }
    // Frame 1 leaves pixel 0 transparent: under disposal 2 it shows the
    // background, never frame 0's colour at that pixel.
    expect(displayed[1]?.[0]).toBe(background);
    expect(displayed[1]?.[2]).toBe(parsed.frames[1]?.indices[2]);
  });

  it('caps delays at 65535cs and rejects longer durations (F3)', () => {
    const ok = parseGif(encodeGif([frame([0], 1, 1, 655350)], rgbSlots));
    expect(ok.frames[0]?.delayCs).toBe(65535);
    expect(thrownCode(() => encodeGif([frame([0], 1, 1, 700000)], rgbSlots))).toBe('E_BAD_PARAM');
  });

  it('builds a valid one-frame GIF for a static input', () => {
    const parsed = parseGif(encodeGif([frame([1, -1], 2, 1)], rgbSlots));
    expect(parsed.frames).toHaveLength(1);
    expect(parsed.frames[0]?.delayCs).toBe(10);
    expect(parsed.loopCounts).toEqual([0]);
  });

  it('matches the pinned golden bytes for a fixed fixture (AC-6)', () => {
    const bytes = encodeGif(
      [frame([0, 1, -1, 2], 2, 2), frame([2, 1, 0, -1], 2, 2, 250)],
      rgbSlots,
    );
    expect(sha256(bytes)).toBe('eb19cb873a52c137280e03fbbec49d062ccaba61e953081c783335b639c344c3');
    expect(bytes[bytes.length - 1]).toBe(0x3b);
  });

  it('is byte-identical for identical inputs (FR-8)', () => {
    const build = (): Uint8Array =>
      encodeGif([frame([0, 1, -1, 2], 2, 2), frame([2, -1, 0, 1], 2, 2, 33)], rgbSlots);
    const first = build();
    const second = build();
    expect(second).toEqual(first);
    expect(sha256(second)).toBe(sha256(first));
  });
});
