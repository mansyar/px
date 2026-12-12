/**
 * Integration: tile-addressed px_inspect_pixels against recipe files on
 * disk — frame selection (index and id) and file-error envelopes end to end.
 * Pixels come from the compiled frame requested, identity from the recipe
 * tilemap (identical in every frame).
 */

import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { callTool } from '../../src/mcp/tools.js';

const dirs: string[] = [];

function recipeText(): string {
  return JSON.stringify({
    version: '1.5',
    meta: { name: 'tiles-frames', width: 16, height: 16, alpha_mode: 'binary' },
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
          { op: 'rect', x: 8, y: 0, w: 8, h: 8, color: 'stone.t0', part: 'stone' },
        ],
      },
    ],
    frames: [
      {
        id: 'step',
        duration: 120,
        layers: [{ id: 'base', ops: [{ op: 'rect', x: 8, y: 0, w: 8, h: 8, color: 'grass.t0' }] }],
      },
    ],
  });
}

function fixture(): string {
  const dir = mkdtempSync(join(tmpdir(), 'px-integration-inspect-tile-'));
  dirs.push(dir);
  writeFileSync(join(dir, 'tiles.px.json'), recipeText());
  return dir;
}

function call(dir: string, args: Record<string, unknown>): Record<string, unknown> {
  const result = callTool('px_inspect_pixels', args, { cwd: dir });
  return JSON.parse((result.content[0] as { text: string }).text) as Record<string, unknown>;
}

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe('px_inspect_pixels tile addressing (integration)', () => {
  it('reads the cell from the requested frame by index and by id', () => {
    const dir = fixture();
    const frame0 = call(dir, { file: 'tiles.px.json', tile_col: 1, tile_row: 0 });
    expect(frame0.source).toEqual({ kind: 'recipe', file: 'tiles.px.json', frame: 0 });
    expect((frame0.pixels as Array<{ hex: string }>)[0]?.hex).toBe('#888888');

    const framed = call(dir, { file: 'tiles.px.json', frame: 'step', tile_col: 1, tile_row: 0 });
    expect(framed.source).toEqual({
      kind: 'recipe',
      file: 'tiles.px.json',
      frame: 1,
      frame_id: 'step',
    });
    expect(framed.tile).toMatchObject({ kind: 'explicit', index: 1, source: 'stone' });
    expect((framed.pixels as Array<{ hex: string }>)[0]?.hex).toBe('#00aa00');

    const byIndex = call(dir, { file: 'tiles.px.json', frame: 1, tile_col: 1, tile_row: 0 });
    expect(byIndex.source).toEqual({
      kind: 'recipe',
      file: 'tiles.px.json',
      frame: 1,
      frame_id: 'step',
    });
  });

  it('unknown frame and missing recipe are structured errors', () => {
    const dir = fixture();
    const noFrame = call(dir, { file: 'tiles.px.json', frame: 'nope', tile_col: 0, tile_row: 0 });
    expect(noFrame.ok).toBe(false);
    expect((noFrame.error as { code: string }).code).toBe('E_USAGE');

    const missing = call(dir, { file: 'gone.px.json', tile_col: 0, tile_row: 0 });
    expect(missing.ok).toBe(false);
    expect((missing.error as { code: string }).code).toBe('E_FILE_NOT_FOUND');
  });
});
