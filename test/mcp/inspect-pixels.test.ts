/**
 * P1.T3: px_inspect_pixels and px_histogram are thin argv adapters; their MCP
 * payloads must match the CLI envelopes for the same inputs exactly.
 */

import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { type CliIo, runCli } from '../../src/cli/main.js';
import { callTool } from '../../src/mcp/tools.js';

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

function recipeText(): string {
  return JSON.stringify({
    version: '1.4',
    meta: { name: 'dots', width: 8, height: 8, alpha_mode: 'binary' },
    palette: { c: { colors: ['#ff0000', '#00ff00'] } },
    layers: [
      {
        id: 'base',
        ops: [
          ['set_pixels', [[0, 0]], 'c.0'],
          ['set_pixels', [[7, 0]], 'c.1'],
        ],
      },
    ],
  });
}

function fixture(): string {
  const dir = mkdtempSync(join(tmpdir(), 'px-mcp-inspect-pixels-'));
  dirs.push(dir);
  writeFileSync(join(dir, 'dots.px.json'), recipeText());
  return dir;
}

function mcpData(
  dir: string,
  tool: string,
  args: Record<string, unknown>,
): Record<string, unknown> {
  const result = callTool(tool, args, { cwd: dir });
  const text = (result.content[0] as { text: string }).text;
  const payload = JSON.parse(text) as Record<string, unknown>;
  expect(payload.ok).toBe(true);
  return payload;
}

async function cliData(dir: string, args: string[]): Promise<Record<string, unknown>> {
  const out = io(dir);
  const code = await runCli(args, out);
  expect(code).toBe(0);
  return JSON.parse(out.state.text) as Record<string, unknown>;
}

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe('px_inspect_pixels', () => {
  it('matches the inspect-pixels CLI payload for the same inputs', async () => {
    const dir = fixture();
    const viaMcp = mcpData(dir, 'px_inspect_pixels', { file: 'dots.px.json', region: '7,0,1,1' });
    const viaCli = await cliData(dir, [
      'inspect-pixels',
      '--file',
      'dots.px.json',
      '--region',
      '7,0,1,1',
    ]);
    expect(viaMcp).toEqual(viaCli);
    expect(viaMcp.pixels).toEqual([
      { x: 7, y: 0, index: 1, hex: '#00ff00', rgba: [0, 255, 0, 255] },
    ]);
  });

  it('accepts a --png path through the MCP tool', () => {
    const dir = fixture();
    writeFileSync(join(dir, 'note.txt'), 'not a png');
    const result = callTool('px_inspect_pixels', { png: 'note.txt' }, { cwd: dir });
    const payload = JSON.parse((result.content[0] as { text: string }).text) as Record<
      string,
      unknown
    >;
    expect(payload.ok).toBe(false);
    expect((payload.error as { code: string }).code).toBe('E_BAD_PARAM');
  });
});

