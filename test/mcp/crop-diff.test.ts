/**
 * P2.T3: px_crop and px_render_diff are thin argv adapters; their MCP payloads
 * must match the CLI envelopes for the same inputs exactly, and neither adds
 * image blocks (only px_render does).
 */

import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { type CliIo, runCli } from '../../src/cli/main.js';
import { argvFor, callTool } from '../../src/mcp/tools.js';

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
  });
}

function fixture(): string {
  const dir = mkdtempSync(join(tmpdir(), 'px-mcp-crop-diff-'));
  dirs.push(dir);
  writeFileSync(join(dir, 'dots.px.json'), recipeText());
  return dir;
}

function mcpResult(
  dir: string,
  tool: string,
  args: Record<string, unknown>,
): { payload: Record<string, unknown>; result: ReturnType<typeof callTool> } {
  const result = callTool(tool, args, { cwd: dir });
  const text = (result.content[0] as { text: string }).text;
  const payload = JSON.parse(text) as Record<string, unknown>;
  return { payload, result };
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

describe('px_crop', () => {
  it('matches the crop CLI payload for the same inputs, with no image block', async () => {
    const dir = fixture();
    const { payload: viaMcp, result } = mcpResult(dir, 'px_crop', {
      file: 'dots.px.json',
      region: '1,0,2,2',
      out: 'crop.png',
    });
    expect(viaMcp.ok).toBe(true);
    expect(result.content.some((entry) => entry.type === 'image')).toBe(false);
    const viaCli = await cliData(dir, [
      'crop',
      '--file',
      'dots.px.json',
      '--region',
      '1,0,2,2',
      '--out',
      'crop.png',
    ]);
    expect(viaMcp).toEqual(viaCli);
    expect(viaMcp.width).toBe(2);
    expect(viaMcp.height).toBe(2);
  });

  it('maps every px_crop parameter to its CLI flag', () => {
    expect(
      argvFor('px_crop', {
        png: 'hero.png',
        frame: 1,
        region: '0,0,2,2',
        out: 'crop.png',
        strict: true,
      }),
    ).toEqual([
      'crop',
      '--png',
      'hero.png',
      '--frame',
      '1',
      '--region',
      '0,0,2,2',
      '--out',
      'crop.png',
      '--strict',
    ]);
  });

  it('surfaces an out-of-bounds region as E_BAD_PARAM', () => {
    const dir = fixture();
    const { payload } = mcpResult(dir, 'px_crop', {
      file: 'dots.px.json',
      region: '7,0,2,1',
      out: 'crop.png',
    });
    expect(payload.ok).toBe(false);
    expect((payload.error as { code: string }).code).toBe('E_BAD_PARAM');
  });
});

describe('px_render_diff', () => {
  it('matches the render-diff CLI payload for the same inputs, with no image block', async () => {
    const dir = fixture();
    await cliData(dir, ['render', '--file', 'dots.px.json', '--out', 'base.png']);
    const { payload: viaMcp, result } = mcpResult(dir, 'px_render_diff', {
      file: 'dots.px.json',
      png: 'base.png',
    });
    expect(viaMcp.ok).toBe(true);
    expect(result.content.some((entry) => entry.type === 'image')).toBe(false);
    const viaCli = await cliData(dir, [
      'render-diff',
      '--file',
      'dots.px.json',
      '--png',
      'base.png',
    ]);
    expect(viaMcp).toEqual(viaCli);
    expect(viaMcp.equal).toBe(true);
    expect(viaMcp.mismatched).toBe(0);
    expect(viaMcp.bounds).toBeNull();
  });

  it('maps every px_render_diff parameter to its CLI flag', () => {
    expect(
      argvFor('px_render_diff', { file: 'dots.px.json', frame: 1, png: 'base.png', strict: true }),
    ).toEqual([
      'render-diff',
      '--file',
      'dots.px.json',
      '--frame',
      '1',
      '--png',
      'base.png',
      '--strict',
    ]);
  });

  it('surfaces a size-mismatched PNG as E_DIFF_SIZE', async () => {
    const dir = fixture();
    await cliData(dir, [
      'crop',
      '--file',
      'dots.px.json',
      '--region',
      '0,0,2,2',
      '--out',
      'small.png',
    ]);
    const { payload } = mcpResult(dir, 'px_render_diff', {
      file: 'dots.px.json',
      png: 'small.png',
    });
    expect(payload.ok).toBe(false);
    expect((payload.error as { code: string }).code).toBe('E_DIFF_SIZE');
  });
});
