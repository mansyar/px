/**
 * Structural tests for the APNG builder core.
 *
 * The parser here is an independent reader: it walks the PNG/APNG chunks,
 * verifies every chunk CRC, and reads acTL/fcTL/fdAT fields directly from
 * the bytes. Frame 0 must additionally round-trip through `decodePng`.
 */

import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { PxError } from '../../src/core/errors.js';
import { encodeApng } from '../../src/render/apng.js';
import { ANIMATED_DEFAULT_DURATION_MS, frameDurationMs } from '../../src/render/gif.js';
import { crc32, decodePng, encodeChunk, encodePng, PNG_SIGNATURE } from '../../src/render/png.js';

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

interface ParsedChunk {
  type: string;
  data: Uint8Array;
  raw: Uint8Array;
}

function readUint32BE(bytes: Uint8Array, offset: number): number {
  return (
    (((bytes[offset] ?? 0) << 24) |
      ((bytes[offset + 1] ?? 0) << 16) |
      ((bytes[offset + 2] ?? 0) << 8) |
      (bytes[offset + 3] ?? 0)) >>>
    0
  );
}

function writeUint32BE(target: Uint8Array, offset: number, value: number): void {
  target[offset] = (value >>> 24) & 0xff;
  target[offset + 1] = (value >>> 16) & 0xff;
  target[offset + 2] = (value >>> 8) & 0xff;
  target[offset + 3] = value & 0xff;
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

function parsePngChunks(bytes: Uint8Array): ParsedChunk[] {
  expect(bytes.length).toBeGreaterThanOrEqual(PNG_SIGNATURE.length);
  for (const [index, byte] of PNG_SIGNATURE.entries()) {
    expect(bytes[index]).toBe(byte);
  }
  const chunks: ParsedChunk[] = [];
  let offset = PNG_SIGNATURE.length;
  while (offset < bytes.length) {
    if (offset + 12 > bytes.length) {
      throw new Error(`chunk header at ${offset} is truncated`);
    }
    const length = readUint32BE(bytes, offset);
    const type = String.fromCharCode(
      bytes[offset + 4] ?? 0,
      bytes[offset + 5] ?? 0,
      bytes[offset + 6] ?? 0,
      bytes[offset + 7] ?? 0,
    );
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    if (dataEnd + 4 > bytes.length) {
      throw new Error(`the ${type} chunk is truncated`);
    }
    const crcInput = concat([
      Uint8Array.from(type, (char) => char.charCodeAt(0)),
      bytes.subarray(dataStart, dataEnd),
    ]);
    expect(readUint32BE(bytes, dataEnd)).toBe(crc32(crcInput));
    chunks.push({
      type,
      data: bytes.slice(dataStart, dataEnd),
      raw: bytes.slice(offset, dataEnd + 4),
    });
    offset = dataEnd + 4;
    if (type === 'IEND') {
      break;
    }
  }
  expect(offset).toBe(bytes.length);
  return chunks;
}

function idatPayloads(png: Uint8Array): Uint8Array[] {
  return parsePngChunks(png)
    .filter((chunk) => chunk.type === 'IDAT')
    .map((chunk) => chunk.data);
}

function rgbaSolid(width: number, height: number, r: number, g: number, b: number): Uint8Array {
  const rgba = new Uint8Array(width * height * 4);
  for (let index = 0; index < width * height; index += 1) {
    rgba[index * 4] = r;
    rgba[index * 4 + 1] = g;
    rgba[index * 4 + 2] = b;
    rgba[index * 4 + 3] = 255;
  }
  return rgba;
}

function pngSolid(width: number, height: number, r: number, g: number, b: number): Uint8Array {
  return encodePng(width, height, rgbaSolid(width, height, r, g, b));
}

interface ParsedFcTl {
  sequence: number;
  width: number;
  height: number;
  xOffset: number;
  yOffset: number;
  delayNum: number;
  delayDen: number;
  disposeOp: number;
  blendOp: number;
}

function parseFcTl(data: Uint8Array): ParsedFcTl {
  expect(data.length).toBe(26);
  return {
    sequence: readUint32BE(data, 0),
    width: readUint32BE(data, 4),
    height: readUint32BE(data, 8),
    xOffset: readUint32BE(data, 12),
    yOffset: readUint32BE(data, 16),
    delayNum: ((data[20] ?? 0) << 8) | (data[21] ?? 0),
    delayDen: ((data[22] ?? 0) << 8) | (data[23] ?? 0),
    disposeOp: data[24] ?? -1,
    blendOp: data[25] ?? -1,
  };
}

describe('APNG builder core', () => {
  it('shares the 100ms declared-or-absent duration resolution with GIF', () => {
    expect(ANIMATED_DEFAULT_DURATION_MS).toBe(100);
    expect(frameDurationMs(undefined, 0)).toBe(100);
    for (const duration of [0, -1, 2.5, Number.NaN]) {
      expect(thrownCode(() => frameDurationMs(duration, 2))).toBe('E_BAD_PARAM');
    }
  });

  it('assembles IHDR, acTL, fcTL/IDAT, fcTL/fdAT frames in order (AC-2, AC-5)', () => {
    const frames = [
      { png: pngSolid(2, 2, 255, 0, 0) },
      { png: pngSolid(2, 2, 0, 255, 0), duration: 250 },
      { png: pngSolid(2, 2, 0, 0, 255), duration: 1 },
    ];
    const bytes = encodeApng(frames);
    const chunks = parsePngChunks(bytes);
    expect(chunks.map((chunk) => chunk.type)).toEqual([
      'IHDR',
      'acTL',
      'fcTL',
      'IDAT',
      'fcTL',
      'fdAT',
      'fcTL',
      'fdAT',
      'IEND',
    ]);
    const ihdr = chunks[0]?.data;
    expect(ihdr).toHaveLength(13);
    expect(readUint32BE(ihdr ?? new Uint8Array(0), 0)).toBe(2);
    expect(readUint32BE(ihdr ?? new Uint8Array(0), 4)).toBe(2);
    // Frame 0's IHDR is carried as-is.
    expect(ihdr).toEqual(parsePngChunks(frames[0]?.png ?? new Uint8Array(0))[0]?.data);

    const actl = chunks[1]?.data;
    expect(actl).toHaveLength(8);
    expect(readUint32BE(actl ?? new Uint8Array(0), 0)).toBe(3);
    expect(readUint32BE(actl ?? new Uint8Array(0), 4)).toBe(0);

    const fcTls = chunks
      .filter((chunk) => chunk.type === 'fcTL')
      .map((chunk) => parseFcTl(chunk.data));
    expect(fcTls).toHaveLength(3);
    // Declared-or-100, exact milliseconds: 100/1000, 250/1000, 1/1000.
    expect(fcTls.map((frame) => [frame.delayNum, frame.delayDen])).toEqual([
      [100, 1000],
      [250, 1000],
      [1, 1000],
    ]);
    for (const frame of fcTls) {
      expect(frame.width).toBe(2);
      expect(frame.height).toBe(2);
      expect(frame.xOffset).toBe(0);
      expect(frame.yOffset).toBe(0);
      expect(frame.disposeOp).toBe(0);
      expect(frame.blendOp).toBe(0);
    }

    // Sequence numbers run across fcTL and fdAT chunks in file order.
    const sequences: number[] = [];
    for (const chunk of chunks) {
      if (chunk.type === 'fcTL') {
        sequences.push(parseFcTl(chunk.data).sequence);
      } else if (chunk.type === 'fdAT') {
        sequences.push(readUint32BE(chunk.data, 0));
      }
    }
    expect(sequences).toEqual([0, 1, 2, 3, 4]);

    // Frame 0 IDAT payload is the source payload; later fdAT payloads
    // (after their sequence prefix) are the concatenated source payloads.
    expect(chunks[3]?.data).toEqual(idatPayloads(frames[0]?.png ?? new Uint8Array(0))[0]);
    const fdats = chunks.filter((chunk) => chunk.type === 'fdAT');
    fdats.forEach((chunk, index) => {
      expect(chunk.data.subarray(4)).toEqual(
        idatPayloads(frames[index + 1]?.png ?? new Uint8Array(0))[0],
      );
    });
    expect(chunks[chunks.length - 1]?.data).toHaveLength(0);
  });

  it('round-trips frame 0 through decodePng unchanged (FR-9)', () => {
    const rgba = rgbaSolid(3, 2, 12, 34, 56);
    const bytes = encodeApng([
      { png: encodePng(3, 2, rgba) },
      { png: pngSolid(3, 2, 200, 100, 50), duration: 40 },
    ]);
    const decoded = decodePng(bytes);
    expect(decoded.width).toBe(3);
    expect(decoded.height).toBe(2);
    expect(decoded.rgba).toEqual(rgba);
  });

  it('retains transparent pixels in frame 0 and later fdAT frames (F2)', () => {
    const first = new Uint8Array([255, 0, 0, 255, 0, 0, 0, 0]);
    const second = new Uint8Array([0, 0, 0, 0, 0, 255, 0, 255]);
    const bytes = encodeApng([
      { png: encodePng(2, 1, first) },
      { png: encodePng(2, 1, second), duration: 50 },
    ]);
    expect(decodePng(bytes).rgba).toEqual(first);
    const chunks = parsePngChunks(bytes);
    const ihdr = chunks.find((chunk) => chunk.type === 'IHDR');
    const fdat = chunks.find((chunk) => chunk.type === 'fdAT');
    if (ihdr === undefined || fdat === undefined) {
      throw new Error('expected IHDR and fdAT chunks in the APNG');
    }
    const rebuilt = concat([
      PNG_SIGNATURE,
      encodeChunk('IHDR', ihdr.data),
      encodeChunk('IDAT', fdat.data.subarray(4)),
      encodeChunk('IEND', new Uint8Array(0)),
    ]);
    expect(decodePng(rebuilt).rgba).toEqual(second);
  });

  it('caps exact-ms delays at 65535 and rejects longer durations (F3)', () => {
    const bytes = encodeApng([{ png: pngSolid(1, 1, 1, 1, 1), duration: 65535 }]);
    const fctls = parsePngChunks(bytes)
      .filter((chunk) => chunk.type === 'fcTL')
      .map((chunk) => parseFcTl(chunk.data));
    expect(fctls.map((frame) => [frame.delayNum, frame.delayDen])).toEqual([[65535, 1000]]);
    expect(thrownCode(() => encodeApng([{ png: pngSolid(1, 1, 1, 1, 1), duration: 65536 }]))).toBe(
      'E_BAD_PARAM',
    );
  });

  it('keeps exact millisecond delays for extreme declared durations', () => {
    const bytes = encodeApng([
      { png: pngSolid(1, 1, 1, 1, 1) },
      { png: pngSolid(1, 1, 2, 2, 2), duration: 15 },
      { png: pngSolid(1, 1, 3, 3, 3), duration: 60000 },
    ]);
    const fcTls = parsePngChunks(bytes)
      .filter((chunk) => chunk.type === 'fcTL')
      .map((chunk) => parseFcTl(chunk.data));
    expect(fcTls.map((frame) => frame.delayNum)).toEqual([100, 15, 60000]);
    expect(fcTls.every((frame) => frame.delayDen === 1000)).toBe(true);
  });

  it('preserves multiple IDAT payloads: frame 0 chunks, later frames concatenated', () => {
    const makeSplitPng = (r: number, g: number, b: number): Uint8Array => {
      const source = parsePngChunks(pngSolid(2, 1, r, g, b));
      const ihdr = source[0]?.data ?? new Uint8Array(0);
      const payload = source[1]?.data ?? new Uint8Array(0);
      const half = Math.floor(payload.length / 2);
      return concat([
        PNG_SIGNATURE,
        encodeChunk('IHDR', ihdr),
        encodeChunk('IDAT', payload.subarray(0, half)),
        encodeChunk('IDAT', payload.subarray(half)),
        encodeChunk('IEND', new Uint8Array(0)),
      ]);
    };
    const first = makeSplitPng(255, 0, 0);
    const second = makeSplitPng(0, 255, 0);
    const bytes = encodeApng([{ png: first }, { png: second, duration: 33 }]);
    const chunks = parsePngChunks(bytes);
    expect(chunks.map((chunk) => chunk.type)).toEqual([
      'IHDR',
      'acTL',
      'fcTL',
      'IDAT',
      'IDAT',
      'fcTL',
      'fdAT',
      'IEND',
    ]);
    expect(chunks[3]?.data).toEqual(idatPayloads(first)[0]);
    expect(chunks[4]?.data).toEqual(idatPayloads(first)[1]);
    const fdat = chunks[6]?.data ?? new Uint8Array(0);
    expect(fdat.subarray(4)).toEqual(concat(idatPayloads(second)));
    expect(decodePng(bytes).rgba).toEqual(rgbaSolid(2, 1, 255, 0, 0));
  });

  it('builds a valid one-frame APNG for a static input', () => {
    const bytes = encodeApng([{ png: pngSolid(2, 2, 7, 8, 9) }]);
    const chunks = parsePngChunks(bytes);
    expect(chunks.map((chunk) => chunk.type)).toEqual(['IHDR', 'acTL', 'fcTL', 'IDAT', 'IEND']);
    expect(readUint32BE(chunks[1]?.data ?? new Uint8Array(0), 0)).toBe(1);
    expect(readUint32BE(chunks[1]?.data ?? new Uint8Array(0), 4)).toBe(0);
    expect(parseFcTl(chunks[2]?.data ?? new Uint8Array(0))).toMatchObject({
      sequence: 0,
      delayNum: 100,
      delayDen: 1000,
    });
  });

  it('rejects mismatched frame dimensions', () => {
    expect(
      thrownCode(() =>
        encodeApng([{ png: pngSolid(2, 2, 1, 1, 1) }, { png: pngSolid(3, 2, 2, 2, 2) }]),
      ),
    ).toBe('E_BAD_PARAM');
    expect(
      thrownCode(() =>
        encodeApng([{ png: pngSolid(2, 2, 1, 1, 1) }, { png: pngSolid(2, 3, 2, 2, 2) }]),
      ),
    ).toBe('E_BAD_PARAM');
  });

  it('rejects empty lists, empty PNGs and structurally bad PNG bytes', () => {
    expect(thrownCode(() => encodeApng([]))).toBe('E_BAD_PARAM');
    expect(thrownCode(() => encodeApng([{ png: new Uint8Array(0) }]))).toBe('E_BAD_PARAM');

    const good = pngSolid(2, 1, 3, 4, 5);
    const badSignature = Uint8Array.from(good);
    badSignature[0] = 0;
    expect(thrownCode(() => encodeApng([{ png: badSignature }]))).toBe('E_BAD_PARAM');

    const truncated = good.subarray(0, good.length - 6);
    expect(thrownCode(() => encodeApng([{ png: truncated }]))).toBe('E_BAD_PARAM');

    const goodChunks = parsePngChunks(good);
    const noIhdr = concat([
      PNG_SIGNATURE,
      encodeChunk('IDAT', goodChunks[1]?.data ?? new Uint8Array(0)),
      encodeChunk('IEND', new Uint8Array(0)),
    ]);
    expect(thrownCode(() => encodeApng([{ png: noIhdr }]))).toBe('E_BAD_PARAM');

    const noIdat = concat([
      PNG_SIGNATURE,
      encodeChunk('IHDR', goodChunks[0]?.data ?? new Uint8Array(0)),
      encodeChunk('IEND', new Uint8Array(0)),
    ]);
    expect(thrownCode(() => encodeApng([{ png: noIdat }]))).toBe('E_BAD_PARAM');
  });

  it('rejects durations that are not positive integers', () => {
    for (const duration of [0, -5, 1.5, Number.NaN]) {
      expect(thrownCode(() => encodeApng([{ png: pngSolid(1, 1, 1, 1, 1), duration }]))).toBe(
        'E_BAD_PARAM',
      );
    }
  });

  it('matches the pinned golden bytes for a fixed fixture (AC-6)', () => {
    const bytes = encodeApng([
      { png: pngSolid(2, 1, 255, 0, 0) },
      { png: pngSolid(2, 1, 0, 255, 0), duration: 250 },
    ]);
    expect(sha256(bytes)).toBe('3c537af23c8da2423ee0db5cae0ad88a79ab7edd387d19eeb62abe1034815885');
  });

  it('is byte-identical for identical inputs (FR-8)', () => {
    const build = (): Uint8Array =>
      encodeApng([
        { png: pngSolid(2, 1, 255, 0, 0) },
        { png: pngSolid(2, 1, 0, 0, 255), duration: 17 },
      ]);
    const first = build();
    const second = build();
    expect(second).toEqual(first);
    expect(sha256(second)).toBe(sha256(first));
    // A fresh Uint8Array wrapping the same bytes yields the same APNG.
    const wrapped = encodeApng([
      { png: Uint8Array.from(pngSolid(2, 1, 255, 0, 0)) },
      { png: Uint8Array.from(pngSolid(2, 1, 0, 0, 255)), duration: 17 },
    ]);
    expect(wrapped).toEqual(first);
  });

  it('writes uint32BE sequence and dimension fields big-endian', () => {
    const scratch = new Uint8Array(4);
    writeUint32BE(scratch, 0, 0x01020304);
    expect([...scratch]).toEqual([1, 2, 3, 4]);
  });
});
