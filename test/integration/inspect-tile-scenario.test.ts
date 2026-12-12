/**
 * P2.T3 task-scenario proof (FR-6): one known explicit tilemap recipe and
 * one known auto tilemap recipe are inspected through both surfaces — the
 * MCP tool `px_inspect_pixels` (callTool) and the CLI verb
 * `inspect-pixels` (runCli with the tile flags) — and the two envelopes
 * must agree exactly while also matching the independently known tile
 * identity and rendered pixels of each cell. This executes both surfaces
 * end to end; it does not restate the Phase 1 core unit results.
 */

import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { type CliIo, runCli } from '../../src/cli/main.js';
import { callTool } from '../../src/mcp/tools.js';

const dirs: string[] = [];

function recipeText(auto: boolean): string {
  return JSON.stringify({
    version: '1.5',
    meta: { name: 'scenario-tiles', width: 16, height: 16, alpha_mode: 'binary' },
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

function fixture(): string {
  const dir = mkdtempSync(join(tmpdir(), 'px-inspect-tile-scenario-'));
  dirs.push(dir);
  writeFileSync(join(dir, 'explicit.px.json'), recipeText(false));
  writeFileSync(join(dir, 'auto.px.json'), recipeText(true));
  return dir;
}

function mcpInspect(dir: string, args: Record<string, unknown>): Record<string, unknown> {
  const result = callTool('px_inspect_pixels', args, { cwd: dir });
  expect(result.isError).not.toBe(true);
  const text = (result.content[0] as { text: string }).text;
  return JSON.parse(text) as Record<string, unknown>;
}

function cliInspect(
  dir: string,
  args: string[],
): { text: string; payload: Record<string, unknown> } {
  const state = { text: '' };
  const io: CliIo = {
    cwd: dir,
    stdout: (chunk: string) => {
      state.text += chunk;
    },
    stderr: () => undefined,
  };
  const code = runCli(['inspect-pixels', ...args], io);
  expect(code, state.text).toBe(0);
  return { text: state.text, payload: JSON.parse(state.text) as Record<string, unknown> };
}

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

interface ScenarioCell {
  file: string;
  col: number;
  row: number;
  subRect?: string;
  tile: Record<string, unknown>;
  rect: Record<string, unknown>;
  firstHex: string | null;
}

const cells: ScenarioCell[] = [
  {
    file: 'explicit.px.json',
    col: 1,
    row: 0,
    tile: { layer: 'tilemap', col: 1, row: 0, kind: 'explicit', index: 1, source: 'stone' },
    rect: { x: 8, y: 0, w: 8, h: 8 },
    firstHex: '#888888',
  },
  {
    file: 'explicit.px.json',
    col: 1,
    row: 0,
    subRect: '2,2,2,1',
    tile: { layer: 'tilemap', col: 1, row: 0, kind: 'explicit', index: 1, source: 'stone' },
    rect: { x: 10, y: 2, w: 2, h: 1 },
    firstHex: '#666666',
  },
  {
    file: 'auto.px.json',
    col: 0,
    row: 0,
    tile: {
      layer: 'tilemap',
      col: 0,
      row: 0,
      kind: 'auto',
      index: 0,
      source: 'grass',
      terrain: 'grass',
      mask: 0,
    },
    rect: { x: 0, y: 0, w: 8, h: 8 },
    firstHex: '#00aa00',
  },
  {
    file: 'auto.px.json',
    col: 1,
    row: 0,
    tile: {
      layer: 'tilemap',
      col: 1,
      row: 0,
      kind: 'auto',
      index: 1,
      source: 'stone',
      terrain: 'stone',
      mask: 32,
    },
    rect: { x: 8, y: 0, w: 8, h: 8 },
    firstHex: '#888888',
  },
  {
    file: 'auto.px.json',
    col: 1,
    row: 1,
    tile: {
      layer: 'tilemap',
      col: 1,
      row: 1,
      kind: 'auto',
      index: -1,
      source: null,
      terrain: null,
      mask: null,
    },
    rect: { x: 8, y: 8, w: 8, h: 8 },
    firstHex: null,
  },
];

describe('tile inspection task scenario (MCP + CLI)', () => {
  for (const cell of cells) {
    it(`agrees on identity and pixels for ${cell.file} cell (${cell.col},${cell.row})${cell.subRect === undefined ? '' : ` sub-rect ${cell.subRect}`}`, () => {
      const dir = fixture();
      const viaMcp = mcpInspect(dir, {
        file: cell.file,
        layer: 'tilemap',
        tile_col: cell.col,
        tile_row: cell.row,
        ...(cell.subRect === undefined ? {} : { sub_rect: cell.subRect }),
      });
      const cliArgs = [
        '--file',
        cell.file,
        '--layer',
        'tilemap',
        '--tile-col',
        String(cell.col),
        '--tile-row',
        String(cell.row),
      ];
      if (cell.subRect !== undefined) {
        cliArgs.push('--sub-rect', cell.subRect);
      }
      const viaCli = cliInspect(dir, cliArgs);

      // Both surfaces executed above; the envelopes must be identical.
      expect(viaCli.payload).toEqual(viaMcp);
      expect(viaCli.text.trim()).toBe(JSON.stringify(viaMcp));

      // And the agreed result is the independently known cell.
      expect(viaCli.payload.ok).toBe(true);
      expect(viaCli.payload.command).toBe('inspect-pixels');
      expect(viaCli.payload.tile).toEqual(cell.tile);
      expect(viaCli.payload.rect).toEqual(cell.rect);
      const pixels = viaCli.payload.pixels as Array<Record<string, unknown>>;
      expect(pixels[0]?.hex).toBe(cell.firstHex);
      if (cell.file === 'auto.px.json' && cell.col === 1 && cell.row === 1) {
        expect(viaCli.payload.counts).toEqual({ pixels: 64, transparent: 64, painted: 0 });
        expect((pixels[0] as { hex: string | null }).hex).toBeNull();
      }
      if (cell.subRect !== undefined) {
        expect(pixels).toEqual([
          { x: 10, y: 2, index: 3, hex: '#666666', rgba: [102, 102, 102, 255] },
          { x: 11, y: 2, index: 2, hex: '#888888', rgba: [136, 136, 136, 255] },
        ]);
      }
    });
  }

  it('agrees on a structured error for an out-of-grid cell on both surfaces', () => {
    const dir = fixture();
    const mcpResult = callTool(
      'px_inspect_pixels',
      { file: 'explicit.px.json', tile_col: 2, tile_row: 0 },
      { cwd: dir },
    );
    const viaMcp = JSON.parse((mcpResult.content[0] as { text: string }).text) as Record<
      string,
      unknown
    >;
    const state = { text: '' };
    const code = runCli(
      ['inspect-pixels', '--file', 'explicit.px.json', '--tile-col', '2', '--tile-row', '0'],
      {
        cwd: dir,
        stdout: (chunk: string) => {
          state.text += chunk;
        },
        stderr: () => undefined,
      },
    );
    expect(code).toBe(1);
    const viaCli = JSON.parse(state.text) as Record<string, unknown>;
    expect(viaCli).toEqual(viaMcp);
    expect(viaCli.ok).toBe(false);
    expect((viaCli.error as { code: string }).code).toBe('E_BAD_PARAM');
    expect((viaCli.error as { message: string }).message).toContain('col 0..1');
  });

  // Edge inputs must not drift between surfaces (review F1): both go through
  // the one CLI implementation, so the envelopes are identical by construction.
  const edgeCases: Array<{
    name: string;
    mcp: Record<string, unknown>;
    cli: string[];
    code: string;
  }> = [
    {
      name: 'empty frame with tile coords',
      mcp: { file: 'explicit.px.json', tile_col: 0, tile_row: 0, frame: '' },
      cli: ['--file', 'explicit.px.json', '--tile-col', '0', '--tile-row', '0', '--frame', ''],
      code: 'E_USAGE',
    },
    {
      name: 'empty region with tile coords',
      mcp: { file: 'explicit.px.json', tile_col: 0, tile_row: 0, region: '' },
      cli: ['--file', 'explicit.px.json', '--tile-col', '0', '--tile-row', '0', '--region', ''],
      code: 'E_USAGE',
    },
    {
      name: 'sub-rect without a cell',
      mcp: { file: 'explicit.px.json', sub_rect: '0,0,1,1' },
      cli: ['--file', 'explicit.px.json', '--sub-rect', '0,0,1,1'],
      code: 'E_USAGE',
    },
    {
      name: 'missing recipe file',
      mcp: { file: 'nope.px.json', tile_col: 0, tile_row: 0 },
      cli: ['--file', 'nope.px.json', '--tile-col', '0', '--tile-row', '0'],
      code: 'E_FILE_NOT_FOUND',
    },
  ];
  for (const edge of edgeCases) {
    it(`agrees on ${edge.name} on both surfaces`, () => {
      const dir = fixture();
      const mcpResult = callTool('px_inspect_pixels', edge.mcp, { cwd: dir });
      const viaMcp = JSON.parse((mcpResult.content[0] as { text: string }).text) as Record<
        string,
        unknown
      >;
      const state = { text: '' };
      const code = runCli(['inspect-pixels', ...edge.cli], {
        cwd: dir,
        stdout: (chunk: string) => {
          state.text += chunk;
        },
        stderr: () => undefined,
      });
      expect(code).toBe(1);
      const viaCli = JSON.parse(state.text) as Record<string, unknown>;
      expect(viaCli).toEqual(viaMcp);
      expect(viaCli.ok).toBe(false);
      expect((viaCli.error as { code: string }).code).toBe(edge.code);
    });
  }
});
