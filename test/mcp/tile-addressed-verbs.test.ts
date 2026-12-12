/**
 * Tile addressing for px_crop / px_histogram / px_render_diff (track
 * 20261212-tilemap-crop-diff-histogram, Phase 1): the three verbs accept the
 * same layer/tile_col/tile_row/sub_rect addressing px_inspect_pixels already
 * ships, scoped to the addressed cell. Semantics (sole-tilemap rule, sub-cell
 * validation, never-clamp errors) must match inspect exactly; payloads keep
 * their existing shape with the resolved scope in `rect`.
 *
 * Fixture mirrors test/unit/inspect-tile.test.ts: 16x16 canvas, 8x8 tiles,
 * tileset [grass, stone], explicit grid [[grass, stone], [stone, empty]].
 * Cell (1, 0) is stone.t0 #888888 except the marker pixel (10, 2) stone.t1
 * #666666; cell (1, 1) is fully transparent.
 */

import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { type CliIo, runCli } from '../../src/cli/main.js';
import { compileRecipeFrames } from '../../src/core/compile.js';
import { parseRecipe } from '../../src/core/recipe/parse.js';
import { callTool, TOOL_DEFINITIONS } from '../../src/mcp/tools.js';
import { rasterizeSlots } from '../../src/render/flatten.js';
import { decodePng, encodePng } from '../../src/render/png.js';

const dirs: string[] = [];

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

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
    meta: { name: 'tile-verbs', width: 16, height: 16, alpha_mode: 'binary' },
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

function explicitText(): string {
  return JSON.stringify(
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
  );
}

function autoText(): string {
  return JSON.stringify(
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
  );
}

function plainText(): string {
  return JSON.stringify({
    version: '1.4',
    meta: { name: 'plain', width: 8, height: 8, alpha_mode: 'binary' },
    palette: { c: { colors: ['#ff0000'] } },
    layers: [{ id: 'base', ops: [['set_pixels', [[0, 0]], 'c.0']] }],
  });
}

function fixture(): string {
  const dir = mkdtempSync(join(tmpdir(), 'px-mcp-tile-verbs-'));
  dirs.push(dir);
  writeFileSync(join(dir, 'explicit.px.json'), explicitText());
  writeFileSync(join(dir, 'auto.px.json'), autoText());
  writeFileSync(join(dir, 'plain.px.json'), plainText());
  return dir;
}

/** The rendered RGBA of the explicit fixture, for building comparison PNGs. */
function renderedRgba(): Uint8Array {
  const { recipe } = parseRecipe(explicitText());
  const compiled = compileRecipeFrames(recipe)[0]?.compiled;
  if (compiled === undefined) {
    throw new Error('expected frame 0');
  }
  return Uint8Array.from(
    rasterizeSlots(compiled.flattened, compiled.width, compiled.height, compiled.slots),
  );
}

function setPixel(
  rgba: Uint8Array,
  width: number,
  x: number,
  y: number,
  pixel: readonly [number, number, number, number],
): void {
  rgba.set(pixel, (y * width + x) * 4);
}

function writePngVariant(dir: string, name: string, mutate: (rgba: Uint8Array) => void): void {
  const rgba = renderedRgba();
  mutate(rgba);
  writeFileSync(join(dir, name), encodePng(16, 16, rgba));
}

function envelope(
  dir: string,
  tool: string,
  args: Record<string, unknown>,
): Record<string, unknown> {
  const result = callTool(tool, args, { cwd: dir });
  const text = (result.content[0] as { text: string }).text;
  return JSON.parse(text) as Record<string, unknown>;
}

function okData(dir: string, tool: string, args: Record<string, unknown>): Record<string, unknown> {
  const payload = envelope(dir, tool, args);
  expect(payload.ok).toBe(true);
  return payload;
}

function errData(
  dir: string,
  tool: string,
  args: Record<string, unknown>,
): { code: string; message: string } {
  const payload = envelope(dir, tool, args);
  expect(payload.ok).toBe(false);
  return payload.error as { code: string; message: string };
}

function io(dir: string): CliIo & { state: { text: string } } {
  const state = { text: '' };
  return {
    cwd: dir,
    stdout: (chunk: string) => {
      state.text += chunk;
    },
    stderr: () => undefined,
    state,
  };
}

