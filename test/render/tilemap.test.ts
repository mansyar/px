/**
 * Explicit tilemap baking (Phase 2): tile sprites are cut once from the base
 * drawn layers, stamped as a bottom `tilemap` layer, and stay identical in
 * every frame while drawn pixels composite above them. Recipes without a
 * tilemap compile exactly as before.
 *
 * Fixture: 16x16 canvas, 8x8 tiles, tileset [grass, stone]. Sorted palette
 * families give grass.t0=0, grass.t1=1, stone.t0=2, stone.t1=3; sorted part
 * names give grass owner 0, stone owner 1. The base layer draws the grass
 * prototype top-left and the stone prototype top-right, plus one untagged
 * drawn pixel inside the bottom-left (stone) stamped cell. The tile grid is
 * [[grass, stone], [stone, empty]].
 */

import { describe, expect, it } from 'vitest';
import { compileRecipe, compileRecipeFrames } from '../../src/core/compile.js';
import { PxError } from '../../src/core/errors.js';
import { parseRecipe } from '../../src/core/recipe/parse.js';
import type { Recipe } from '../../src/core/recipe/types.js';
import { encodeApng } from '../../src/render/apng.js';
import { rasterizeSlots } from '../../src/render/flatten.js';
import { encodeGif } from '../../src/render/gif.js';
import { encodePng } from '../../src/render/png.js';
import { buildPreviewHtml } from '../../src/render/preview.js';

const EXPECTED_TILE_ROWS: number[][] = [
  [0, 0, 0, 0, 0, 0, 0, 0, 2, 2, 2, 2, 2, 2, 2, 2],
  [0, 1, 0, 0, 0, 0, 0, 0, 2, 2, 2, 2, 2, 2, 2, 2],
  [0, 0, 0, 0, 0, 0, 0, 0, 2, 2, 3, 2, 2, 2, 2, 2],
  [0, 0, 0, 0, 0, 0, 0, 0, 2, 2, 2, 2, 2, 2, 2, 2],
  [0, 0, 0, 0, 0, 0, 0, 0, 2, 2, 2, 2, 2, 2, 2, 2],
  [0, 0, 0, 0, 0, 0, 0, 0, 2, 2, 2, 2, 2, 2, 2, 2],
  [0, 0, 0, 0, 0, 0, 1, 0, 2, 2, 2, 2, 2, 2, 2, 2],
  [0, 0, 0, 0, 0, 0, 0, 0, 3, 3, 3, 3, 3, 3, 3, 3],
  [2, 2, 2, 2, 2, 2, 2, 2, -1, -1, -1, -1, -1, -1, -1, -1],
  [2, 2, 2, 2, 2, 2, 2, 2, -1, -1, -1, -1, -1, -1, -1, -1],
  [2, 2, 3, 2, 2, 2, 2, 2, -1, -1, -1, -1, -1, -1, -1, -1],
  [2, 2, 2, 2, 2, 2, 2, 2, -1, -1, -1, -1, -1, -1, -1, -1],
  [2, 2, 2, 2, 2, 2, 2, 2, -1, -1, -1, -1, -1, -1, -1, -1],
  [2, 2, 2, 2, 2, 2, 2, 2, -1, -1, -1, -1, -1, -1, -1, -1],
  [2, 2, 2, 2, 2, 2, 2, 2, -1, -1, -1, -1, -1, -1, -1, -1],
  [3, 3, 3, 3, 3, 3, 3, 3, -1, -1, -1, -1, -1, -1, -1, -1],
];

