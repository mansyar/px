/**
 * P2.T2: the crop verb writes an exact PNG crop of a recipe frame or a PNG,
 * and render-diff compares a freshly rendered frame against a PNG byte for
 * byte. Fixtures use the Phase 1 recipe: 8x8, red 2x2 at the top-left, green
 * at (2,0),(2,1) in the base frame; frame 'alt' drops the green column and
 * paints blue at (0,2),(1,2).
 */

import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { type CliIo, runCli } from '../../src/cli/main.js';
import { decodePng, encodePng } from '../../src/render/png.js';

const dirs: string[] = [];

function io(dir: string): CliIo & { state: { text: string; err: string } } {
  const state = { text: '', err: '' };
  return {
    cwd: dir,
    stdout: (chunk: string) => {
      state.text += chunk;
    },
    stderr: (chunk: string) => {
      state.err += chunk;
    },
    state,
  };
}

function recipeText(): string {
  return JSON.stringify({
    version: '1.4',
    meta: { name: 'dots', width: 8, height: 8, alpha_mode: 'binary' },
    palette: { c: { colors: ['#ff0000', '#00ff00', '#0000ff'] } },
    layers: [
      {
        id: 'base',
        ops: [
          [
            'set_pixels',
            [
              [0, 0],
              [1, 0],
              [0, 1],
              [1, 1],
            ],
            'c.0',
          ],
          [
            'set_pixels',
            [
              [2, 0],
              [2, 1],
            ],
            'c.1',
          ],
        ],
      },
    ],
    frames: [
      {
        id: 'alt',
        layers: [
          {
            id: 'base',
            ops: [
              [
                'set_pixels',
                [
                  [0, 0],
                  [1, 0],
                  [0, 1],
                  [1, 1],
                ],
                'c.0',
              ],
              [
                'set_pixels',
                [
                  [0, 2],
                  [1, 2],
                ],
                'c.2',
              ],
            ],
          },
        ],
      },
    ],
  });
}

function fixture(): string {
  const dir = mkdtempSync(join(tmpdir(), 'px-crop-diff-'));
  dirs.push(dir);
  writeFileSync(join(dir, 'dots.px.json'), recipeText());
  return dir;
}

interface Envelope {
  ok?: boolean;
  source?: unknown;
  canvas?: unknown;
  rect?: unknown;
  out?: unknown;
  width?: unknown;
  height?: unknown;
  bytes?: unknown;
  png?: unknown;
  equal?: unknown;
  total?: unknown;
  mismatched?: unknown;
  bounds?: unknown;
  error?: { code: string };
}

async function run(dir: string, args: string[]): Promise<Envelope> {
  const out = io(dir);
  const code = await runCli(args, out);
  expect(code, out.state.err || out.state.text).toBe(0);
  return JSON.parse(out.state.text) as Envelope;
}

async function runRaw(dir: string, args: string[]): Promise<{ code: number; payload: Envelope }> {
  const out = io(dir);
  const code = await runCli(args, out);
  return { code, payload: JSON.parse(out.state.text) as Envelope };
}

function pixelAt(rgba: Uint8Array, width: number, x: number, y: number): number[] {
  const at = (y * width + x) * 4;
  return Array.from(rgba.subarray(at, at + 4));
}

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe('crop', () => {
  it('AC-2: writes a PNG whose decoded pixels exactly match the source rect', async () => {
    const dir = fixture();
    const payload = await run(dir, [
      'crop',
      '--file',
      'dots.px.json',
      '--region',
      '1,0,2,2',
      '--out',
      'crop.png',
    ]);
    expect(payload.ok).toBe(true);
    expect(payload.source).toEqual({ kind: 'recipe', file: 'dots.px.json', frame: 0 });
    expect(payload.canvas).toEqual({ width: 8, height: 8 });
    expect(payload.rect).toEqual({ x: 1, y: 0, w: 2, h: 2 });
    expect(payload.out).toBe('crop.png');
    expect(payload.width).toBe(2);
    expect(payload.height).toBe(2);

    const bytes = readFileSync(join(dir, 'crop.png'));
    expect(payload.bytes).toBe(bytes.length);
    const decoded = decodePng(bytes);
    expect(decoded.width).toBe(2);
    expect(decoded.height).toBe(2);
    // (1,0) red, (2,0) green, (1,1) red, (2,1) green.
    expect(pixelAt(decoded.rgba, 2, 0, 0)).toEqual([255, 0, 0, 255]);
    expect(pixelAt(decoded.rgba, 2, 1, 0)).toEqual([0, 255, 0, 255]);
    expect(pixelAt(decoded.rgba, 2, 0, 1)).toEqual([255, 0, 0, 255]);
    expect(pixelAt(decoded.rgba, 2, 1, 1)).toEqual([0, 255, 0, 255]);
  });

  it('crops a declared frame by id and records frame_id in the source', async () => {
    const dir = fixture();
    const payload = await run(dir, [
      'crop',
      '--file',
      'dots.px.json',
      '--frame',
      'alt',
      '--region',
      '0,2,2,1',
      '--out',
      'alt.png',
    ]);
    expect(payload.source).toEqual({
      kind: 'recipe',
      file: 'dots.px.json',
      frame: 1,
      frame_id: 'alt',
    });
    const decoded = decodePng(readFileSync(join(dir, 'alt.png')));
    expect(pixelAt(decoded.rgba, 2, 0, 0)).toEqual([0, 0, 255, 255]);
    expect(pixelAt(decoded.rgba, 2, 1, 0)).toEqual([0, 0, 255, 255]);
  });

  it('crops a PNG source', async () => {
    const dir = fixture();
    const sourcePng = encodePng(2, 1, new Uint8Array([255, 0, 0, 255, 0, 255, 0, 255]));
    writeFileSync(join(dir, 'source.png'), sourcePng);
    const payload = await run(dir, [
      'crop',
      '--png',
      'source.png',
      '--region',
      '1,0,1,1',
      '--out',
      'one.png',
    ]);
    expect(payload.source).toEqual({ kind: 'png', path: 'source.png' });
    expect(payload.canvas).toEqual({ width: 2, height: 1 });
    const decoded = decodePng(readFileSync(join(dir, 'one.png')));
    expect(decoded.width).toBe(1);
    expect(decoded.height).toBe(1);
    expect(pixelAt(decoded.rgba, 1, 0, 0)).toEqual([0, 255, 0, 255]);
  });

  it('rejects a missing --region with E_USAGE', async () => {
    const dir = fixture();
    const { code, payload } = await runRaw(dir, [
      'crop',
      '--file',
      'dots.px.json',
      '--out',
      'crop.png',
    ]);
    expect(code).toBe(1);
    expect(payload.ok).toBe(false);
    expect(payload.error?.code).toBe('E_USAGE');
  });

  it('rejects a missing --out with E_USAGE', async () => {
    const dir = fixture();
    const { code, payload } = await runRaw(dir, [
      'crop',
      '--file',
      'dots.px.json',
      '--region',
      '0,0,1,1',
    ]);
    expect(code).toBe(1);
    expect(payload.error?.code).toBe('E_USAGE');
  });

  it('AC-2: rejects an out-of-bounds region with E_BAD_PARAM (never clamped)', async () => {
    const dir = fixture();
    const { code, payload } = await runRaw(dir, [
      'crop',
      '--file',
      'dots.px.json',
      '--region',
      '7,0,2,1',
      '--out',
      'crop.png',
    ]);
    expect(code).toBe(1);
    expect(payload.error?.code).toBe('E_BAD_PARAM');
  });

  it('rejects both --file and --png together with E_USAGE', async () => {
    const dir = fixture();
    writeFileSync(join(dir, 'source.png'), encodePng(1, 1, new Uint8Array([0, 0, 0, 255])));
    const { code, payload } = await runRaw(dir, [
      'crop',
      '--file',
      'dots.px.json',
      '--png',
      'source.png',
      '--region',
      '0,0,1,1',
      '--out',
      'crop.png',
    ]);
    expect(code).toBe(1);
    expect(payload.error?.code).toBe('E_USAGE');
  });
});