describe('px_histogram tile addressing', () => {
  it('counts only the addressed cell and echoes its rect as the scope', () => {
    const dir = fixture();
    const payload = okData(dir, 'px_histogram', {
      file: 'explicit.px.json',
      tile_col: 1,
      tile_row: 0,
    });
    expect(payload.rect).toEqual({ x: 8, y: 0, w: 8, h: 8 });
    expect(payload.canvas).toEqual({ width: 16, height: 16 });
    expect(payload.total).toBe(64);
    expect(payload.transparent).toBe(0);
    expect(payload.painted).toBe(64);
    expect(payload.colors).toEqual([
      { index: 2, hex: '#888888', alpha: 255, count: 63 },
      { index: 3, hex: '#666666', alpha: 255, count: 1 },
    ]);
    expect(payload).not.toHaveProperty('tile');
    expect(payload.source).toMatchObject({ kind: 'recipe', file: 'explicit.px.json' });
  });

  it('narrows to a sub-cell rect relative to the cell origin', () => {
    const dir = fixture();
    const payload = okData(dir, 'px_histogram', {
      file: 'explicit.px.json',
      tile_col: 1,
      tile_row: 0,
      sub_rect: '2,2,2,1',
    });
    expect(payload.rect).toEqual({ x: 10, y: 2, w: 2, h: 1 });
    expect(payload.total).toBe(2);
    expect(payload.colors).toEqual([
      { index: 3, hex: '#666666', alpha: 255, count: 1 },
      { index: 2, hex: '#888888', alpha: 255, count: 1 },
    ]);
  });

  it('accepts the sole tilemap named explicitly and auto-tilemap cells', () => {
    const dir = fixture();
    const named = okData(dir, 'px_histogram', {
      file: 'explicit.px.json',
      layer: 'tilemap',
      tile_col: 0,
      tile_row: 0,
    });
    expect(named.rect).toEqual({ x: 0, y: 0, w: 8, h: 8 });
    const auto = okData(dir, 'px_histogram', { file: 'auto.px.json', tile_col: 1, tile_row: 0 });
    expect(auto.rect).toEqual({ x: 8, y: 0, w: 8, h: 8 });
    expect(auto.total).toBe(64);
  });

  it('a transparent cell is a valid histogram of one transparent bucket', () => {
    const dir = fixture();
    const payload = okData(dir, 'px_histogram', {
      file: 'explicit.px.json',
      tile_col: 1,
      tile_row: 1,
    });
    expect(payload.rect).toEqual({ x: 8, y: 8, w: 8, h: 8 });
    expect(payload.total).toBe(64);
    expect(payload.transparent).toBe(64);
    expect(payload.painted).toBe(0);
    expect(payload.colors).toEqual([{ index: -1, hex: null, alpha: 0, count: 64 }]);
  });

  it('structured errors mirror px_inspect_pixels exactly', () => {
    const dir = fixture();
    const half = errData(dir, 'px_histogram', { file: 'explicit.px.json', tile_col: 1 });
    expect(half.code).toBe('E_USAGE');
    expect(half.message).toBe('Pass tile_col and tile_row together');

    const alone = errData(dir, 'px_histogram', { file: 'explicit.px.json', sub_rect: '0,0,1,1' });
    expect(alone.code).toBe('E_USAGE');
    expect(alone.message).toBe('sub_rect requires tile_col and tile_row');

    const both = errData(dir, 'px_histogram', {
      file: 'explicit.px.json',
      region: '0,0,2,2',
      tile_col: 0,
      tile_row: 0,
    });
    expect(both.code).toBe('E_USAGE');
    expect(both.message).toBe('Pass either region or tile addressing, not both');

    const png = errData(dir, 'px_histogram', { png: 'whatever.png', tile_col: 0, tile_row: 0 });
    expect(png.code).toBe('E_BAD_PARAM');
    expect(png.message).toBe(
      'Tile addressing requires a recipe tilemap layer; a PNG has no tilemap',
    );

    const malformed = errData(dir, 'px_histogram', {
      file: 'explicit.px.json',
      tile_col: 0,
      tile_row: 0,
      sub_rect: '1,2',
    });
    expect(malformed.code).toBe('E_USAGE');
    expect(malformed.message).toBe('sub_rect is not x,y,w,h: "1,2"');

    const nonInteger = errData(dir, 'px_histogram', {
      file: 'explicit.px.json',
      tile_col: 0,
      tile_row: 0,
      sub_rect: 'a,b,c,d',
    });
    expect(nonInteger.code).toBe('E_USAGE');
    expect(nonInteger.message).toBe('sub_rect contains a non-integer: "a,b,c,d"');

    const oob = errData(dir, 'px_histogram', {
      file: 'explicit.px.json',
      tile_col: 2,
      tile_row: 0,
    });
    expect(oob.code).toBe('E_BAD_PARAM');
    expect(oob.message).toContain('(2, 0)');
    expect(oob.message).toContain('col 0..1');

    const fractional = errData(dir, 'px_histogram', {
      file: 'explicit.px.json',
      tile_col: 0.5,
      tile_row: 0,
    });
    expect(fractional.code).toBe('E_BAD_PARAM');
    expect(fractional.message).toContain('not an integer');

    const drawnLayer = errData(dir, 'px_histogram', {
      file: 'explicit.px.json',
      layer: 'base',
      tile_col: 0,
      tile_row: 0,
    });
    expect(drawnLayer.code).toBe('E_BAD_PARAM');
    expect(drawnLayer.message).toContain('not a tilemap layer');

    const unknownLayer = errData(dir, 'px_histogram', {
      file: 'explicit.px.json',
      layer: 'nope',
      tile_col: 0,
      tile_row: 0,
    });
    expect(unknownLayer.code).toBe('E_NO_SUCH_LAYER');
    expect(unknownLayer.message).toContain('"nope"');

    const outside = errData(dir, 'px_histogram', {
      file: 'explicit.px.json',
      tile_col: 1,
      tile_row: 0,
      sub_rect: '7,0,2,1',
    });
    expect(outside.code).toBe('E_BAD_PARAM');
    expect(outside.message).toContain('not inside cell (1, 0) of size 8x8');

    const noTilemap = errData(dir, 'px_histogram', {
      file: 'plain.px.json',
      tile_col: 0,
      tile_row: 0,
    });
    expect(noTilemap.code).toBe('E_BAD_PARAM');
    expect(noTilemap.message).toContain('no tilemap layer');
  });
});