const EXPECTED_FLATTENED_ROWS: number[][] = [
  [0, 0, 0, 0, 0, 0, 0, 0, 2, 2, 2, 2, 2, 2, 2, 2],
  [0, 1, 0, 0, 0, 0, 0, 0, 2, 2, 2, 2, 2, 2, 2, 2],
  [0, 0, 0, 0, 0, 0, 0, 0, 2, 2, 3, 2, 2, 2, 2, 2],
  [0, 0, 0, 0, 0, 0, 0, 0, 2, 2, 2, 2, 2, 2, 2, 2],
  [0, 0, 0, 0, 0, 0, 0, 0, 2, 2, 2, 2, 2, 2, 2, 2],
  [0, 0, 0, 0, 0, 0, 0, 0, 2, 2, 2, 2, 2, 2, 2, 2],
  [0, 0, 0, 0, 0, 0, 1, 0, 2, 2, 2, 2, 2, 2, 2, 2],
  [0, 0, 0, 0, 0, 0, 0, 0, 3, 3, 3, 3, 3, 3, 3, 3],
  [2, 2, 2, 2, 2, 2, 2, 2, -1, -1, -1, -1, -1, -1, -1, -1],
  [2, 2, 2, 2, 2, 2, 2, 2, -1, -1, -1, -1, -1, -1, -1, -1],
  [2, 2, 3, 2, 2, 2, 2, 2, -1, -1, -1, -1, -1, -1, -1, -1],
  [2, 2, 2, 2, 2, 2, 2, 2, -1, -1, -1, -1, -1, -1, -1, -1],
  [2, 2, 2, 2, 2, 2, 2, 2, -1, -1, -1, -1, -1, -1, -1, -1],
  [2, 2, 2, 2, 1, 2, 2, 2, -1, -1, -1, -1, -1, -1, -1, -1],
  [2, 2, 2, 2, 2, 2, 2, 2, -1, -1, -1, -1, -1, -1, -1, -1],
  [3, 3, 3, 3, 3, 3, 3, 3, -1, -1, -1, -1, -1, -1, -1, -1],
];

function baseOps(): unknown[] {
  return [
    { op: 'rect', x: 0, y: 0, w: 8, h: 8, color: 'grass.t0', part: 'grass' },
    {
      op: 'set_pixels',
      points: [
        [1, 1],
        [6, 6],
      ],
      color: 'grass.t1',
      part: 'grass',
    },
    { op: 'rect', x: 8, y: 0, w: 8, h: 8, color: 'stone.t0', part: 'stone' },
    { op: 'set_pixels', points: [[10, 2]], color: 'stone.t1', part: 'stone' },
    {
      op: 'set_pixels',
      points: [
        [8, 7],
        [9, 7],
        [10, 7],
        [11, 7],
        [12, 7],
        [13, 7],
        [14, 7],
        [15, 7],
      ],
      color: 'stone.t1',
      part: 'stone',
    },
    // Untagged drawn pixel inside the bottom-left stamped cell: it must
    // composite ABOVE the tilemap stamp (slot 1 over the stone slot 2).
    { op: 'set_pixels', points: [[4, 13]], color: 'grass.t1' },
  ];
}

function tilemapRaw(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    version: '1.5',
    meta: { name: 'tilemap-fixture', width: 16, height: 16, alpha_mode: 'binary' },
    palette: {
      grass: { ramp: { t0: '#00aa00', t1: '#008800' } },
      stone: { ramp: { t0: '#888888', t1: '#666666' } },
    },
    parts: {
      grass: { material: 'grass' },
      stone: { material: 'stone' },
    },
    anchors: {},
    tilemap: {
      tile_width: 8,
      tile_height: 8,
      columns: 2,
      rows: 2,
      tileset: ['grass', 'stone'],
      tiles: [
        [0, 1],
        [1, -1],
      ],
    },
    layers: [{ id: 'base', ops: baseOps() }],
    ...overrides,
  };
}

function parseRaw(raw: Record<string, unknown>): Recipe {
  return parseRecipe(JSON.stringify(raw)).recipe;
}

function tilemapRecipe(): Recipe {
  return parseRaw(tilemapRaw());
}

function framedRecipe(): Recipe {
  return parseRaw(
    tilemapRaw({
      frames: [
        {
          id: 'step',
          duration: 120,
          layers: [
            {
              id: 'base',
              ops: [{ op: 'set_pixels', points: [[4, 13]], color: 'stone.t1' }],
            },
          ],
        },
      ],
    }),
  );
}

/** The PxError a thunk throws, or a failure naming what was expected. */
function thrown(run: () => unknown): PxError {
  try {
    run();
  } catch (error) {
    if (error instanceof PxError) {
      return error;
    }
    throw error;
  }
  throw new Error('Expected a PxError, but the call succeeded');
}

function flatRows(rows: number[][]): number[] {
  return rows.flat();
}

