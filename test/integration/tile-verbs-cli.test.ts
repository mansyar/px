/**
 * P2.T1 (track 20261212-tilemap-crop-diff-histogram): the CLI mirror of
 * tile-addressed histogram / crop / render-diff. The flags
 * (--layer/--tile-col/--tile-row/--sub-rect) scope each verb to the addressed
 * cell through the shared core, with the Phase-1 MCP ordering and wording:
 * usage shape, per-verb required/source shape, PNG refusal, sub-rect parse,
 * scope resolution. Payloads gain the resolved scope as `rect`; non-tile
 * payloads are unchanged (render-diff keeps no `rect` key).
 *
 * Fixture mirrors the Phase-1 MCP test: 16x16 canvas, 8x8 tiles, tileset
 * [grass, stone], explicit grid [[grass, stone], [stone, empty]]. Cell (1,0)
 * is stone.t0 #888888 except the marker pixel (10,2) stone.t1 #666666;
 * cell (1,1) is fully transparent.
 */

import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { type CliIo, runCli } from '../../src/cli/main.js';
import { callTool } from '../../src/mcp/tools.js';
import { decodePng, encodePng } from '../../src/render/png.js';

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

function recipeText(auto: boolean): string {
  const tilemap: Record<string, unknown> = auto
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
      };
  return JSON.stringify({
    version: '1.5',
    meta: { name: 'tile-verbs-cli', width: 16, height: 16, alpha_mode: 'binary' },
    palette: {
      grass: { ramp: { t0: '#00aa00', t1: '#008800' } },
      stone: { ramp: { t0: '#888888', t1: '#666666' } },
    },
    parts: { grass: { material: 'grass' }, stone: { material: 'stone' } },
    anchors: {},
    tilemap,
    layers: [
      {
        id: 'base',
        ops: [
          { op: 'rect', x: 0, y: 0, w: 8, h: 8, color: 'grass.t0', part: 'grass' },
          { op: 'set_pixels', points: [[1, 1]], color: 'grass.t1', part: 'grass' },
          { op: 'rect', x: 8, y: 0, w: 8, h: 8, color: 'stone.t0', part: 'stone' },
          { op: 'set_pixels', points: [[10, 2]], color: 'stone.t1', part: 'stone' },
        ],
      },
    ],
  });
}

function fixture(): string {
  const dir = mkdtempSync(join(tmpdir(), 'px-cli-tile-verbs-'));
  dirs.push(dir);
  writeFileSync(join(dir, 'explicit.px.json'), recipeText(false));
  writeFileSync(join(dir, 'auto.px.json'), recipeText(true));
  return dir;
}

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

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

function errorOf(payload: Record<string, unknown>): Record<string, unknown> {
  return payload.error as Record<string, unknown>;
}

/** Renders the explicit fixture to base.png via the CLI render verb. */
async function renderBase(dir: string): Promise<void> {
  await runOk(dir, ['render', '--file', 'explicit.px.json', '--out', 'base.png']);
}

/** Writes a copy of base.png with one canvas pixel replaced by magenta. */
function tamper(dir: string, outName: string, x: number, y: number): void {
  const decoded = decodePng(new Uint8Array(readFileSync(join(dir, 'base.png'))));
  const rgba = Uint8Array.from(decoded.rgba);
  const offset = (y * decoded.width + x) * 4;
  rgba[offset] = 255;
  rgba[offset + 1] = 0;
  rgba[offset + 2] = 255;
  rgba[offset + 3] = 255;
  writeFileSync(join(dir, outName), encodePng(decoded.width, decoded.height, rgba));
}

function hexCounts(payload: Record<string, unknown>): Array<[unknown, unknown]> {
  const colors = payload.colors as Array<Record<string, unknown>>;
  return colors.map((entry) => [entry.hex, entry.count]);
}

