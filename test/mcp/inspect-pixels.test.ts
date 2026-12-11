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