function u32be(bytes: Uint8Array, offset: number): number {
  return (
    (((bytes[offset] ?? 0) << 24) |
      ((bytes[offset + 1] ?? 0) << 16) |
      ((bytes[offset + 2] ?? 0) << 8) |
      (bytes[offset + 3] ?? 0)) >>>
    0
  );
}

function apngInfo(bytes: Uint8Array): {
  width: number;
  height: number;
  frames: number;
  fctl: number;
} {
  let width = 0;
  let height = 0;
  let frames = 0;
  let fctl = 0;
  let offset = 8;
  while (offset + 12 <= bytes.length) {
    const length = u32be(bytes, offset);
    const type = String.fromCharCode(
      bytes[offset + 4] ?? 0,
      bytes[offset + 5] ?? 0,
      bytes[offset + 6] ?? 0,
      bytes[offset + 7] ?? 0,
    );
    if (type === 'IHDR') {
      width = u32be(bytes, offset + 8);
      height = u32be(bytes, offset + 12);
    } else if (type === 'acTL') {
      frames = u32be(bytes, offset + 8);
    } else if (type === 'fcTL') {
      fctl += 1;
    }
    offset += 12 + length;
  }
  return { width, height, frames, fctl };
}

function gifInfo(bytes: Uint8Array): { width: number; height: number; frames: number } {
  const width = (bytes[6] ?? 0) | ((bytes[7] ?? 0) << 8);
  const height = (bytes[8] ?? 0) | ((bytes[9] ?? 0) << 8);
  let offset = 13;
  const packed = bytes[10] ?? 0;
  if ((packed & 0x80) !== 0) {
    offset += 3 * 2 ** ((packed & 0x07) + 1);
  }
  const skipSubBlocks = (): void => {
    let size = bytes[offset] ?? 0;
    offset += 1;
    while (size !== 0) {
      offset += size;
      size = bytes[offset] ?? 0;
      offset += 1;
    }
  };
  let frames = 0;
  while (offset < bytes.length) {
    const marker = bytes[offset] ?? 0;
    offset += 1;
    if (marker === 0x3b) {
      break;
    }
    if (marker === 0x21) {
      offset += 1;
      skipSubBlocks();
    } else if (marker === 0x2c) {
      frames += 1;
      const descriptorPacked = bytes[offset + 8] ?? 0;
      offset += 9;
      if ((descriptorPacked & 0x80) !== 0) {
        offset += 3 * 2 ** ((descriptorPacked & 0x07) + 1);
      }
      offset += 1;
      skipSubBlocks();
    } else {
      break;
    }
  }
  return { width, height, frames };
}

function framePngs(recipe: Recipe): Uint8Array[] {
  return compileRecipeFrames(recipe).map((frame) =>
    encodePng(
      frame.compiled.width,
      frame.compiled.height,
      rasterizeSlots(
        frame.compiled.flattened,
        frame.compiled.width,
        frame.compiled.height,
        frame.compiled.slots,
      ),
    ),
  );
}