describe('histogram tile addressing (CLI)', () => {
  it('counts only the explicit cell, with the scope rect after canvas', async () => {
    const dir = fixture();
    const payload = await runOk(dir, [
      'histogram',
      '--file',
      'explicit.px.json',
      '--tile-col',
      '1',
      '--tile-row',
      '0',
    ]);
    expect(Object.keys(payload)).toEqual([
      'v',
      'ok',
      'command',
      'source',
      'canvas',
      'rect',
      'total',
      'transparent',
      'painted',
      'colors',
    ]);
    const data = payload;
    expect(data.source).toEqual({ kind: 'recipe', file: 'explicit.px.json', frame: 0 });
    expect(data.canvas).toEqual({ width: 16, height: 16 });
    expect(data.rect).toEqual({ x: 8, y: 0, w: 8, h: 8 });
    expect(data.total).toBe(64);
    expect(data.painted).toBe(64);
    expect(data.transparent).toBe(0);
    expect(hexCounts(data)).toEqual([
      ['#888888', 63],
      ['#666666', 1],
    ]);
  });

  it('counts the auto-resolved cell and a sub-rect narrowed to the marker', async () => {
    const dir = fixture();
    const auto = await runOk(dir, [
      'histogram',
      '--file',
      'auto.px.json',
      '--tile-col',
      '1',
      '--tile-row',
      '0',
    ]);
    expect(auto.total).toBe(64);
    const sub = await runOk(dir, [
      'histogram',
      '--file',
      'explicit.px.json',
      '--tile-col',
      '1',
      '--tile-row',
      '0',
      '--sub-rect',
      '2,2,1,1',
    ]);
    const data = sub;
    expect(data.rect).toEqual({ x: 10, y: 2, w: 1, h: 1 });
    expect(data.total).toBe(1);
    expect(hexCounts(data)).toEqual([['#666666', 1]]);
  });

  it('counts the empty cell as fully transparent', async () => {
    const dir = fixture();
    const payload = await runOk(dir, [
      'histogram',
      '--file',
      'explicit.px.json',
      '--tile-col',
      '1',
      '--tile-row',
      '1',
    ]);
    const data = payload;
    expect(data.rect).toEqual({ x: 8, y: 8, w: 8, h: 8 });
    expect(data.total).toBe(64);
    expect(data.transparent).toBe(64);
    expect(data.painted).toBe(0);
  });

  it('refuses tile addressing against a PNG source with the recipe hint', async () => {
    const dir = fixture();
    await renderBase(dir);
    const { code, payload } = await runRaw(dir, [
      'histogram',
      '--png',
      'base.png',
      '--tile-col',
      '1',
      '--tile-row',
      '0',
    ]);
    expect(code).toBe(1);
    expect(errorOf(payload).code).toBe('E_BAD_PARAM');
    expect(errorOf(payload).message).toContain('PNG has no tilemap');
    expect(errorOf(payload).hint).toContain('read the PNG with region');
  });
});

describe('crop tile addressing (CLI)', () => {
  it('writes the exact cell crop and echoes the scope rect', async () => {
    const dir = fixture();
    const payload = await runOk(dir, [
      'crop',
      '--file',
      'explicit.px.json',
      '--tile-col',
      '1',
      '--tile-row',
      '0',
      '--out',
      'cell.png',
    ]);
    const data = payload;
    expect(data.rect).toEqual({ x: 8, y: 0, w: 8, h: 8 });
    expect(data.width).toBe(8);
    expect(data.height).toBe(8);
    const decoded = decodePng(new Uint8Array(readFileSync(join(dir, 'cell.png'))));
    expect(decoded.width).toBe(8);
    expect(decoded.height).toBe(8);
    const at = (x: number, y: number): number[] => {
      const offset = (y * 8 + x) * 4;
      return [...decoded.rgba.slice(offset, offset + 4)];
    };
    expect(at(0, 0)).toEqual([0x88, 0x88, 0x88, 255]);
    expect(at(2, 2)).toEqual([0x66, 0x66, 0x66, 255]);
  });

  it('writes a sub-rect crop through the auto tilemap', async () => {
    const dir = fixture();
    const payload = await runOk(dir, [
      'crop',
      '--file',
      'auto.px.json',
      '--tile-col',
      '1',
      '--tile-row',
      '0',
      '--sub-rect',
      '2,2,1,1',
      '--out',
      'marker.png',
    ]);
    const data = payload;
    expect(data.rect).toEqual({ x: 10, y: 2, w: 1, h: 1 });
    expect(data.width).toBe(1);
    expect(data.height).toBe(1);
    const decoded = decodePng(new Uint8Array(readFileSync(join(dir, 'marker.png'))));
    expect([...decoded.rgba]).toEqual([0x66, 0x66, 0x66, 255]);
  });

  it('produces bytes identical to the equivalent --region crop', async () => {
    const dir = fixture();
    await runOk(dir, [
      'crop',
      '--file',
      'explicit.px.json',
      '--tile-col',
      '1',
      '--tile-row',
      '0',
      '--out',
      'by-tile.png',
    ]);
    await runOk(dir, [
      'crop',
      '--file',
      'explicit.px.json',
      '--region',
      '8,0,8,8',
      '--out',
      'by-region.png',
    ]);
    expect(
      readFileSync(join(dir, 'by-tile.png')).equals(readFileSync(join(dir, 'by-region.png'))),
    ).toBe(true);
  });

  it('refuses a PNG source and a missing --out', async () => {
    const dir = fixture();
    await renderBase(dir);
    const refused = await runRaw(dir, [
      'crop',
      '--png',
      'base.png',
      '--tile-col',
      '1',
      '--tile-row',
      '0',
      '--out',
      'x.png',
    ]);
    expect(refused.code).toBe(1);
    expect(errorOf(refused.payload).code).toBe('E_BAD_PARAM');
    expect(errorOf(refused.payload).message).toContain('PNG has no tilemap');
    expect(existsSync(join(dir, 'x.png'))).toBe(false);
    const missing = await runRaw(dir, [
      'crop',
      '--file',
      'explicit.px.json',
      '--tile-col',
      '1',
      '--tile-row',
      '0',
    ]);
    expect(missing.code).toBe(1);
    expect(errorOf(missing.payload).code).toBe('E_USAGE');
    expect(errorOf(missing.payload).message).toBe('Missing --out');
    expect(errorOf(missing.payload).hint).toContain('tile_col');
    expect(errorOf(missing.payload).hint).not.toContain('--region x,y,w,h');
  });
});

