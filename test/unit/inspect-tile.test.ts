/**
 * Core tile-addressed inspection (tilemap-aware inspection P1.T2): one cell
 * resolves to its RM-9 identity plus the rendered pixels of the flattened
 * frame surface. Identity is reused from the shipped resolver, pixels from
 * the existing never-clamp inspect path; every bad address is a structured
 * `E_*` naming the valid bounds. No clamping, no fabricated identity.
 *
 * Fixture mirrors test/render/tilemap.test.ts: 16x16 canvas, 8x8 tiles,
 * tileset [grass, stone], explicit grid [[grass, stone], [stone, empty]].
 */

import { describe, expect, it } from 'vitest';
import { compileRecipeFrames } from '../../src/core/compile.js';
import { PxError } from '../../src/core/errors.js';
import type { PixelSurface } from '../../src/core/inspect/pixels.js';
import { inspectTileCell, resolveTileCellScope } from '../../src/core/inspect/tile.js';
import { parseRecipe } from '../../src/core/recipe/parse.js';
import type { Recipe } from '../../src/core/recipe/types.js';
import { resolveAutoTileCell, resolveAutoTiles } from '../../src/core/tilemap.js';
import { rasterizeSlots } from '../../src/render/flatten.js';

function baseOps(): unknown[] {
  return [
    { op: 'rect', x: 0, y: 0, w: 8, h: 8, color: 'grass.t0', part: 'grass' },
    { op: 'set_pixels', points: [[1, 1]], color: 'grass.t1', part: 'grass' },
    { op: 'rect', x: 8, y: 0, w: 8, h: 8, color: 'stone.t0', part: 'stone' },
    { op: 'set_pixels', points: [[10, 2]], color: 'stone.t1', part: 'stone' },
  ];
}

function recipeRaw(tilemap: Record<string, unknown>): Record<string, unknown> {
  return {
    version: '1.5',
    meta: { name: 'tile-inspect', width: 16, height: 16, alpha_mode: 'binary' },
    palette: {
      grass: { ramp: { t0: '#00aa00', t1: '#008800' } },
      stone: { ramp: { t0: '#888888', t1: '#666666' } },
    },
    parts: {
      grass: { material: 'grass' },
      stone: { material: 'stone' },
    },
    anchors: {},
    tilemap,
    layers: [{ id: 'base', ops: baseOps() }],
  };
}

function explicitRecipe(): Recipe {
  return parseRecipe(
    JSON.stringify(
      recipeRaw({
        tile_width: 8,
        tile_height: 8,
        columns: 2,
        rows: 2,
        tileset: ['grass', 'stone'],
        tiles: [
          [0, 1],
          [1, -1],
        ],
      }),
    ),
  ).recipe;
}

function autoRecipe(): Recipe {
  return parseRecipe(
    JSON.stringify(
      recipeRaw({
        tile_width: 8,
        tile_height: 8,
        columns: 2,
        rows: 2,
        tileset: ['grass', 'stone'],
        terrain: [
          ['grass', 'stone'],
          ['stone', null],
        ],
        auto: {
          grass: { '0': 0 },
          stone: { '4': 1, '32': 1 },
        },
      }),
    ),
  ).recipe;
}

function noTilemapRecipe(): Recipe {
  const raw = recipeRaw({});
  delete raw.tilemap;
  raw.version = '1.4';
  return parseRecipe(JSON.stringify(raw)).recipe;
}

/** The flattened frame-0 surface the way the CLI/MCP adapters build it. */
function surfaceOf(recipe: Recipe): PixelSurface {
  const compiled = compileRecipeFrames(recipe)[0]?.compiled;
  if (compiled === undefined) {
    throw new Error('expected frame 0');
  }
  return {
    width: compiled.width,
    height: compiled.height,
    indices: Int32Array.from(compiled.flattened),
    rgba: rasterizeSlots(compiled.flattened, compiled.width, compiled.height, compiled.slots),
  };
}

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

describe('inspectTileCell explicit tiles', () => {
  it('AC-1: explicit cell identity is the source part and tileset index, pixels are the rendered cell', () => {
    const recipe = explicitRecipe();
    const result = inspectTileCell(recipe, surfaceOf(recipe), { col: 1, row: 0 });
    expect(result.tile).toEqual({
      layer: 'tilemap',
      col: 1,
      row: 0,
      kind: 'explicit',
      index: 1,
      source: 'stone',
    });
    expect(result.rect).toEqual({ x: 8, y: 0, w: 8, h: 8 });
    expect(result.pixels).toHaveLength(64);
    expect(result.pixels[0]).toEqual({
      x: 8,
      y: 0,
      index: 2,
      hex: '#888888',
      rgba: [136, 136, 136, 255],
    });
    expect(result.pixels[18]).toEqual({
      x: 10,
      y: 2,
      index: 3,
      hex: '#666666',
      rgba: [102, 102, 102, 255],
    });
    expect(result.counts).toEqual({ pixels: 64, transparent: 0, painted: 64 });
  });

  it('empty explicit cell reports index -1 and a null source with transparent pixels', () => {
    const recipe = explicitRecipe();
    const result = inspectTileCell(recipe, surfaceOf(recipe), { col: 1, row: 1 });
    expect(result.tile).toEqual({
      layer: 'tilemap',
      col: 1,
      row: 1,
      kind: 'explicit',
      index: -1,
      source: null,
    });
    expect(result.rect).toEqual({ x: 8, y: 8, w: 8, h: 8 });
    expect(result.counts).toEqual({ pixels: 64, transparent: 64, painted: 0 });
  });

  it('accepts the explicit "tilemap" layer reference', () => {
    const recipe = explicitRecipe();
    const result = inspectTileCell(recipe, surfaceOf(recipe), { layer: 'tilemap', col: 0, row: 0 });
    expect(result.tile).toMatchObject({ kind: 'explicit', index: 0, source: 'grass' });
  });
});

