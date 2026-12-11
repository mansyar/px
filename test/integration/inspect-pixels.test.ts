/**
 * P1.T2: the inspect-pixels and histogram CLI verbs read exact canvas pixels
 * from a recipe frame (--file, --frame) or from a rendered PNG (--png). The
 * recipe fixtures put known colors at known coordinates so the payloads are
 * asserted exactly, not just structurally.
 */

import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { type CliIo, runCli } from '../../src/cli/main.js';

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

/**
 * 8x8 recipe with connected paint (so px render's lint gate passes): a red
 * 2x2 block at the top-left plus a green column at (2,0),(2,1). Frame 1
 * ('alt') drops the green column and paints blue under the red block, so
 * (2,0) is green in the base frame, transparent in alt, and (0,2) is blue
 * only in alt.
 */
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
  const dir = mkdtempSync(join(tmpdir(), 'px-inspect-pixels-'));
  dirs.push(dir);
  writeFileSync(join(dir, 'dots.px.json'), recipeText());
  return dir;
}

interface Envelope {
  ok?: boolean;
  source?: unknown;
  canvas?: unknown;
  rect?: unknown;
  pixels?: unknown;
  counts?: unknown;
  total?: unknown;
  transparent?: unknown;
  painted?: unknown;
  colors?: unknown;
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

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe('inspect-pixels', () => {
  it('reads exact pixels from the base frame by default', async () => {
    const dir = fixture();
    const payload = await run(dir, [
      'inspect-pixels',
      '--file',
      'dots.px.json',
      '--region',
      '2,0,1,1',
    ]);
    expect(payload.ok).toBe(true);
    expect(payload.source).toEqual({ kind: 'recipe', file: 'dots.px.json', frame: 0 });
    expect(payload.canvas).toEqual({ width: 8, height: 8 });
    expect(payload.rect).toEqual({ x: 2, y: 0, w: 1, h: 1 });
    expect(payload.pixels).toEqual([
      { x: 2, y: 0, index: 1, hex: '#00ff00', rgba: [0, 255, 0, 255] },
    ]);
    expect(payload.counts).toEqual({ pixels: 1, transparent: 0, painted: 1 });
  });

  it('reads a declared frame by index and by id', async () => {
    const dir = fixture();
    const byIndex = await run(dir, [
      'inspect-pixels',
      '--file',
      'dots.px.json',
      '--frame',
      '1',
      '--region',
      '0,2,1,1',
    ]);
    expect(byIndex.source).toEqual({
      kind: 'recipe',
      file: 'dots.px.json',
      frame: 1,
      frame_id: 'alt',
    });
    expect(byIndex.pixels).toEqual([
      { x: 0, y: 2, index: 2, hex: '#0000ff', rgba: [0, 0, 255, 255] },
    ]);

    const byId = await run(dir, [
      'inspect-pixels',
      '--file',
      'dots.px.json',
      '--frame',
      'alt',
      '--region',
      '2,0,1,1',
    ]);
    expect((byId.source as { frame_id?: string }).frame_id).toBe('alt');
    expect(byId.pixels).toEqual([{ x: 2, y: 0, index: -1, hex: null, rgba: [0, 0, 0, 0] }]);
  });

  it('defaults to the full canvas when no --region is given', async () => {
    const dir = fixture();
    const payload = await run(dir, ['inspect-pixels', '--file', 'dots.px.json']);
    expect(payload.rect).toEqual({ x: 0, y: 0, w: 8, h: 8 });
    expect(payload.pixels).toHaveLength(64);
    expect(payload.counts).toEqual({ pixels: 64, transparent: 58, painted: 6 });
  });
});

describe('histogram', () => {
  it('counts the base frame exactly', async () => {
    const dir = fixture();
    const payload = await run(dir, ['histogram', '--file', 'dots.px.json']);
    expect(payload.source).toEqual({ kind: 'recipe', file: 'dots.px.json', frame: 0 });
    expect(payload.canvas).toEqual({ width: 8, height: 8 });
    expect(payload.total).toBe(64);
    expect(payload.transparent).toBe(58);
    expect(payload.painted).toBe(6);
    expect(payload.colors).toEqual([
      { index: -1, hex: null, alpha: 0, count: 58 },
      { index: 0, hex: '#ff0000', alpha: 255, count: 4 },
      { index: 1, hex: '#00ff00', alpha: 255, count: 2 },
    ]);
  });
});

describe('--png source', () => {
  it('inspects and histograms a PNG rendered by px render itself', async () => {
    const dir = fixture();
    await run(dir, ['render', '--file', 'dots.px.json', '--out', 'out.png']);
    const pngPath = join(dir, 'out.png');
    expect(readFileSync(pngPath).length).toBeGreaterThan(0);

    const pixels = await run(dir, ['inspect-pixels', '--png', 'out.png', '--region', '0,0,2,1']);
    expect(pixels.source).toEqual({ kind: 'png', path: 'out.png' });
    expect(pixels.canvas).toEqual({ width: 8, height: 8 });
    expect(pixels.pixels).toEqual([
      { x: 0, y: 0, index: null, hex: '#ff0000', rgba: [255, 0, 0, 255] },
      { x: 1, y: 0, index: null, hex: '#ff0000', rgba: [255, 0, 0, 255] },
    ]);

    const hist = await run(dir, ['histogram', '--png', 'out.png']);
    expect(hist.colors).toEqual([
      { index: null, hex: null, alpha: 0, count: 58 },
      { index: null, hex: '#ff0000', alpha: 255, count: 4 },
      { index: null, hex: '#00ff00', alpha: 255, count: 2 },
    ]);
  });
});

describe('source and region errors', () => {
  it('rejects both --file and --png together with E_USAGE', async () => {
    const dir = fixture();
    const { code, payload } = await runRaw(dir, [
      'inspect-pixels',
      '--file',
      'dots.px.json',
      '--png',
      'out.png',
    ]);
    expect(code).toBe(1);
    expect(payload.error?.code).toBe('E_USAGE');
  });

  it('rejects neither --file nor --png with E_USAGE', async () => {
    const dir = fixture();
    const { code, payload } = await runRaw(dir, ['histogram']);
    expect(code).toBe(1);
    expect(payload.error?.code).toBe('E_USAGE');
  });

  it('rejects an out-of-canvas region with E_BAD_PARAM and never clamps', async () => {
    const dir = fixture();
    const { code, payload } = await runRaw(dir, [
      'inspect-pixels',
      '--file',
      'dots.px.json',
      '--region',
      '7,0,2,1',
    ]);
    expect(code).toBe(1);
    expect(payload.error?.code).toBe('E_BAD_PARAM');
    expect(payload.source).toBeUndefined();
  });

  it('rejects an out-of-range frame index', async () => {
    const dir = fixture();
    const { payload } = await runRaw(dir, [
      'inspect-pixels',
      '--file',
      'dots.px.json',
      '--frame',
      '9',
    ]);
    expect(payload.error?.code).toBe('E_USAGE');
  });
});