describe('render-diff tile addressing (CLI)', () => {
  it('scopes the comparison to the cell and adds rect after canvas', async () => {
    const dir = fixture();
    await renderBase(dir);
    const scoped = await runOk(dir, [
      'render-diff',
      '--file',
      'explicit.px.json',
      '--png',
      'base.png',
      '--tile-col',
      '1',
      '--tile-row',
      '0',
    ]);
    const data = scoped;
    expect(Object.keys(data).slice(3, 7)).toEqual(['source', 'png', 'canvas', 'rect']);
    expect(data.rect).toEqual({ x: 8, y: 0, w: 8, h: 8 });
    expect(data.equal).toBe(true);
    expect(data.total).toBe(64);
    expect(data.mismatched).toBe(0);
    expect(data.bounds).toBeNull();
    const unscoped = await runOk(dir, [
      'render-diff',
      '--file',
      'explicit.px.json',
      '--png',
      'base.png',
    ]);
    const whole = unscoped;
    expect('rect' in whole).toBe(false);
    expect(whole.total).toBe(256);
  });

  it('reports a tampered marker inside the cell with canvas bounds', async () => {
    const dir = fixture();
    await renderBase(dir);
    tamper(dir, 'tampered.png', 10, 2);
    const payload = await runOk(dir, [
      'render-diff',
      '--file',
      'explicit.px.json',
      '--png',
      'tampered.png',
      '--tile-col',
      '1',
      '--tile-row',
      '0',
    ]);
    const data = payload;
    expect(data.equal).toBe(false);
    expect(data.total).toBe(64);
    expect(data.mismatched).toBe(1);
    expect(data.bounds).toEqual({ x: 10, y: 2, width: 1, height: 1 });
  });

  it('ignores tampering outside the addressed cell', async () => {
    const dir = fixture();
    await renderBase(dir);
    tamper(dir, 'outside.png', 0, 0);
    const scoped = await runOk(dir, [
      'render-diff',
      '--file',
      'explicit.px.json',
      '--png',
      'outside.png',
      '--tile-col',
      '1',
      '--tile-row',
      '0',
    ]);
    const data = scoped;
    expect(data.equal).toBe(true);
    expect(data.mismatched).toBe(0);
    const unscoped = await runOk(dir, [
      'render-diff',
      '--file',
      'explicit.px.json',
      '--png',
      'outside.png',
    ]);
    const whole = unscoped;
    expect(whole.equal).toBe(false);
    expect(whole.bounds).toEqual({ x: 0, y: 0, width: 1, height: 1 });
  });
});