describe('px_inspect_pixels tile addressing', () => {
  function tileRecipeText(auto: boolean): string {
    return JSON.stringify({
      version: '1.5',
      meta: { name: 'tiles', width: 16, height: 16, alpha_mode: 'binary' },
      palette: {
        grass: { ramp: { t0: '#00aa00', t1: '#008800' } },
        stone: { ramp: { t0: '#888888', t1: '#666666' } },
      },
      parts: { grass: { material: 'grass' }, stone: { material: 'stone' } },
      anchors: {},
      tilemap: auto
        ? {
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
          }
        : {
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

  function tileFixture(auto = false): string {
    const dir = mkdtempSync(join(tmpdir(), 'px-mcp-inspect-tile-'));
    dirs.push(dir);
    writeFileSync(join(dir, 'tiles.px.json'), tileRecipeText(auto));
    return dir;
  }

  function mcpRaw(
    dir: string,
    args: Record<string, unknown>,
  ): { payload: Record<string, unknown>; isError: boolean } {
    const result = callTool('px_inspect_pixels', args, { cwd: dir });
    const payload = JSON.parse((result.content[0] as { text: string }).text) as Record<
      string,
      unknown
    >;
    return { payload, isError: result.isError === true };
  }

  it('AC-1: explicit tile_col/tile_row returns identity plus the cell pixels', () => {
    const dir = tileFixture();
    const { payload, isError } = mcpRaw(dir, { file: 'tiles.px.json', tile_col: 1, tile_row: 0 });
    expect(isError).toBe(false);
    expect(payload).toMatchObject({
      v: 1,
      ok: true,
      command: 'inspect-pixels',
      source: { kind: 'recipe', file: 'tiles.px.json', frame: 0 },
      canvas: { width: 16, height: 16 },
      tile: { layer: 'tilemap', col: 1, row: 0, kind: 'explicit', index: 1, source: 'stone' },
      rect: { x: 8, y: 0, w: 8, h: 8 },
      counts: { pixels: 64, transparent: 0, painted: 64 },
    });
    const pixels = payload.pixels as Array<Record<string, unknown>>;
    expect(pixels[0]).toMatchObject({ x: 8, y: 0, hex: '#888888' });
    expect(pixels[18]).toMatchObject({ x: 10, y: 2, hex: '#666666' });
  });

  it('AC-2: auto tiles report terrain and neighbor mask', () => {
    const dir = tileFixture(true);
    const { payload } = mcpRaw(dir, {
      file: 'tiles.px.json',
      layer: 'tilemap',
      tile_col: 1,
      tile_row: 0,
    });
    expect(payload.tile).toEqual({
      layer: 'tilemap',
      col: 1,
      row: 0,
      kind: 'auto',
      index: 1,
      source: 'stone',
      terrain: 'stone',
      mask: 32,
    });
  });

  it('AC-3: sub_rect narrows the read inside the cell', () => {
    const dir = tileFixture();
    const { payload } = mcpRaw(dir, {
      file: 'tiles.px.json',
      tile_col: 1,
      tile_row: 0,
      sub_rect: '2,2,2,1',
    });
    expect(payload.rect).toEqual({ x: 10, y: 2, w: 2, h: 1 });
    expect(payload.pixels).toEqual([
      { x: 10, y: 2, index: 3, hex: '#666666', rgba: [102, 102, 102, 255] },
      { x: 11, y: 2, index: 2, hex: '#888888', rgba: [136, 136, 136, 255] },
    ]);
  });

  it('non-tile queries on a tilemap recipe stay byte-shaped (no tile key)', () => {
    const dir = tileFixture();
    const { payload } = mcpRaw(dir, { file: 'tiles.px.json', region: '8,0,1,1' });
    expect(payload.ok).toBe(true);
    expect(Object.hasOwn(payload, 'tile')).toBe(false);
  });

  it('AC-4: structured errors for bad tile addresses, each naming its code', () => {
    const dir = tileFixture();
    const cases: Array<{ args: Record<string, unknown>; code: string }> = [
      { args: { file: 'tiles.px.json', tile_col: 2, tile_row: 0 }, code: 'E_BAD_PARAM' },
      { args: { file: 'tiles.px.json', tile_col: 1 }, code: 'E_USAGE' },
      { args: { file: 'tiles.px.json', sub_rect: '0,0,1,1' }, code: 'E_USAGE' },
      {
        args: { file: 'tiles.px.json', tile_col: 0, tile_row: 0, sub_rect: '0,,1,1' },
        code: 'E_USAGE',
      },
      {
        args: { file: 'tiles.px.json', tile_col: 0, tile_row: 0, region: '0,0,1,1' },
        code: 'E_USAGE',
      },
      {
        args: { file: 'tiles.px.json', tile_col: 1, tile_row: 0, sub_rect: '7,0,2,1' },
        code: 'E_BAD_PARAM',
      },
      {
        args: { file: 'tiles.px.json', layer: 'base', tile_col: 0, tile_row: 0 },
        code: 'E_BAD_PARAM',
      },
      {
        args: { file: 'tiles.px.json', layer: 'nope', tile_col: 0, tile_row: 0 },
        code: 'E_NO_SUCH_LAYER',
      },
      { args: { png: 'tiles.px.json', tile_col: 0, tile_row: 0 }, code: 'E_BAD_PARAM' },
    ];
    for (const { args, code } of cases) {
      const { payload, isError } = mcpRaw(dir, args);
      expect(payload.ok, JSON.stringify(args)).toBe(false);
      expect(payload.command).toBe('inspect-pixels');
      expect((payload.error as { code: string }).code).toBe(code);
      expect(isError).toBe(true);
    }
    const oob = mcpRaw(dir, { file: 'tiles.px.json', tile_col: 2, tile_row: 0 });
    expect((oob.payload.error as { message: string }).message).toContain('col 0..1');
  });
});

describe('px_histogram', () => {
  it('matches the histogram CLI payload for the same inputs', async () => {
    const dir = fixture();
    const viaMcp = mcpData(dir, 'px_histogram', { file: 'dots.px.json' });
    const viaCli = await cliData(dir, ['histogram', '--file', 'dots.px.json']);
    expect(viaMcp).toEqual(viaCli);
    expect(viaMcp.colors).toEqual([
      { index: -1, hex: null, alpha: 0, count: 62 },
      { index: 1, hex: '#00ff00', alpha: 255, count: 1 },
      { index: 0, hex: '#ff0000', alpha: 255, count: 1 },
    ]);
  });
});