describe('px_crop tile addressing', () => {
  it('writes exactly the addressed cell scope as PNG', () => {
    const dir = fixture();
    const payload = okData(dir, 'px_crop', {
      file: 'explicit.px.json',
      tile_col: 1,
      tile_row: 0,
      out: 'cell.png',
    });
    expect(payload.rect).toEqual({ x: 8, y: 0, w: 8, h: 8 });
    expect(payload.out).toBe('cell.png');
    expect(payload.width).toBe(8);
    expect(payload.height).toBe(8);
    expect(payload.bytes).toBeGreaterThan(0);
    const decoded = decodePng(readFileSync(join(dir, 'cell.png')));
    expect(decoded.width).toBe(8);
    expect(decoded.height).toBe(8);
    expect(Array.from(decoded.rgba.subarray(0, 4))).toEqual([136, 136, 136, 255]);
    const marker = (2 * 8 + 2) * 4;
    expect(Array.from(decoded.rgba.subarray(marker, marker + 4))).toEqual([102, 102, 102, 255]);
  });

  it('writes a sub-cell crop', () => {
    const dir = fixture();
    const payload = okData(dir, 'px_crop', {
      file: 'explicit.px.json',
      tile_col: 1,
      tile_row: 0,
      sub_rect: '2,2,2,1',
      out: 'sub.png',
    });
    expect(payload.rect).toEqual({ x: 10, y: 2, w: 2, h: 1 });
    expect(payload.width).toBe(2);
    expect(payload.height).toBe(1);
    const decoded = decodePng(readFileSync(join(dir, 'sub.png')));
    expect(Array.from(decoded.rgba.subarray(0, 4))).toEqual([102, 102, 102, 255]);
    expect(Array.from(decoded.rgba.subarray(4, 8))).toEqual([136, 136, 136, 255]);
  });

  it('tile addressing replaces region, but out stays required', () => {
    const dir = fixture();
    const noOut = errData(dir, 'px_crop', { file: 'explicit.px.json', tile_col: 0, tile_row: 0 });
    expect(noOut.code).toBe('E_USAGE');
    expect(noOut.message).toBe('Missing --out');

    const both = errData(dir, 'px_crop', {
      file: 'explicit.px.json',
      region: '0,0,2,2',
      tile_col: 0,
      tile_row: 0,
      out: 'x.png',
    });
    expect(both.code).toBe('E_USAGE');
    expect(both.message).toBe('Pass either region or tile addressing, not both');

    const png = errData(dir, 'px_crop', {
      png: 'whatever.png',
      tile_col: 0,
      tile_row: 0,
      out: 'x.png',
    });
    expect(png.code).toBe('E_BAD_PARAM');
    expect(png.message).toBe(
      'Tile addressing requires a recipe tilemap layer; a PNG has no tilemap',
    );
  });

  it('non-tile crop still requires region through the CLI path', () => {
    const dir = fixture();
    const missing = errData(dir, 'px_crop', { file: 'explicit.px.json', out: 'x.png' });
    expect(missing.code).toBe('E_USAGE');
    expect(missing.message).toBe('Missing --region');
  });
});