describe('tile addressing usage and scope errors (CLI)', () => {
  it('rejects a half pair and a lone sub-rect before per-verb checks', async () => {
    const dir = fixture();
    const half = await runRaw(dir, ['histogram', '--file', 'explicit.px.json', '--tile-col', '1']);
    expect(half.code).toBe(1);
    expect(errorOf(half.payload).code).toBe('E_USAGE');
    expect(errorOf(half.payload).message).toBe('Pass tile_col and tile_row together');
    const lone = await runRaw(dir, ['crop', '--file', 'explicit.px.json', '--sub-rect', '0,0,1,1']);
    expect(lone.code).toBe(1);
    expect(errorOf(lone.payload).code).toBe('E_USAGE');
    expect(errorOf(lone.payload).message).toBe('sub_rect requires tile_col and tile_row');
  });

  it('rejects region combined with tile addressing on every verb', async () => {
    const dir = fixture();
    await renderBase(dir);
    const cases: string[][] = [
      [
        'histogram',
        '--file',
        'explicit.px.json',
        '--region',
        '8,0,8,8',
        '--tile-col',
        '1',
        '--tile-row',
        '0',
      ],
      [
        'crop',
        '--file',
        'explicit.px.json',
        '--region',
        '8,0,8,8',
        '--tile-col',
        '1',
        '--tile-row',
        '0',
        '--out',
        'x.png',
      ],
      [
        'render-diff',
        '--file',
        'explicit.px.json',
        '--png',
        'base.png',
        '--region',
        '8,0,8,8',
        '--tile-col',
        '1',
        '--tile-row',
        '0',
      ],
    ];
    for (const args of cases) {
      const { code, payload } = await runRaw(dir, args);
      expect(code, args.join(' ')).toBe(1);
      expect(errorOf(payload).code).toBe('E_USAGE');
      expect(errorOf(payload).message).toBe('Pass either region or tile addressing, not both');
    }
  });

  it('rejects malformed sub-rect values with the shared wording', async () => {
    const dir = fixture();
    const shape = await runRaw(dir, [
      'histogram',
      '--file',
      'explicit.px.json',
      '--tile-col',
      '1',
      '--tile-row',
      '0',
      '--sub-rect',
      '1,2',
    ]);
    expect(shape.code).toBe(1);
    expect(errorOf(shape.payload).code).toBe('E_USAGE');
    expect(errorOf(shape.payload).message).toBe('sub_rect is not x,y,w,h: "1,2"');
    const fractional = await runRaw(dir, [
      'histogram',
      '--file',
      'explicit.px.json',
      '--tile-col',
      '1',
      '--tile-row',
      '0',
      '--sub-rect',
      'a,b,c,d',
    ]);
    expect(fractional.code).toBe(1);
    expect(errorOf(fractional.payload).code).toBe('E_USAGE');
    expect(errorOf(fractional.payload).message).toBe('sub_rect contains a non-integer: "a,b,c,d"');
  });

  it('surfaces core scope errors unclamped and the source-shape error', async () => {
    const dir = fixture();
    const range = await runRaw(dir, [
      'histogram',
      '--file',
      'explicit.px.json',
      '--tile-col',
      '5',
      '--tile-row',
      '0',
    ]);
    expect(range.code).toBe(1);
    expect(errorOf(range.payload).code).toBe('E_BAD_PARAM');
    const source = await runRaw(dir, ['histogram', '--tile-col', '1', '--tile-row', '0']);
    expect(source.code).toBe(1);
    expect(errorOf(source.payload).code).toBe('E_USAGE');
    expect(errorOf(source.payload).message).toBe('Pass exactly one of --file or --png');
  });
});

function envelopeText(result: ReturnType<typeof callTool>): string {
  const block = result.content[0];
  return block?.type === 'text' ? block.text : '{}';
}

describe('CLI/MCP parity for tile-addressed verbs', () => {
  it('px_histogram returns the CLI payload byte-for-byte in the envelope', async () => {
    const dir = fixture();
    const cli = await runOk(dir, [
      'histogram',
      '--file',
      'explicit.px.json',
      '--tile-col',
      '1',
      '--tile-row',
      '0',
      '--sub-rect',
      '2,2,1,1',
    ]);
    const result = callTool(
      'px_histogram',
      { file: 'explicit.px.json', tile_col: 1, tile_row: 0, sub_rect: '2,2,1,1' },
      { cwd: dir },
    );
    expect(result.isError).toBeUndefined();
    const envelope = JSON.parse(envelopeText(result)) as Record<string, unknown>;
    expect(envelope).toEqual(cli);
  });

  it('px_render_diff scoped payload matches the CLI, rect included', async () => {
    const dir = fixture();
    await renderBase(dir);
    tamper(dir, 'tampered.png', 10, 2);
    const cli = await runOk(dir, [
      'render-diff',
      '--file',
      'explicit.px.json',
      '--png',
      'tampered.png',
      '--tile-col',
      '1',
      '--tile-row',
      '0',
    ]);
    const result = callTool(
      'px_render_diff',
      { file: 'explicit.px.json', png: 'tampered.png', tile_col: 1, tile_row: 0 },
      { cwd: dir },
    );
    expect(result.isError).toBeUndefined();
    const envelope = JSON.parse(envelopeText(result)) as Record<string, unknown>;
    expect(envelope).toEqual(cli);
  });

  it('px_crop through MCP writes the same PNG the CLI writes', async () => {
    const dir = fixture();
    const result = callTool(
      'px_crop',
      { file: 'explicit.px.json', tile_col: 1, tile_row: 0, out: 'mcp-cell.png' },
      { cwd: dir },
    );
    expect(result.isError).toBeUndefined();
    await runOk(dir, [
      'crop',
      '--file',
      'explicit.px.json',
      '--tile-col',
      '1',
      '--tile-row',
      '0',
      '--out',
      'cli-cell.png',
    ]);
    expect(
      readFileSync(join(dir, 'mcp-cell.png')).equals(readFileSync(join(dir, 'cli-cell.png'))),
    ).toBe(true);
  });
});
