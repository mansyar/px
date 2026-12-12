/**
 * P2.T1: the inspect-pixels CLI mirror of tile addressing. The flags
 * (--layer/--tile-col/--tile-row/--sub-rect) route through the same core
 * query as the MCP path (Phase 1), so the success payload carries the
 * additive `tile` identity between `canvas` and `rect`, and every bad
 * address is the same structured `E_*` error. Fixtures mirror the MCP
 * tile tests: 16x16 canvas, 8x8 tiles, tileset [grass, stone], with a
 * known stone.t1 marker pixel at (10,2) inside cell (1,0).
 */

import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { type CliIo, runCli } from '../../src/cli/main.js';

const dirs: string[] = [];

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

function tilemap(auto: boolean): Record<string, unknown> {
  const base = {
    tile_width: 8,
    tile_height: 8,
    columns: 2,
    rows: 2,
    tileset: ['grass', 'stone'],
  };
  return auto
    ? {
        ...base,
        terrain: [
          ['grass', 'stone'],
          ['stone', null],
        ],
        auto: { grass: { '0': 0 }, stone: { '4': 1, '32': 1 } },
      }
    : {
        ...base,
        tiles: [
          [0, 1],
          [1, -1],
        ],
      };
}

function recipeText(auto: boolean): string {
  return JSON.stringify({
    version: '1.5',
    meta: { name: 'tiles', width: 16, height: 16, alpha_mode: 'binary' },
    palette: {
      grass: { ramp: { t0: '#00aa00', t1: '#008800' } },
      stone: { ramp: { t0: '#888888', t1: '#666666' } },
    },
    parts: { grass: { material: 'grass' }, stone: { material: 'stone' } },
    anchors: {},
    tilemap: tilemap(auto),
    layers: [
      {
        id: 'base',
        ops: [
          { op: 'rect', x: 0, y: 0, w: 8, h: 8, color: 'grass.t0', part: 'grass' },
          { op: 'rect', x: 8, y: 0, w: 8, h: 8, color: 'stone.t0', part: 'stone' },
          { op: 'set_pixels', points: [[10, 2]], color: 'stone.t1', part: 'stone' },
        ],
      },
    ],
  });
}

function plainRecipeText(): string {
  return JSON.stringify({
    version: '1.4',
    meta: { name: 'plain', width: 16, height: 16, alpha_mode: 'binary' },
    palette: { c: { colors: ['#ff0000'] } },
    layers: [{ id: 'base', ops: [{ op: 'rect', x: 0, y: 0, w: 8, h: 8, color: 'c.0' }] }],
  });
}

function fixture(): string {
  const dir = mkdtempSync(join(tmpdir(), 'px-cli-inspect-tile-'));
  dirs.push(dir);
  writeFileSync(join(dir, 'tiles.px.json'), recipeText(false));
  writeFileSync(join(dir, 'auto.px.json'), recipeText(true));
  writeFileSync(join(dir, 'plain.px.json'), plainRecipeText());
  return dir;
}

async function runOk(dir: string, args: string[]): Promise<Record<string, unknown>> {
  const out = io(dir);
  const code = runCli(args, out);
  expect(code, out.state.text).toBe(0);
  const payload = JSON.parse(out.state.text) as Record<string, unknown>;
  expect(payload.ok).toBe(true);
  return payload;
}