describe('explicit tilemap baking', () => {
  it('stamps the tile layer beneath the drawn layers (golden grid)', () => {
    const compiled = compileRecipe(tilemapRecipe());

    expect(compiled.layers.map((layer) => layer.id)).toEqual(['tilemap', 'base']);
    const tileLayer = compiled.layers[0];
    expect(tileLayer?.canvas.slots.length).toBe(256);
    expect(Array.from(tileLayer?.canvas.slots ?? [])).toEqual(flatRows(EXPECTED_TILE_ROWS));
    expect(Array.from(compiled.flattened)).toEqual(flatRows(EXPECTED_FLATTENED_ROWS));

    // The -1 cell stays transparent where no drawn op covers it.
    expect(compiled.flattened[8 * 16 + 8]).toBe(-1);
    expect(compiled.owners[8 * 16 + 8]).toBe(-1);
    // The drawn pixel composites above the stamp in the bottom-left cell.
    expect(compiled.flattened[13 * 16 + 4]).toBe(1);
    expect(compiled.owners[13 * 16 + 4]).toBe(-1);

    // Stamped cells carry the tileset part index as owner: grass 0, stone 1.
    expect(compiled.owners[0]).toBe(0);
    expect(compiled.owners[1 * 16 + 1]).toBe(0);
    expect(compiled.owners[10 * 16 + 2]).toBe(1);
    expect(compiled.owners[15 * 16 + 0]).toBe(1);
    expect(compiled.owners[7 * 16 + 15]).toBe(1);

    // Prototypes still own their drawn pixels regardless of the stamps.
    expect(compiled.parts.find((part) => part.name === 'grass')?.painted).toBe(64);
    expect(compiled.parts.find((part) => part.name === 'stone')?.painted).toBe(127);
  });

  it('compiles byte-identical flattened slots and owners twice', () => {
    const first = compileRecipe(tilemapRecipe());
    const second = compileRecipe(tilemapRecipe());
    expect(Array.from(second.flattened)).toEqual(Array.from(first.flattened));
    expect(Array.from(second.owners)).toEqual(Array.from(first.owners));
    expect(Array.from(second.layers[0]?.canvas.slots ?? [])).toEqual(
      Array.from(first.layers[0]?.canvas.slots ?? []),
    );
    expect(Array.from(second.layers[0]?.canvas.owners ?? [])).toEqual(
      Array.from(first.layers[0]?.canvas.owners ?? []),
    );
  });

  it('rejects a tile prototype whose bounds are not the tile size', () => {
    const ops = baseOps();
    ops[0] = { op: 'rect', x: 0, y: 0, w: 4, h: 8, color: 'grass.t0', part: 'grass' };
    ops[1] = { op: 'set_pixels', points: [[1, 1]], color: 'grass.t1', part: 'grass' };
    const error = thrown(() =>
      compileRecipe(parseRaw(tilemapRaw({ layers: [{ id: 'base', ops }] }))),
    );
    expect(error.code).toBe('E_BAD_PARAM');
    expect(error.message).toContain('grass');
    expect(error.message).toContain('8x8');
    expect(error.message).toContain('4x8');
  });

  it('rejects a tile part that owns no pixels in the base layers', () => {
    const ops = [{ op: 'rect', x: 8, y: 0, w: 8, h: 8, color: 'stone.t0', part: 'stone' }];
    const error = thrown(() =>
      compileRecipe(parseRaw(tilemapRaw({ layers: [{ id: 'base', ops }] }))),
    );
    expect(error.code).toBe('E_BAD_PARAM');
    expect(error.message).toContain('grass');
    expect(error.message).toContain('owns no pixels');
    expect(error.message).toContain('8x8');
  });

  it('compiles an auto tilemap identically to its explicit equivalent', () => {
    // Masks: grass at (0,0) has no same-terrain neighbor (0); stone at (1,0)
    // has only SW (32); stone at (0,1) has only NE (4). So this resolves to
    // the explicit grid [[0, 1], [1, -1]] and must bake identically.
    const compiled = compileRecipe(
      parseRaw(
        tilemapRaw({
          tilemap: {
            tile_width: 8,
            tile_height: 8,
            columns: 2,
            rows: 2,
            tileset: ['grass', 'stone'],
            terrain: [
              ['grass', 'stone'],
              ['stone', null],
            ],
            auto: { grass: { '0': 0 }, stone: { '4': 1, '32': 1 } },
          },
        }),
      ),
    );
    expect(compiled.layers.map((layer) => layer.id)).toEqual(['tilemap', 'base']);
    expect(Array.from(compiled.layers[0]?.canvas.slots ?? [])).toEqual(
      flatRows(EXPECTED_TILE_ROWS),
    );
    expect(Array.from(compiled.flattened)).toEqual(flatRows(EXPECTED_FLATTENED_ROWS));
  });

  it('leaves recipes without a tilemap unchanged', () => {
    const raw = tilemapRaw({ version: '1.1' });
    delete raw.tilemap;
    const compiled = compileRecipe(parseRaw(raw));

    expect(compiled.layers.map((layer) => layer.id)).toEqual(['base']);
    // No stamps: the bottom-left cell is drawn-only, so only the untagged
    // drawn pixel at (4, 13) is painted there.
    expect(compiled.flattened[10 * 16 + 2]).toBe(-1);
    expect(compiled.flattened[15 * 16 + 0]).toBe(-1);
    expect(compiled.flattened[13 * 16 + 4]).toBe(1);
    expect(Array.from(compiled.flattened.slice(0, 16))).toEqual(EXPECTED_FLATTENED_ROWS[0]);
    expect(Array.from(compiled.flattened.slice(16, 32))).toEqual(EXPECTED_FLATTENED_ROWS[1]);
    expect(compiled.owners[0]).toBe(0);
  });
});