describe('render-diff', () => {
  async function renderBase(dir: string, frame?: string): Promise<void> {
    const args = ['render', '--file', 'dots.px.json', '--out', 'base.png'];
    if (frame !== undefined) {
      args.push('--frame', frame);
    }
    await run(dir, args);
  }

  it('AC-3: reports equal=true, mismatched=0, bounds=null for an identical render', async () => {
    const dir = fixture();
    await renderBase(dir);
    const payload = await run(dir, ['render-diff', '--file', 'dots.px.json', '--png', 'base.png']);
    expect(payload.ok).toBe(true);
    expect(payload.source).toEqual({ kind: 'recipe', file: 'dots.px.json', frame: 0 });
    expect(payload.png).toBe('base.png');
    expect(payload.canvas).toEqual({ width: 8, height: 8 });
    expect(payload.equal).toBe(true);
    expect(payload.total).toBe(64);
    expect(payload.mismatched).toBe(0);
    expect(payload.bounds).toBeNull();
  });

  it('AC-3: reports exact mismatch count and tight bounds for frame alt vs base PNG', async () => {
    const dir = fixture();
    await renderBase(dir);
    const payload = await run(dir, [
      'render-diff',
      '--file',
      'dots.px.json',
      '--frame',
      'alt',
      '--png',
      'base.png',
    ]);
    expect(payload.source).toEqual({
      kind: 'recipe',
      file: 'dots.px.json',
      frame: 1,
      frame_id: 'alt',
    });
    // Differing pixels: (2,0),(2,1) green -> transparent and (0,2),(1,2)
    // transparent -> blue. Tight bounds cover x 0..2, y 0..2.
    expect(payload.equal).toBe(false);
    expect(payload.total).toBe(64);
    expect(payload.mismatched).toBe(4);
    expect(payload.bounds).toEqual({ x: 0, y: 0, width: 3, height: 3 });
  });

  it('rejects a missing --png with E_USAGE', async () => {
    const dir = fixture();
    const { code, payload } = await runRaw(dir, ['render-diff', '--file', 'dots.px.json']);
    expect(code).toBe(1);
    expect(payload.error?.code).toBe('E_USAGE');
  });

  it('rejects a missing --file with E_USAGE', async () => {
    const dir = fixture();
    writeFileSync(join(dir, 'base.png'), encodePng(1, 1, new Uint8Array([0, 0, 0, 255])));
    const { code, payload } = await runRaw(dir, ['render-diff', '--png', 'base.png']);
    expect(code).toBe(1);
    expect(payload.error?.code).toBe('E_USAGE');
  });

  it('AC-3: rejects a size-mismatched PNG with E_DIFF_SIZE', async () => {
    const dir = fixture();
    writeFileSync(join(dir, 'small.png'), encodePng(2, 2, new Uint8Array(16)));
    const { code, payload } = await runRaw(dir, [
      'render-diff',
      '--file',
      'dots.px.json',
      '--png',
      'small.png',
    ]);
    expect(code).toBe(1);
    expect(payload.error?.code).toBe('E_DIFF_SIZE');
  });
});
