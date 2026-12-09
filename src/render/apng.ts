/**
 * Deterministic APNG builder.
 *
 * The animation is assembled from the source PNGs' own bytes: frame 0
 * contributes the IHDR and IDAT payloads as-is, later frames contribute
 * their concatenated IDAT payloads inside `fdAT` chunks. Delays are the
 * shared declared-or-100ms resolution written exactly (`delay_num` in
 * milliseconds over `delay_den` 1000); the animation loops forever
 * (`num_plays` 0). Sequence numbers increment across every `fcTL` and
 * `fdAT` chunk in file order, starting at 0. All frames must share frame
 * 0's dimensions; padding mismatched frames is the caller's job.
 */

import { PxError } from '../core/errors.js';
import { frameDurationMs } from './gif.js';
import { encodeChunk, PNG_SIGNATURE } from './png.js';

/** One frame: an encoded PNG plus an optional duration in milliseconds. */
export interface ApngFrame {
  png: Uint8Array;
  duration?: number;
}

function badParam(message: string): PxError {
  return new PxError('E_BAD_PARAM', message, 'Pass well-formed PNG frames of one size');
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

interface ParsedPng {
  width: number;
  height: number;
  ihdrData: Uint8Array;
  idatPayloads: Uint8Array[];
}

/** Minimal structural parse of one source PNG. */
function parsePng(png: Uint8Array, index: number): ParsedPng {
  if (png.length < PNG_SIGNATURE.length + 8) {
    throw badParam(`Frame ${index} is not a well-formed PNG`);
  }
  for (const [offset, byte] of PNG_SIGNATURE.entries()) {
    if (png[offset] !== byte) {
      throw badParam(`Frame ${index} does not start with the PNG signature`);
    }
  }
  let width = 0;
  let height = 0;
  let ihdrData: Uint8Array | undefined;
  const idatPayloads: Uint8Array[] = [];
  let offset = PNG_SIGNATURE.length;
  let chunkOrdinal = 0;
  while (offset < png.length) {
    if (offset + 12 > png.length) {
      throw badParam(`Frame ${index} has a truncated chunk`);
    }
    const length = readUint32BE(png, offset);
    const type = String.fromCharCode(
      png[offset + 4] ?? 0,
      png[offset + 5] ?? 0,
      png[offset + 6] ?? 0,
      png[offset + 7] ?? 0,
    );
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    if (dataEnd + 4 > png.length) {
      throw badParam(`Frame ${index} has a truncated ${type} chunk`);
    }
    const data = png.subarray(dataStart, dataEnd);
    if (chunkOrdinal === 0) {
      if (type !== 'IHDR' || length !== 13) {
        throw badParam(`Frame ${index} does not start with a 13-byte IHDR chunk`);
      }
      ihdrData = Uint8Array.from(data);
      width = readUint32BE(data, 0);
      height = readUint32BE(data, 4);
      if (width < 1 || height < 1) {
        throw badParam(`Frame ${index} declares dimensions ${width}x${height}`);
      }
    } else if (type === 'IDAT') {
      idatPayloads.push(Uint8Array.from(data));
    } else if (type === 'IHDR') {
      throw badParam(`Frame ${index} carries a second IHDR chunk`);
    }
    offset = dataEnd + 4;
    chunkOrdinal += 1;
    if (type === 'IEND') {
      break;
    }
  }
  if (ihdrData === undefined) {
    throw badParam(`Frame ${index} does not start with a 13-byte IHDR chunk`);
  }
  if (idatPayloads.length === 0) {
    throw badParam(`Frame ${index} carries no IDAT data`);
  }
  let idatLength = 0;
  for (const payload of idatPayloads) {
    idatLength += payload.length;
  }
  if (idatLength === 0) {
    throw badParam(`Frame ${index} carries no IDAT data`);
  }
  return { width, height, ihdrData, idatPayloads };
}

function fcTlChunk(
  sequence: number,
  width: number,
  height: number,
  durationMs: number,
): Uint8Array {
  const data = new Uint8Array(26);
  writeUint32BE(data, 0, sequence);
  writeUint32BE(data, 4, width);
  writeUint32BE(data, 8, height);
  // x_offset and y_offset stay 0: frames cover the whole canvas.
  // delay_num and delay_den are uint16: milliseconds over 1000, exact.
  data[20] = (durationMs >>> 8) & 0xff;
  data[21] = durationMs & 0xff;
  data[22] = 0x03;
  data[23] = 0xe8;
  // dispose_op 0 (none) and blend_op 0 (SOURCE) stay 0.
  return encodeChunk('fcTL', data);
}

/** Assemble PNG frames (one shared size) into a looping APNG. */
export function encodeApng(frames: readonly ApngFrame[]): Uint8Array {
  if (frames.length === 0) {
    throw badParam('An APNG needs at least one frame');
  }
  const parsed: ParsedPng[] = frames.map((frame, index) => {
    if (!frame.png || frame.png.length === 0) {
      throw badParam(`Frame ${index} carries no PNG bytes`);
    }
    return parsePng(frame.png, index);
  });
  const durationsMs: number[] = frames.map((frame, index) => {
    const durationMs = frameDurationMs(frame.duration, index);
    if (durationMs > 0xffff) {
      throw new PxError(
        'E_BAD_PARAM',
        `Frame ${index} declares a duration of ${durationMs}ms; APNG delays cap at 65535ms`,
        'Shorten the frame duration to at most 65535ms',
      );
    }
    return durationMs;
  });
  const first = parsed[0];
  if (first === undefined) {
    throw badParam('An APNG needs at least one frame');
  }
  for (const [index, frame] of parsed.entries()) {
    if (frame.width !== first.width || frame.height !== first.height) {
      throw badParam(
        `Frame ${index} is ${frame.width}x${frame.height}; all frames must match frame 0 at ${first.width}x${first.height}`,
      );
    }
  }

  const actlData = new Uint8Array(8);
  writeUint32BE(actlData, 0, frames.length);
  writeUint32BE(actlData, 4, 0);

  const parts: Uint8Array[] = [];
  parts.push(Uint8Array.from(PNG_SIGNATURE));
  parts.push(encodeChunk('IHDR', first.ihdrData));
  parts.push(encodeChunk('acTL', actlData));

  let sequence = 0;
  for (const [index, frame] of parsed.entries()) {
    const durationMs = durationsMs[index] ?? 100;
    parts.push(fcTlChunk(sequence, frame.width, frame.height, durationMs));
    sequence += 1;
    if (index === 0) {
      for (const payload of frame.idatPayloads) {
        parts.push(encodeChunk('IDAT', payload));
      }
    } else {
      const fdatData = new Uint8Array(4 + frame.idatPayloads.reduce((sum, p) => sum + p.length, 0));
      writeUint32BE(fdatData, 0, sequence);
      sequence += 1;
      let offset = 4;
      for (const payload of frame.idatPayloads) {
        fdatData.set(payload, offset);
        offset += payload.length;
      }
      parts.push(encodeChunk('fdAT', fdatData));
    }
  }
  parts.push(encodeChunk('IEND', new Uint8Array(0)));
  return concat(parts);
}