describe('inspectTileCell auto tiles', () => {
  it('AC-2: auto cell identity is terrain plus the neighbor mask that selected the tile', () => {
    const recipe = autoRecipe();
    const grass = inspectTileCell(recipe, surfaceOf(recipe), { col: 0, row: 0 });
    expect(grass.tile).toEqual({
      layer: 'tilemap',
      col: 0,
      row: 0,
      kind: 'auto',
      index: 0,
      source: 'grass',
      terrain: 'grass',
      mask: 0,
    });
    const stone = inspectTileCell(recipe, surfaceOf(recipe), { col: 1, row: 0 });
    expect(stone.tile).toEqual({
      layer: 'tilemap',
      col: 1,
      row: 0,
      kind: 'auto',
      index: 1,
      source: 'stone',
      terrain: 'stone',
      mask: 32,
    });
    expect(stone.rect).toEqual({ x: 8, y: 0, w: 8, h: 8 });
    expect(stone.pixels[0]).toMatchObject({ hex: '#888888' });
  });

  it('empty auto cell reports null terrain and mask with index -1', () => {
    const recipe = autoRecipe();
    const result = inspectTileCell(recipe, surfaceOf(recipe), { col: 1, row: 1 });
    expect(result.tile).toEqual({
      layer: 'tilemap',
      col: 1,
      row: 1,
      kind: 'auto',
      index: -1,
      source: null,
      terrain: null,
      mask: null,
    });
  });

  it('resolveAutoTileCell agrees with resolveAutoTiles on every cell (shared RM-9 semantics)', () => {
    const recipe = autoRecipe();
    const tilemap = recipe.tilemap;
    if (tilemap === undefined || !('terrain' in tilemap)) {
      throw new Error('expected an auto tilemap');
    }
    const grid = resolveAutoTiles(tilemap);
    for (let row = 0; row < 2; row += 1) {
      for (let col = 0; col < 2; col += 1) {
        expect(resolveAutoTileCell(tilemap, col, row).index).toBe(grid[row]?.[col]);
      }
    }
  });
});

describe('inspectTileCell sub-cell rects', () => {
  it('AC-3: a sub-cell rect narrows the read to that part of the cell in canvas coordinates', () => {
    const recipe = explicitRecipe();
    const result = inspectTileCell(recipe, surfaceOf(recipe), {
      col: 1,
      row: 0,
      subRect: { x: 2, y: 2, w: 2, h: 1 },
    });
    expect(result.rect).toEqual({ x: 10, y: 2, w: 2, h: 1 });
    expect(result.pixels).toEqual([
      { x: 10, y: 2, index: 3, hex: '#666666', rgba: [102, 102, 102, 255] },
      { x: 11, y: 2, index: 2, hex: '#888888', rgba: [136, 136, 136, 255] },
    ]);
    expect(result.counts).toEqual({ pixels: 2, transparent: 0, painted: 2 });
  });

  it('AC-3: a rect partially outside the cell is an error naming the cell bounds, never clamped', () => {
    const recipe = explicitRecipe();
    const surface = surfaceOf(recipe);
    const error = thrown(() =>
      inspectTileCell(recipe, surface, { col: 1, row: 0, subRect: { x: 7, y: 0, w: 2, h: 1 } }),
    );
    expect(error.code).toBe('E_BAD_PARAM');
    expect(error.message).toContain('not inside cell (1, 0) of size 8x8');
    expect(error.message).toContain('x+w <= 8');
    const thin = thrown(() =>
      inspectTileCell(recipe, surface, { col: 0, row: 0, subRect: { x: 0, y: 0, w: 0, h: 1 } }),
    );
    expect(thin.code).toBe('E_BAD_PARAM');
  });
});

