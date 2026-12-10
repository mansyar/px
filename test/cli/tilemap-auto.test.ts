/**
 * CLI acceptance for a v1.5 auto-tilemap recipe (Phase 3 audit): the existing
 * render verb must pass a v1.5 auto recipe through unchanged — no gate in the
 * CLI layer rejects it, and the baked PNG is byte-identical to rendering the
 * equivalent explicit-tiles recipe. The recipe file itself is never rewritten.
 */

import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { type CliIo, runCli } from '../../src/cli/main.js';
import { decodePng } from '../../src/render/png.js';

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

function envelopeOf(out: CliIo & { state: { text: string } }): Record<string, unknown> {
  return JSON.parse(out.state.text) as Record<string, unknown>;
}

function document(tilemap: Record<string, unknown>): string {
  return JSON.stringify({
    version: '1.5',
    meta: { name: 'tilemap-auto-cli', width: 16, height: 16, alpha_mode: 'binary' },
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

const AUTO_TILEMAP: Record<string, unknown> = {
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
};

const EXPLICIT_TILEMAP: Record<string, unknown> = {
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

afterEach(() => {
  while (dirs.length > 0) {
    const dir = dirs.pop();
    if (dir !== undefined) {
      rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe('CLI render of a v1.5 auto tilemap', () => {
  it('renders the auto recipe unchanged, byte-identical to the explicit equivalent', () => {
    const dir = mkdtempSync(join(tmpdir(), 'px-tilemap-auto-cli-'));
    dirs.push(dir);
    const autoText = document(AUTO_TILEMAP);
    writeFileSync(join(dir, 'auto.px.json'), autoText);
    writeFileSync(join(dir, 'explicit.px.json'), document(EXPLICIT_TILEMAP));

    const autoOut = io(dir);
    expect(runCli(['render', '--file', 'auto.px.json', '--out', 'auto.png'], autoOut)).toBe(0);
    expect(envelopeOf(autoOut).ok).toBe(true);

    const explicitOut = io(dir);
    expect(
      runCli(['render', '--file', 'explicit.px.json', '--out', 'explicit.png'], explicitOut),
    ).toBe(0);
    expect(envelopeOf(explicitOut).ok).toBe(true);

    const autoPng = readFileSync(join(dir, 'auto.png'));
    expect(autoPng.equals(readFileSync(join(dir, 'explicit.png')))).toBe(true);
    const decoded = decodePng(autoPng);
    expect({ width: decoded.width, height: decoded.height }).toEqual({ width: 16, height: 16 });
    // A stamped pixel is opaque; the null cell in the bottom-right is empty.
    expect(decoded.rgba[3]).toBeGreaterThan(0);
    const nullCell = (8 * 16 + 8) * 4;
    expect(decoded.rgba[nullCell + 3]).toBe(0);
    // The authored recipe file is untouched by rendering.
    expect(readFileSync(join(dir, 'auto.px.json'), 'utf8')).toBe(autoText);
  });
});
