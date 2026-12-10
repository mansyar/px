/**
 * Auto-tiling resolution (Phase 3): the pure resolver maps a terrain grid to
 * tiles through the `auto` neighbor-mask table, an unmatched mask is always
 * an `E_BAD_PARAM` from that single resolver site (at normalize time and at
 * compile time alike), and a resolved auto tilemap bakes byte-identically to
 * its explicit equivalent.
 *
 * Mask bits (8-neighborhood same-terrain blob): NW=1, N=2, NE=4, W=8, E=16,
 * SW=32, S=64, SE=128. A bit is set iff the in-bounds neighbor's terrain
 * equals the cell's terrain; out-of-bounds is absent. `null` cells are -1.
 *
 * Fixture mirrors test/render/tilemap.test.ts: 16x16 canvas, 8x8 tiles,
 * tileset [grass, stone], grass slots 0/1, stone slots 2/3, owners grass 0 /
 * stone 1.
 */

import { describe, expect, it } from 'vitest';
import { compileRecipe } from '../../src/core/compile.js';
import { PxError } from '../../src/core/errors.js';
import { parseRecipe } from '../../src/core/recipe/parse.js';
import type { AutoTilemap, Recipe } from '../../src/core/recipe/types.js';
import { resolveAutoTiles } from '../../src/core/tilemap.js';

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

function autoTilemap(
  terrain: (string | null)[][],
  auto: Record<string, Record<string, number>>,
  tileset: string[] = ['grass', 'stone'],
): AutoTilemap {
  return {
    tileWidth: 8,
    tileHeight: 8,
    columns: terrain[0]?.length ?? 0,
    rows: terrain.length,
    tileset,
    terrain,
    auto,
  };
}

describe('resolveAutoTiles masks', () => {
  it('resolves an all-same 3x3 grid with exact corner, edge and interior masks', () => {
    // Every neighbor is same-terrain where in bounds, so each mask is the sum
    // of its in-bounds directions only (out-of-bounds absent):
    //   (0,0) 208 = E+S+SE        (1,0) 248 = W+E+SW+S+SE   (2,0) 104 = W+SW+S
    //   (0,1) 214 = N+NE+E+S+SE   (1,1) 255 = all eight     (2,1) 107 = NW+N+W+SW+S
    //   (0,2)  22 = N+NE+E        (1,2)  31 = NW+N+NE+W+E   (2,2)  11 = NW+N+W
    // Each mask maps to a distinct sentinel tile so the whole grid pins the
    // exact mask of every cell.
    const tilemap = autoTilemap(
      [
        ['grass', 'grass', 'grass'],
        ['grass', 'grass', 'grass'],
        ['grass', 'grass', 'grass'],
      ],
      {
        grass: {
          '208': 0,
          '248': 1,
          '104': 2,
          '214': 3,
          '255': 4,
          '107': 5,
          '22': 6,
          '31': 7,
          '11': 8,
        },
      },
      ['t0', 't1', 't2', 't3', 't4', 't5', 't6', 't7', 't8'],
    );
    expect(resolveAutoTiles(tilemap)).toEqual([
      [0, 1, 2],
      [3, 4, 5],
      [6, 7, 8],
    ]);
  });

  it('clears bits for a different terrain and interleaves two terrains', () => {
    // Checkerboard: orthogonal neighbors are always the other terrain, so
    // only same-terrain diagonals set bits.
    //   (0,0) grass: SE is grass (1,1) => 128
    //   (1,0) stone: SW is stone (0,1) => 32
    //   (0,1) stone: NE is stone (1,0) => 4
    //   (1,1) grass: NW is grass => 1 (N and W are stone, cleared)
    const tilemap = autoTilemap(
      [
        ['grass', 'stone'],
        ['stone', 'grass'],
      ],
      { grass: { '128': 0, '1': 3 }, stone: { '32': 1, '4': 2 } },
    );
    expect(resolveAutoTiles(tilemap)).toEqual([
      [0, 1],
      [2, 3],
    ]);
  });

  it('resolves null cells to -1 with no mask lookup', () => {
    const tilemap = autoTilemap(
      [
        [null, 'grass'],
        [null, null],
      ],
      { grass: { '0': 1 } },
    );
    expect(resolveAutoTiles(tilemap)).toEqual([
      [-1, 1],
      [-1, -1],
    ]);
  });

  it('is deterministic and does not mutate its input', () => {
    const tilemap = autoTilemap(
      [
        ['grass', 'stone'],
        ['stone', null],
      ],
      { grass: { '0': 0 }, stone: { '4': 1, '32': 1 } },
    );
    const before = JSON.stringify(tilemap);
    const first = resolveAutoTiles(tilemap);
    const second = resolveAutoTiles(tilemap);
    expect(second).toEqual(first);
    expect(first).toEqual([
      [0, 1],
      [1, -1],
    ]);
    expect(JSON.stringify(tilemap)).toBe(before);
  });
});