describe('inspectTileCell structured errors', () => {
  it('AC-4: an out-of-grid cell is E_BAD_PARAM naming the valid col/row bounds', () => {
    const recipe = explicitRecipe();
    const surface = surfaceOf(recipe);
    const error = thrown(() => inspectTileCell(recipe, surface, { col: 2, row: 0 }));
    expect(error.code).toBe('E_BAD_PARAM');
    expect(error.message).toContain('(2, 0)');
    expect(error.message).toContain('col 0..1');
    expect(error.message).toContain('row 0..1');
    const negative = thrown(() => inspectTileCell(recipe, surface, { col: -1, row: 0 }));
    expect(negative.code).toBe('E_BAD_PARAM');
    const fractional = thrown(() => inspectTileCell(recipe, surface, { col: 0.5, row: 0 }));
    expect(fractional.code).toBe('E_BAD_PARAM');
    expect(fractional.message).toContain('not an integer');
  });

  it('AC-4: any cell query on an empty grid is out of bounds', () => {
    const recipe = explicitRecipe();
    if (recipe.tilemap !== undefined && 'tiles' in recipe.tilemap) {
      recipe.tilemap.columns = 0;
      recipe.tilemap.rows = 0;
      recipe.tilemap.tiles = [];
    }
    const surface = surfaceOf(recipe);
    const error = thrown(() => inspectTileCell(recipe, surface, { col: 0, row: 0 }));
    expect(error.code).toBe('E_BAD_PARAM');
    expect(error.message).toContain('no cell is valid');
    expect(error.message).toContain('empty (0x0)');
    // One-sided empty grids name their actual dimensions, not a 0x0 guess.
    if (recipe.tilemap !== undefined && 'tiles' in recipe.tilemap) {
      recipe.tilemap.rows = 2;
    }
    const oneSided = thrown(() => inspectTileCell(recipe, surface, { col: 0, row: 0 }));
    expect(oneSided.code).toBe('E_BAD_PARAM');
    expect(oneSided.message).toContain('empty (0x2)');
  });

  it('AC-4: a declared non-tilemap layer is E_BAD_PARAM; an unknown layer is E_NO_SUCH_LAYER', () => {
    const recipe = explicitRecipe();
    const surface = surfaceOf(recipe);
    const drawn = thrown(() => inspectTileCell(recipe, surface, { layer: 'base', col: 0, row: 0 }));
    expect(drawn.code).toBe('E_BAD_PARAM');
    expect(drawn.message).toContain('not a tilemap layer');
    const unknown = thrown(() =>
      inspectTileCell(recipe, surface, { layer: 'nope', col: 0, row: 0 }),
    );
    expect(unknown.code).toBe('E_NO_SUCH_LAYER');
    expect(unknown.message).toContain('"nope"');
    expect(unknown.message).toContain('tilemap');
    expect(unknown.message).toContain('base');
  });

  it('AC-4: a recipe without a tilemap layer is a structured error', () => {
    const recipe = noTilemapRecipe();
    const surface = surfaceOf(recipe);
    const omitted = thrown(() => inspectTileCell(recipe, surface, { col: 0, row: 0 }));
    expect(omitted.code).toBe('E_BAD_PARAM');
    expect(omitted.message).toContain('no tilemap layer');
    const named = thrown(() =>
      inspectTileCell(recipe, surface, { layer: 'tilemap', col: 0, row: 0 }),
    );
    expect(named.code).toBe('E_BAD_PARAM');
    expect(named.message).toContain('no tilemap layer');
  });
});

describe('resolveTileCellScope (shared scope path for crop/histogram/render-diff)', () => {
  it('explicit cell: identity plus the full-cell canvas rect by default', () => {
    const recipe = explicitRecipe();
    const scope = resolveTileCellScope(recipe, { col: 1, row: 0 });
    expect(scope.rect).toEqual({ x: 8, y: 0, w: 8, h: 8 });
    expect(scope.tile).toMatchObject({
      kind: 'explicit',
      index: 1,
      source: 'stone',
      col: 1,
      row: 0,
    });
  });

  it('auto cell: identity comes from the shipped auto resolver, rect is the full cell', () => {
    const recipe = autoRecipe();
    const scope = resolveTileCellScope(recipe, { col: 1, row: 0 });
    expect(scope.rect).toEqual({ x: 8, y: 0, w: 8, h: 8 });
    expect(scope.tile).toMatchObject({ kind: 'auto', source: 'stone', col: 1, row: 0 });
  });

  it('sub-cell rect narrows the scope relative to the cell origin', () => {
    const recipe = explicitRecipe();
    const scope = resolveTileCellScope(recipe, {
      col: 1,
      row: 0,
      subRect: { x: 2, y: 2, w: 2, h: 1 },
    });
    expect(scope.rect).toEqual({ x: 10, y: 2, w: 2, h: 1 });
  });

  it('shares the inspect error wording: out-of-grid cell names the col/row bounds', () => {
    const recipe = explicitRecipe();
    const error = thrown(() => resolveTileCellScope(recipe, { col: 2, row: 0 }));
    expect(error.code).toBe('E_BAD_PARAM');
    expect(error.message).toContain('(2, 0)');
    expect(error.message).toContain('col 0..1');
    expect(error.message).toContain('row 0..1');
  });
});