describe('tilemap frames and exports', () => {
  it('keeps the tile layer identical across frames while drawn pixels differ', () => {
    const frames = compileRecipeFrames(framedRecipe());
    expect(frames).toHaveLength(2);
    expect(frames.map((frame) => frame.id)).toEqual([undefined, 'step']);

    const tileSlots = frames.map((frame) =>
      Array.from(frame.compiled.layers[0]?.canvas.slots ?? []),
    );
    const tileOwners = frames.map((frame) =>
      Array.from(frame.compiled.layers[0]?.canvas.owners ?? []),
    );
    for (const frame of frames) {
      expect(frame.compiled.layers.map((layer) => layer.id)).toEqual(['tilemap', 'base']);
    }
    expect(tileSlots[1]).toEqual(tileSlots[0]);
    expect(tileOwners[1]).toEqual(tileOwners[0]);
    expect(tileSlots[0]).toEqual(flatRows(EXPECTED_TILE_ROWS));

    const first = frames[0]?.compiled;
    const second = frames[1]?.compiled;
    expect(first?.flattened[13 * 16 + 4]).toBe(1);
    expect(second?.flattened[13 * 16 + 4]).toBe(3);
    expect(Array.from(second?.flattened ?? [])).not.toEqual(Array.from(first?.flattened ?? []));
  });

  it('packs a deterministic sheet with both frames side by side', async () => {
    const { renderSheet } = await import('../../src/cli/commands.js');
    const first = renderSheet(framedRecipe());
    const second = renderSheet(framedRecipe());

    expect([first.width, first.height]).toEqual([32, 16]);
    expect(
      first.frames.map((frame) => [frame.index, frame.x, frame.y, frame.width, frame.height]),
    ).toEqual([
      [0, 0, 0, 16, 16],
      [1, 16, 0, 16, 16],
    ]);
    expect(Buffer.from(second.png).equals(Buffer.from(first.png))).toBe(true);
  });

  it('encodes deterministic GIF and APNG bytes with two 16x16 frames', () => {
    const gifBytes = (): Uint8Array => {
      const frames = compileRecipeFrames(framedRecipe());
      const slots = compileRecipe(framedRecipe()).slots;
      return encodeGif(
        frames.map((frame, index) => ({
          indices: frame.compiled.flattened,
          width: frame.compiled.width,
          height: frame.compiled.height,
          ...(index === 0 ? {} : { duration: 120 }),
        })),
        slots,
      );
    };
    const firstGif = gifBytes();
    const secondGif = gifBytes();
    expect(Buffer.from(secondGif).equals(Buffer.from(firstGif))).toBe(true);
    expect(String.fromCharCode(...firstGif.slice(0, 6))).toBe('GIF89a');
    expect(gifInfo(firstGif)).toEqual({ width: 16, height: 16, frames: 2 });

    const apngBytes = (): Uint8Array =>
      encodeApng(
        framePngs(framedRecipe()).map((png, index) =>
          index === 0 ? { png } : { png, duration: 120 },
        ),
      );
    const firstApng = apngBytes();
    const secondApng = apngBytes();
    expect(Buffer.from(secondApng).equals(Buffer.from(firstApng))).toBe(true);
    expect(apngInfo(firstApng)).toEqual({ width: 16, height: 16, frames: 2, fctl: 2 });
  });

  it('builds a deterministic HTML preview with both frames', () => {
    const html = (): string =>
      buildPreviewHtml(
        framePngs(framedRecipe()).map((png, index) =>
          index === 0 ? { png } : { png, duration: 120 },
        ),
      );
    const first = html();
    const second = html();

    expect(second).toBe(first);
    expect(first).toContain('<img id="frame"');
    expect(first).toContain('const FRAMES =');
    expect(first).toContain('const DURATIONS = [100,120];');
    expect(first).toContain('data:image/png;base64,');
    expect(first.match(/data:image\/png;base64,/g)).toHaveLength(2);
  });
});