describe('unmatched masks are always an error', () => {
  it('throws E_BAD_PARAM naming the terrain, cell and mask', () => {
    const tilemap = autoTilemap([['grass']], { grass: { '255': 0 } });
    const error = thrown(() => resolveAutoTiles(tilemap));
    expect(error.code).toBe('E_BAD_PARAM');
    expect(error.message).toContain('"grass"');
    expect(error.message).toContain('(0, 0)');
    expect(error.message).toContain('mask 0');
    expect(error.hint).toContain('tilemap.auto["grass"]');
  });

  it('rejects the same recipe at parse/normalize time with the same code', () => {
    // stone at (0, 1) has mask 4 (only its NE neighbor is stone); the table
    // omits it, so normalize must reject even though the shape is valid.
    const error = thrown(() =>
      parseRecipe(JSON.stringify(tilemapRaw({ grass: { '0': 0 }, stone: { '32': 1 } }))),
    );
    expect(error.code).toBe('E_BAD_PARAM');
    expect(error.message).toContain('"stone"');
    expect(error.message).toContain('(0, 1)');
    expect(error.message).toContain('mask 4');
  });

  it('throws at compile time for a normalize-bypassing auto recipe', () => {
    const recipe = autoRecipe();
    const tilemap = recipe.tilemap as AutoTilemap;
    delete tilemap.auto.stone?.['4'];
    const error = thrown(() => compileRecipe(recipe));
    expect(error.code).toBe('E_BAD_PARAM');
    expect(error.message).toContain('"stone"');
    expect(error.message).toContain('(0, 1)');
    expect(error.message).toContain('mask 4');
  });
});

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
    // Untagged drawn pixel inside the bottom-left stamped cell.
    { op: 'set_pixels', points: [[4, 13]], color: 'grass.t1' },
  ];
}

function tilemapRaw(auto?: Record<string, Record<string, number>>): Record<string, unknown> {
  return {
    version: '1.5',
    meta: { name: 'tilemap-auto-fixture', width: 16, height: 16, alpha_mode: 'binary' },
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
      terrain: [
        ['grass', 'stone'],
        ['stone', null],
      ],
      auto: auto ?? { grass: { '0': 0 }, stone: { '4': 1, '32': 1 } },
    },
    layers: [{ id: 'base', ops: baseOps() }],
  };
}

function explicitRaw(): Record<string, unknown> {
  const raw = tilemapRaw();
  raw.tilemap = {
    tile_width: 8,
    tile_height: 8,
    columns: 2,
    rows: 2,
    tileset: ['grass', 'stone'],
    tiles: [
      [0, 1],
      [1, -1],
    ],
  };
  return raw;
}

function parseRaw(raw: Record<string, unknown>): Recipe {
  return parseRecipe(JSON.stringify(raw)).recipe;
}

function autoRecipe(): Recipe {
  return parseRaw(tilemapRaw());
}

function explicitRecipe(): Recipe {
  return parseRaw(explicitRaw());
}

describe('auto tilemap baking', () => {
  it('keeps the authored terrain/auto form verbatim after normalize', () => {
    const recipe = autoRecipe();
    expect(recipe.tilemap).toEqual({
      tileWidth: 8,
      tileHeight: 8,
      columns: 2,
      rows: 2,
      tileset: ['grass', 'stone'],
      terrain: [
        ['grass', 'stone'],
        ['stone', null],
      ],
      auto: { grass: { '0': 0 }, stone: { '4': 1, '32': 1 } },
    });
    expect('tiles' in (recipe.tilemap ?? {})).toBe(false);
  });

  it('compiles flattened slots and owners identically to the explicit equivalent', () => {
    const auto = compileRecipe(autoRecipe());
    const explicit = compileRecipe(explicitRecipe());

    expect(auto.layers.map((layer) => layer.id)).toEqual(['tilemap', 'base']);
    expect(Array.from(auto.flattened)).toEqual(Array.from(explicit.flattened));
    expect(Array.from(auto.owners)).toEqual(Array.from(explicit.owners));
    expect(Array.from(auto.layers[0]?.canvas.slots ?? [])).toEqual(
      Array.from(explicit.layers[0]?.canvas.slots ?? []),
    );
    expect(Array.from(auto.layers[0]?.canvas.owners ?? [])).toEqual(
      Array.from(explicit.layers[0]?.canvas.owners ?? []),
    );
    expect(auto.parts).toEqual(explicit.parts);
  });

  it('stamps the expected tiles for the non-empty terrain cells', () => {
    const compiled = compileRecipe(autoRecipe());
    // Grass cell (top-left): prototype grass.t0 with grass.t1 details.
    expect(compiled.flattened[0]).toBe(0);
    expect(compiled.flattened[1 * 16 + 1]).toBe(1);
    expect(compiled.flattened[6 * 16 + 6]).toBe(1);
    // Stone cells (top-right and bottom-left).
    expect(compiled.flattened[8]).toBe(2);
    expect(compiled.flattened[2 * 16 + 10]).toBe(3);
    expect(compiled.flattened[8 * 16]).toBe(2);
    expect(compiled.flattened[10 * 16 + 2]).toBe(3);
    // The drawn pixel still composites above the bottom-left stamp.
    expect(compiled.flattened[13 * 16 + 4]).toBe(1);
    // The null cell (bottom-right) stays empty.
    expect(compiled.flattened[8 * 16 + 8]).toBe(-1);
    expect(compiled.owners[8 * 16 + 8]).toBe(-1);
    // Stamped cells carry their tileset part as owner.
    expect(compiled.owners[0]).toBe(0);
    expect(compiled.owners[10 * 16 + 2]).toBe(1);
  });
});
