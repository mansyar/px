/**
 * P2.T3 (track 20261212-tilemap-crop-diff-histogram, FR-6 / AC-6): the
 * end-to-end task scenario over one tilemap recipe, scripted across both
 * transports. The MCP `px_*` tile verbs and the CLI tile verbs are interleaved
 * step by step — render, per-cell histogram, per-cell and sub-rect crops,
 * a region-restricted diff against a tampered render, structured-error
 * cases, and a determinism repeat — asserting the two transports agree at
 * every step. Fixture mirrors test/mcp/tile-addressed-verbs.test.ts: 16x16
 * canvas, 8x8 tiles, tileset [grass, stone]; cell (1,0) is stone.t0 #888888
 * except the marker pixel (10,2) stone.t1 #666666.
 */

import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { type CliIo, runCli } from '../../src/cli/main.js';
import { callTool } from '../../src/mcp/tools.js';
import { decodePng, encodePng } from '../../src/render/png.js';

const dirs: string[] = [];

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

function explicitText(): string {
  return JSON.stringify({
    version: '1.5',
    meta: { name: 'tile-scenario', width: 16, height: 16, alpha_mode: 'binary' },
    palette: {
      grass: { ramp: { t0: '#00aa00', t1: '#008800' } },
      stone: { ramp: { t0: '#888888', t1: '#666666' } },
    },
    parts: { grass: { material: 'grass' }, stone: { material: 'stone' } },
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

function plainText(): string {
  return JSON.stringify({
    version: '1.4',
    meta: { name: 'plain', width: 8, height: 8, alpha_mode: 'binary' },
    palette: { c: { colors: ['#ff0000'] } },
    layers: [{ id: 'base', ops: [['set_pixels', [[0, 0]], 'c.0']] }],
  });
}

function fixture(): string {
  const dir = mkdtempSync(join(tmpdir(), 'px-tile-scenario-'));
  dirs.push(dir);
  writeFileSync(join(dir, 'tiles.px.json'), explicitText());
  writeFileSync(join(dir, 'plain.px.json'), plainText());
  return dir;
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

function cliOk(dir: string, args: string[]): Record<string, unknown> {
  const out = io(dir);
  const code = runCli(args, out);
  expect(code, out.state.text).toBe(0);
  return JSON.parse(out.state.text) as Record<string, unknown>;
}

function cliRaw(dir: string, args: string[]): { code: number; payload: Record<string, unknown> } {
  const out = io(dir);
  const code = runCli(args, out);
  return { code, payload: JSON.parse(out.state.text) as Record<string, unknown> };
}

function envelopeText(result: ReturnType<typeof callTool>): string {
  const block = result.content[0];
  return block?.type === 'text' ? block.text : '{}';
}

function mcpOk(
  dir: string,
  tool: string,
  params: Record<string, unknown>,
): Record<string, unknown> {
  const result = callTool(tool, params, { cwd: dir });
  expect(result.isError, JSON.stringify(result.content)).not.toBe(true);
  return JSON.parse(envelopeText(result)) as Record<string, unknown>;
}

function mcpErr(
  dir: string,
  tool: string,
  params: Record<string, unknown>,
): Record<string, unknown> {
  const result = callTool(tool, params, { cwd: dir });
  expect(result.isError).toBe(true);
  const envelope = JSON.parse(envelopeText(result)) as Record<string, unknown>;
  return envelope.error as Record<string, unknown>;
}

function errorOf(payload: Record<string, unknown>): Record<string, unknown> {
  return payload.error as Record<string, unknown>;
}

describe('AC-6 task scenario: tile-addressed verbs across MCP and CLI', () => {
  it('runs render -> histogram -> crop -> scoped diff -> errors -> determinism', () => {
    const dir = fixture();

    // 1. Render the tilemap recipe through MCP.
    const rendered = mcpOk(dir, 'px_render', { file: 'tiles.px.json', out: 'base.png' });
    expect(rendered.command).toBe('render');
    expect(existsSync(join(dir, 'base.png'))).toBe(true);

    // 2. Per-cell histogram over MCP, then the same scope over the CLI:
    //    identical envelopes, cell-scoped counts.
    const mcpHistogram = mcpOk(dir, 'px_histogram', {
      file: 'tiles.px.json',
      tile_col: 1,
      tile_row: 0,
    });
    expect(mcpHistogram.rect).toEqual({ x: 8, y: 0, w: 8, h: 8 });
    expect(mcpHistogram.total).toBe(64);
    expect(mcpHistogram.painted).toBe(64);
    const cliHistogram = cliOk(dir, [
      'histogram',
      '--file',
      'tiles.px.json',
      '--tile-col',
      '1',
      '--tile-row',
      '0',
    ]);
    expect(cliHistogram).toEqual(mcpHistogram);

    // 3. Per-cell crop over the CLI; byte-identical sub-rect marker crop
    //    through MCP and CLI.
    const cliCrop = cliOk(dir, [
      'crop',
      '--file',
      'tiles.px.json',
      '--tile-col',
      '1',
      '--tile-row',
      '0',
      '--out',
      'cell.png',
    ]);
    expect(cliCrop.rect).toEqual({ x: 8, y: 0, w: 8, h: 8 });
    const cell = decodePng(new Uint8Array(readFileSync(join(dir, 'cell.png'))));
    expect(cell.width).toBe(8);
    const markerOffset = (2 * 8 + 2) * 4;
    expect([...cell.rgba.slice(markerOffset, markerOffset + 4)]).toEqual([0x66, 0x66, 0x66, 255]);
    mcpOk(dir, 'px_crop', {
      file: 'tiles.px.json',
      tile_col: 1,
      tile_row: 0,
      sub_rect: '2,2,1,1',
      out: 'marker-mcp.png',
    });
    cliOk(dir, [
      'crop',
      '--file',
      'tiles.px.json',
      '--tile-col',
      '1',
      '--tile-row',
      '0',
      '--sub-rect',
      '2,2,1,1',
      '--out',
      'marker-cli.png',
    ]);
    expect(
      readFileSync(join(dir, 'marker-mcp.png')).equals(readFileSync(join(dir, 'marker-cli.png'))),
    ).toBe(true);

    // 4. Tamper the marker pixel in the render, then diff scoped to the
    //    cell through both transports: one mismatch at canvas (10,2).
    const decoded = decodePng(new Uint8Array(readFileSync(join(dir, 'base.png'))));
    const rgba = Uint8Array.from(decoded.rgba);
    const tamperOffset = (2 * decoded.width + 10) * 4;
    rgba[tamperOffset] = 255;
    rgba[tamperOffset + 1] = 0;
    rgba[tamperOffset + 2] = 255;
    rgba[tamperOffset + 3] = 255;
    writeFileSync(join(dir, 'tampered.png'), encodePng(decoded.width, decoded.height, rgba));
    const mcpDiff = mcpOk(dir, 'px_render_diff', {
      file: 'tiles.px.json',
      png: 'tampered.png',
      tile_col: 1,
      tile_row: 0,
    });
    expect(mcpDiff.rect).toEqual({ x: 8, y: 0, w: 8, h: 8 });
    expect(mcpDiff.total).toBe(64);
    expect(mcpDiff.mismatched).toBe(1);
    expect(mcpDiff.bounds).toEqual({ x: 10, y: 2, width: 1, height: 1 });
    const cliDiff = cliOk(dir, [
      'render-diff',
      '--file',
      'tiles.px.json',
      '--png',
      'tampered.png',
      '--tile-col',
      '1',
      '--tile-row',
      '0',
    ]);
    expect(cliDiff).toEqual(mcpDiff);
    const unscoped = cliOk(dir, [
      'render-diff',
      '--file',
      'tiles.px.json',
      '--png',
      'tampered.png',
    ]);
    expect('rect' in unscoped).toBe(false);
    expect(unscoped.total).toBe(256);
    expect(unscoped.mismatched).toBe(1);

    // 5. Structured errors, both transports, same codes.
    const oob = cliRaw(dir, [
      'histogram',
      '--file',
      'tiles.px.json',
      '--tile-col',
      '5',
      '--tile-row',
      '0',
    ]);
    expect(oob.code).toBe(1);
    expect(errorOf(oob.payload).code).toBe('E_BAD_PARAM');
    const unknownLayer = cliRaw(dir, [
      'crop',
      '--file',
      'tiles.px.json',
      '--layer',
      'nope',
      '--tile-col',
      '0',
      '--tile-row',
      '0',
      '--out',
      'never.png',
    ]);
    expect(unknownLayer.code).toBe(1);
    expect(errorOf(unknownLayer.payload).code).toBe('E_NO_SUCH_LAYER');
    expect(existsSync(join(dir, 'never.png'))).toBe(false);
    const noTilemap = mcpErr(dir, 'px_render_diff', {
      file: 'plain.px.json',
      png: 'tampered.png',
      tile_col: 0,
      tile_row: 0,
    });
    expect(noTilemap.code).toBe('E_BAD_PARAM');
    const both = mcpErr(dir, 'px_histogram', {
      file: 'tiles.px.json',
      region: '8,0,8,8',
      tile_col: 1,
      tile_row: 0,
    });
    expect(both.code).toBe('E_USAGE');
    expect(both.message).toBe('Pass either region or tile addressing, not both');
    const half = cliRaw(dir, [
      'crop',
      '--file',
      'tiles.px.json',
      '--tile-col',
      '1',
      '--out',
      'x.png',
    ]);
    expect(half.code).toBe(1);
    expect(errorOf(half.payload).code).toBe('E_USAGE');
    expect(errorOf(half.payload).message).toBe('Pass tile_col and tile_row together');

    // 6. Determinism: repeated addressed calls are byte-identical.
    const first = callTool(
      'px_histogram',
      { file: 'tiles.px.json', tile_col: 1, tile_row: 0 },
      { cwd: dir },
    );
    const second = callTool(
      'px_histogram',
      { file: 'tiles.px.json', tile_col: 1, tile_row: 0 },
      { cwd: dir },
    );
    expect(envelopeText(second)).toBe(envelopeText(first));
    cliOk(dir, [
      'crop',
      '--file',
      'tiles.px.json',
      '--tile-col',
      '1',
      '--tile-row',
      '0',
      '--out',
      'cell-again.png',
    ]);
    expect(
      readFileSync(join(dir, 'cell.png')).equals(readFileSync(join(dir, 'cell-again.png'))),
    ).toBe(true);
  });
});
