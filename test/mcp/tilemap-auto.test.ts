/**
 * MCP acceptance for a v1.5 auto-tilemap recipe (Phase 3 audit): the existing
 * px_render tool must pass a v1.5 auto recipe through unchanged — no gate in
 * the MCP layer rejects it, no new verb or schema is needed, and the baked
 * PNG is byte-identical to rendering the equivalent explicit-tiles recipe
 * through the same tool. The recipe file itself is never rewritten.
 */

import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { callTool, type Params, type TextBlock } from '../../src/mcp/tools.js';
import { decodePng } from '../../src/render/png.js';

const dirs: string[] = [];

interface Envelope {
  v: number;
  ok: boolean;
  [key: string]: unknown;
}

function mcpRender(dir: string, file: string, out: string): Envelope {
  const params: Params = { file, out };
  const result = callTool('px_render', params, { cwd: dir });
  expect(result.isError).toBeUndefined();
  const blocks = result.content as TextBlock[];
  expect(blocks[0]?.type).toBe('text');
  const envelope = JSON.parse(blocks[0]?.text ?? '{}') as Envelope;
  expect(envelope.ok).toBe(true);
  return envelope;
}

function document(tilemap: Record<string, unknown>): string {
  return JSON.stringify({
    version: '1.5',
    meta: { name: 'tilemap-auto-mcp', width: 16, height: 16, alpha_mode: 'binary' },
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
    layers: [
      {
        id: 'base',
        ops: [
          { op: 'rect', x: 0, y: 0, w: 8, h: 8, color: 'grass.t0', part: 'grass' },
          { op: 'set_pixels', points: [[1, 1]], color: 'grass.t1', part: 'grass' },
          { op: 'rect', x: 8, y: 0, w: 8, h: 8, color: 'stone.t0', part: 'stone' },
        ],
      },
    ],
  });
}

afterEach(() => {
  while (dirs.length > 0) {
    const dir = dirs.pop();
    if (dir !== undefined) {
      rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe('MCP px_render of a v1.5 auto tilemap', () => {
  it('renders the auto recipe unchanged, byte-identical to the explicit equivalent', () => {
    const dir = mkdtempSync(join(tmpdir(), 'px-tilemap-auto-mcp-'));
    dirs.push(dir);
    const autoText = document({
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
    });
    writeFileSync(join(dir, 'auto.px.json'), autoText);
    writeFileSync(
      join(dir, 'explicit.px.json'),
      document({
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

    const envelope = mcpRender(dir, 'auto.px.json', 'auto.png');
    expect(envelope.out).toBe('auto.png');
    mcpRender(dir, 'explicit.px.json', 'explicit.png');

    const autoPng = readFileSync(join(dir, 'auto.png'));
    expect(autoPng.equals(readFileSync(join(dir, 'explicit.png')))).toBe(true);
    const decoded = decodePng(autoPng);
    expect({ width: decoded.width, height: decoded.height }).toEqual({ width: 16, height: 16 });
    expect(decoded.rgba[3]).toBeGreaterThan(0);
    const nullCell = (8 * 16 + 8) * 4;
    expect(decoded.rgba[nullCell + 3]).toBe(0);
    expect(readFileSync(join(dir, 'auto.px.json'), 'utf8')).toBe(autoText);
  });
});