async function runRaw(
  dir: string,
  args: string[],
): Promise<{ code: number; payload: Record<string, unknown> }> {
  const out = io(dir);
  const code = runCli(args, out);
  return { code, payload: JSON.parse(out.state.text) as Record<string, unknown> };
}

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe('inspect-pixels tile addressing (CLI)', () => {
  it('explicit cell returns source identity plus the rendered cell pixels', async () => {
    const dir = fixture();
    const payload = await runOk(dir, [
      'inspect-pixels',
      '--file',
      'tiles.px.json',
      '--tile-col',
      '1',
      '--tile-row',
      '0',
    ]);
    expect(payload.command).toBe('inspect-pixels');
    expect(payload.source).toEqual({ kind: 'recipe', file: 'tiles.px.json', frame: 0 });
    expect(payload.canvas).toEqual({ width: 16, height: 16 });
    expect(payload.tile).toEqual({
      layer: 'tilemap',
      col: 1,
      row: 0,
      kind: 'explicit',
      index: 1,
      source: 'stone',
    });
    expect(payload.rect).toEqual({ x: 8, y: 0, w: 8, h: 8 });
    expect(payload.counts).toEqual({ pixels: 64, transparent: 0, painted: 64 });
    const pixels = payload.pixels as Array<Record<string, unknown>>;
    expect(pixels).toHaveLength(64);
    expect(pixels[0]).toMatchObject({ x: 8, y: 0, hex: '#888888' });
    expect(pixels[18]).toMatchObject({ x: 10, y: 2, hex: '#666666' });
  });

  it('accepts the explicit --layer tilemap reference and empty cells report null source', async () => {
    const dir = fixture();
    const grass = await runOk(dir, [
      'inspect-pixels',
      '--file',
      'tiles.px.json',
      '--layer',
      'tilemap',
      '--tile-col',
      '0',
      '--tile-row',
      '0',
    ]);
    expect(grass.tile).toEqual({
      layer: 'tilemap',
      col: 0,
      row: 0,
      kind: 'explicit',
      index: 0,
      source: 'grass',
    });
    const empty = await runOk(dir, [
      'inspect-pixels',
      '--file',
      'tiles.px.json',
      '--tile-col',
      '1',
      '--tile-row',
      '1',
    ]);
    expect(empty.tile).toEqual({
      layer: 'tilemap',
      col: 1,
      row: 1,
      kind: 'explicit',
      index: -1,
      source: null,
    });
    expect(empty.counts).toEqual({ pixels: 64, transparent: 64, painted: 0 });
  });

  it('auto cell returns terrain plus the neighbor-mask variant', async () => {
    const dir = fixture();
    const stone = await runOk(dir, [
      'inspect-pixels',
      '--file',
      'auto.px.json',
      '--layer',
      'tilemap',
      '--tile-col',
      '1',
      '--tile-row',
      '0',
    ]);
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
    const grass = await runOk(dir, [
      'inspect-pixels',
      '--file',
      'auto.px.json',
      '--tile-col',
      '0',
      '--tile-row',
      '0',
    ]);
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
    const empty = await runOk(dir, [
      'inspect-pixels',
      '--file',
      'auto.px.json',
      '--tile-col',
      '1',
      '--tile-row',
      '1',
    ]);
    expect(empty.tile).toEqual({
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

  it('sub-cell rect returns exactly the requested pixels', async () => {
    const dir = fixture();
    const payload = await runOk(dir, [
      'inspect-pixels',
      '--file',
      'tiles.px.json',
      '--tile-col',
      '1',
      '--tile-row',
      '0',
      '--sub-rect',
      '2,2,2,1',
    ]);
    expect(payload.rect).toEqual({ x: 10, y: 2, w: 2, h: 1 });
    expect(payload.pixels).toEqual([
      { x: 10, y: 2, index: 3, hex: '#666666', rgba: [102, 102, 102, 255] },
      { x: 11, y: 2, index: 2, hex: '#888888', rgba: [136, 136, 136, 255] },
    ]);
    expect(payload.counts).toEqual({ pixels: 2, transparent: 0, painted: 2 });
  });

  it('non-tile queries on a tilemap recipe keep the old payload (no tile key)', async () => {
    const dir = fixture();
    const payload = await runOk(dir, [
      'inspect-pixels',
      '--file',
      'tiles.px.json',
      '--region',
      '8,0,1,1',
    ]);
    expect(Object.hasOwn(payload, 'tile')).toBe(false);
    expect(payload.pixels).toEqual([
      { x: 8, y: 0, index: 2, hex: '#888888', rgba: [136, 136, 136, 255] },
    ]);
  });
});

describe('inspect-pixels tile addressing (CLI errors)', () => {
  const cases: Array<{ name: string; args: string[]; code: string; message?: string }> = [
    {
      name: 'out-of-grid cell',
      args: ['inspect-pixels', '--file', 'tiles.px.json', '--tile-col', '2', '--tile-row', '0'],
      code: 'E_BAD_PARAM',
      message: 'col 0..1',
    },
    {
      name: 'negative cell',
      args: ['inspect-pixels', '--file', 'tiles.px.json', '--tile-col', '-1', '--tile-row', '0'],
      code: 'E_BAD_PARAM',
    },
    {
      name: 'non-integer cell',
      args: ['inspect-pixels', '--file', 'tiles.px.json', '--tile-col', '0.5', '--tile-row', '0'],
      code: 'E_BAD_PARAM',
      message: 'not an integer',
    },
    {
      name: 'declared non-tilemap layer',
      args: [
        'inspect-pixels',
        '--file',
        'tiles.px.json',
        '--layer',
        'base',
        '--tile-col',
        '0',
        '--tile-row',
        '0',
      ],
      code: 'E_BAD_PARAM',
      message: 'not a tilemap layer',
    },
    {
      name: 'unknown layer',
      args: [
        'inspect-pixels',
        '--file',
        'tiles.px.json',
        '--layer',
        'nope',
        '--tile-col',
        '0',
        '--tile-row',
        '0',
      ],
      code: 'E_NO_SUCH_LAYER',
      message: '"nope"',
    },
    {
      name: 'PNG tile addressing is refused before decode',
      args: ['inspect-pixels', '--png', 'tiles.px.json', '--tile-col', '0', '--tile-row', '0'],
      code: 'E_BAD_PARAM',
      message: 'PNG has no tilemap',
    },
    {
      name: 'partial sub-cell rect is never clamped',
      args: [
        'inspect-pixels',
        '--file',
        'tiles.px.json',
        '--tile-col',
        '1',
        '--tile-row',
        '0',
        '--sub-rect',
        '7,0,2,1',
      ],
      code: 'E_BAD_PARAM',
      message: 'not inside cell (1, 0)',
    },
    {
      name: 'half-addressed cell',
      args: ['inspect-pixels', '--file', 'tiles.px.json', '--tile-col', '1'],
      code: 'E_USAGE',
    },
    {
      name: 'sub-rect without a cell',
      args: ['inspect-pixels', '--file', 'tiles.px.json', '--sub-rect', '0,0,1,1'],
      code: 'E_USAGE',
    },
    {
      name: 'region with tile addressing',
      args: [
        'inspect-pixels',
        '--file',
        'tiles.px.json',
        '--region',
        '0,0,1,1',
        '--tile-col',
        '0',
        '--tile-row',
        '0',
      ],
      code: 'E_USAGE',
    },
    {
      name: 'malformed sub-rect',
      args: [
        'inspect-pixels',
        '--file',
        'tiles.px.json',
        '--tile-col',
        '0',
        '--tile-row',
        '0',
        '--sub-rect',
        '0,0,1',
      ],
      code: 'E_USAGE',
      message: 'sub_rect is not x,y,w,h',
    },
    {
      name: 'sub-rect with an empty component',
      args: [
        'inspect-pixels',
        '--file',
        'tiles.px.json',
        '--tile-col',
        '0',
        '--tile-row',
        '0',
        '--sub-rect',
        '0,,1,1',
      ],
      code: 'E_USAGE',
      message: 'sub_rect contains a non-integer',
    },
    {
      name: 'recipe without a tilemap',
      args: ['inspect-pixels', '--file', 'plain.px.json', '--tile-col', '0', '--tile-row', '0'],
      code: 'E_BAD_PARAM',
      message: 'no tilemap layer',
    },
  ];

  for (const { name, args, code, message } of cases) {
    it(`${name} is ${code}`, async () => {
      const dir = fixture();
      const { code: exit, payload } = await runRaw(dir, args);
      expect(exit).toBe(1);
      expect(payload.ok).toBe(false);
      expect(payload.command).toBe('inspect-pixels');
      const error = payload.error as { code: string; message: string };
      expect(error.code).toBe(code);
      if (message !== undefined) {
        expect(error.message).toContain(message);
      }
    });
  }
});