describe('px_render_diff tile addressing', () => {
  it('agrees inside the cell while differing outside: zero mismatches, scope-sized total', () => {
    const dir = fixture();
    writePngVariant(dir, 'same.png', () => undefined);
    writePngVariant(dir, 'outside.png', (rgba) => setPixel(rgba, 16, 0, 0, [255, 0, 0, 255]));
    writePngVariant(dir, 'inside.png', (rgba) => setPixel(rgba, 16, 10, 2, [0, 255, 0, 255]));

    const same = okData(dir, 'px_render_diff', {
      file: 'explicit.px.json',
      png: 'same.png',
      tile_col: 1,
      tile_row: 0,
    });
    expect(same).toMatchObject({ equal: true, total: 64, mismatched: 0, bounds: null });
    expect(same.rect).toEqual({ x: 8, y: 0, w: 8, h: 8 });
    expect(same.canvas).toEqual({ width: 16, height: 16 });
    expect(same.png).toBe('same.png');
    expect(same).not.toHaveProperty('tile');

    const outside = okData(dir, 'px_render_diff', {
      file: 'explicit.px.json',
      png: 'outside.png',
      tile_col: 1,
      tile_row: 0,
    });
    expect(outside).toMatchObject({ equal: true, total: 64, mismatched: 0, bounds: null });

    const inside = okData(dir, 'px_render_diff', {
      file: 'explicit.px.json',
      png: 'inside.png',
      tile_col: 1,
      tile_row: 0,
    });
    expect(inside).toMatchObject({
      equal: false,
      total: 64,
      mismatched: 1,
      bounds: { x: 10, y: 2, width: 1, height: 1 },
    });
  });

  it('narrows further with sub_rect, still in canvas coordinates', () => {
    const dir = fixture();
    writePngVariant(dir, 'inside.png', (rgba) => setPixel(rgba, 16, 10, 2, [0, 255, 0, 255]));
    const payload = okData(dir, 'px_render_diff', {
      file: 'explicit.px.json',
      png: 'inside.png',
      tile_col: 1,
      tile_row: 0,
      sub_rect: '0,0,2,2',
    });
    expect(payload).toMatchObject({ equal: true, total: 4, mismatched: 0, bounds: null });
    expect(payload.rect).toEqual({ x: 8, y: 0, w: 2, h: 2 });
  });

  it('keeps the existing usage and size errors', () => {
    const dir = fixture();
    writePngVariant(dir, 'same.png', () => undefined);
    const noPng = errData(dir, 'px_render_diff', {
      file: 'explicit.px.json',
      tile_col: 0,
      tile_row: 0,
    });
    expect(noPng.code).toBe('E_USAGE');
    expect(noPng.message).toBe('Missing --png');

    const noFile = errData(dir, 'px_render_diff', { png: 'same.png', tile_col: 0, tile_row: 0 });
    expect(noFile.code).toBe('E_USAGE');
    expect(noFile.message).toBe('Missing --file');

    writeFileSync(join(dir, 'tiny.png'), encodePng(2, 2, new Uint8Array(16)));
    const size = errData(dir, 'px_render_diff', {
      file: 'explicit.px.json',
      png: 'tiny.png',
      tile_col: 0,
      tile_row: 0,
    });
    expect(size.code).toBe('E_DIFF_SIZE');
  });

  it('non-tile render-diff is unchanged and carries no rect', () => {
    const dir = fixture();
    writePngVariant(dir, 'same.png', () => undefined);
    const payload = okData(dir, 'px_render_diff', { file: 'explicit.px.json', png: 'same.png' });
    expect(payload).toMatchObject({ equal: true, total: 256, mismatched: 0, bounds: null });
    expect(payload).not.toHaveProperty('rect');
  });
});

describe('schemas and non-tile regressions', () => {
  it('the tool count stays 17 and the three verbs declare the tile parameters', () => {
    expect(TOOL_DEFINITIONS).toHaveLength(17);
    for (const name of ['px_crop', 'px_histogram', 'px_render_diff']) {
      const tool = TOOL_DEFINITIONS.find((entry) => entry.name === name);
      expect(tool).toBeDefined();
      const properties = tool?.inputSchema.properties ?? {};
      for (const property of ['layer', 'tile_col', 'tile_row', 'sub_rect']) {
        expect(properties).toHaveProperty(property);
      }
    }
    const crop = TOOL_DEFINITIONS.find((entry) => entry.name === 'px_crop');
    expect(crop?.inputSchema.required).toEqual(['out']);
    const histogram = TOOL_DEFINITIONS.find((entry) => entry.name === 'px_histogram');
    expect(histogram?.inputSchema.required).toEqual([]);
    const diff = TOOL_DEFINITIONS.find((entry) => entry.name === 'px_render_diff');
    expect(diff?.inputSchema.required).toEqual(['file', 'png']);
  });

  it('non-tile px_histogram matches the CLI payload exactly', async () => {
    const dir = fixture();
    const viaMcp = okData(dir, 'px_histogram', { file: 'explicit.px.json', region: '8,0,8,8' });
    const out = io(dir);
    const code = await runCli(
      ['histogram', '--file', 'explicit.px.json', '--region', '8,0,8,8'],
      out,
    );
    expect(code).toBe(0);
    const viaCli = JSON.parse(out.state.text) as Record<string, unknown>;
    expect(viaMcp).toEqual(viaCli);
  });
});
