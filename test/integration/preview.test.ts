import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { previewPath } from '../../src/cli/commands.js';
import { runCli } from '../../src/cli/main.js';
import { compileRecipeFrames } from '../../src/core/compile.js';
import { parseRecipe } from '../../src/core/recipe/parse.js';
import { callTool, TOOL_DEFINITIONS } from '../../src/mcp/tools.js';
import { rasterizeSlots } from '../../src/render/flatten.js';
import { encodePng } from '../../src/render/png.js';

interface Envelope {
  v: number;
  ok: boolean;
  command?: string;
  error?: { code: string; message: string; hint: string };
  [key: string]: unknown;
}

interface RunResult {
  code: number;
  envelope: Envelope;
  raw: string;
}

const DATA_PREFIX = 'data:image/png;base64,';

let workspace = '';

function run(args: string[]): RunResult {
  let raw = '';
  const code = runCli(args, {
    cwd: workspace,
    stdout: (text) => {
      raw += text;
    },
    stderr: () => undefined,
  });
  return { code, envelope: JSON.parse(raw) as Envelope, raw };
}

function pathOf(name: string): string {
  return join(workspace, name);
}

function textOf(name: string): string {
  return readFileSync(pathOf(name), 'utf8');
}

function bytesOf(name: string): Uint8Array {
  return new Uint8Array(readFileSync(pathOf(name)));
}

/** The emitted JSON array literal named `name`, parsed back to plain values. */
function emittedArray<T>(html: string, name: string): T[] {
  const match = new RegExp(`const ${name} = (\\[[^\\]]*\\]);`).exec(html);
  if (match?.[1] === undefined) {
    throw new Error(`expected an emitted ${name} array in the preview HTML`);
  }
  return JSON.parse(match[1]) as T[];
}

function decodedFrames(html: string): Uint8Array[] {
  return emittedArray<string>(html, 'FRAMES').map((uri) => {
    expect(uri.startsWith(DATA_PREFIX)).toBe(true);
    return new Uint8Array(Buffer.from(uri.slice(DATA_PREFIX.length), 'base64'));
  });
}

/**
 * Per-frame PNGs compiled straight from the recipe on disk, independent of the
 * render path under test: the same compile + rasterize + encode the sheet uses.
 */
function expectedFramePngs(name: string): Uint8Array[] {
  const { recipe } = parseRecipe(textOf(name));
  return compileRecipeFrames(recipe).map((frame) => {
    const rgba = rasterizeSlots(
      frame.compiled.flattened,
      frame.compiled.width,
      frame.compiled.height,
      frame.compiled.slots,
    );
    return encodePng(frame.compiled.width, frame.compiled.height, rgba);
  });
}

/** Base layer plus two declared frames: one with a duration, one without. */
function framedRecipe(name: string): void {
  expect(run(['init', '--file', name, '--width', '12', '--height', '12']).code).toBe(0);
  expect(run(['draw', '--file', name, '--ops', '[["rect",1,1,3,3,"steel.base"]]']).code).toBe(0);
  expect(
    run([
      'frame',
      'add',
      '--file',
      name,
      '--ops',
      '[["rect",5,1,3,3,"steel.highlight"]]',
      '--id',
      'walk',
      '--duration',
      '250',
    ]).code,
  ).toBe(0);
  expect(
    run([
      'frame',
      'add',
      '--file',
      name,
      '--ops',
      '[["rect",9,1,2,3,"steel.shadow"]]',
      '--id',
      'pause',
    ]).code,
  ).toBe(0);
}

beforeAll(() => {
  workspace = mkdtempSync(join(tmpdir(), 'px-preview-'));
});

afterAll(() => {
  rmSync(workspace, { recursive: true, force: true });
});

describe('px render --html', () => {
  it('derives the preview path from the PNG output like sheetPath does', () => {
    expect(previewPath('hero.png')).toBe('hero.html');
    expect(previewPath('out/hero.png')).toBe('out/hero.html');
    expect(previewPath('hero')).toBe('hero.html');
    expect(previewPath('hero.out')).toBe('hero.out.html');
  });

  it('AC-1: a framed recipe renders .html beside the PNG with frames in order', () => {
    const name = 'hero.px.json';
    framedRecipe(name);

    const result = run(['render', '--file', name, '--out', 'out/hero.png', '--html']);
    expect(result.code).toBe(0);
    expect(result.envelope).toMatchObject({
      v: 1,
      ok: true,
      command: 'render',
      out: 'out/hero.png',
    });

    const preview = result.envelope.preview as { out: string; bytes: number; sha256: string };
    expect(preview.out).toBe('out/hero.html');
    expect(existsSync(pathOf('out/hero.html'))).toBe(true);
    const htmlBytes = bytesOf('out/hero.html');
    expect(preview.bytes).toBe(htmlBytes.length);
    expect(preview.sha256).toMatch(/^[0-9a-f]{64}$/);

    const html = new TextDecoder().decode(htmlBytes);
    expect(emittedArray<number>(html, 'DURATIONS')).toEqual([100, 250, 100]);

    const frames = decodedFrames(html);
    expect(frames).toHaveLength(3);
    const expected = expectedFramePngs(name);
    frames.forEach((png, index) => {
      expect(png).toEqual(expected[index]);
    });
    // Frame 0 of the preview is the normal PNG output itself.
    expect(Array.from(frames[0] ?? [])).toEqual(Array.from(bytesOf('out/hero.png')));
    // The three frames are genuinely different pictures, so order is meaningful.
    expect(new Set(frames.map((png) => Buffer.from(png).toString('base64'))).size).toBe(3);
  });

  it('AC-8: without --html no .html is written and the PNG bytes are unchanged', () => {
    const result = run(['render', '--file', 'hero.px.json', '--out', 'out/plain.png']);
    expect(result.code).toBe(0);
    expect(result.envelope.preview).toBeUndefined();
    expect(existsSync(pathOf('out/plain.html'))).toBe(false);
    expect(Array.from(bytesOf('out/plain.png'))).toEqual(Array.from(bytesOf('out/hero.png')));
  });

  it('writes a valid one-frame player for a static recipe', () => {
    expect(run(['init', '--file', 'still.px.json', '--width', '8', '--height', '8']).code).toBe(0);
    expect(
      run(['draw', '--file', 'still.px.json', '--ops', '[["rect",2,2,2,2,"steel.base"]]']).code,
    ).toBe(0);

    const result = run(['render', '--file', 'still.px.json', '--out', 'still.png', '--html']);
    expect(result.code).toBe(0);
    expect(existsSync(pathOf('still.html'))).toBe(true);
    const html = textOf('still.html');
    expect(emittedArray<number>(html, 'DURATIONS')).toEqual([100]);
    expect(decodedFrames(html)).toHaveLength(1);
    expect(Array.from(decodedFrames(html)[0] ?? [])).toEqual(Array.from(bytesOf('still.png')));
  });

  it('rejects --html combined with a render view before writing anything', () => {
    for (const view of [['--blockout'], ['--values', '3'], ['--onion', '1']]) {
      const out = `view-${view[0]?.replace('--', '')}.png`;
      const result = run(['render', '--file', 'hero.px.json', '--out', out, '--html', ...view]);
      expect(result.code, view.join(' ')).toBe(1);
      expect(result.envelope.ok, view.join(' ')).toBe(false);
      expect(result.envelope.error?.code, view.join(' ')).toBe('E_USAGE');
      expect(existsSync(pathOf(out.replace(/\.png$/, '.html'))), view.join(' ')).toBe(false);
    }
  });

  it('allows --html beside --debug, writing independent siblings', () => {
    const result = run([
      'render',
      '--file',
      'hero.px.json',
      '--out',
      'both.png',
      '--html',
      '--debug',
    ]);
    expect(result.code).toBe(0);
    expect(existsSync(pathOf('both.html'))).toBe(true);
    expect(existsSync(pathOf('both.debug.png'))).toBe(true);
    expect(result.envelope.preview).toMatchObject({ out: 'both.html' });
    expect(result.envelope.debug).toMatchObject({ out: 'both.debug.png' });
  });

  it('allows --html beside --export, writing preview and sheet siblings (review F2)', () => {
    const result = run([
      'render',
      '--file',
      'hero.px.json',
      '--out',
      'exported.png',
      '--html',
      '--export',
    ]);
    expect(result.code).toBe(0);
    expect(existsSync(pathOf('exported.html'))).toBe(true);
    expect(existsSync(pathOf('exported.sheet.png'))).toBe(true);
    expect(result.envelope.preview).toMatchObject({ out: 'exported.html' });
    expect(result.envelope.sheet).toMatchObject({ out: 'exported.sheet.png' });
  });

  it('mentions --html in --help', () => {
    const help = run(['--help']);
    expect(help.code).toBe(0);
    const flags = help.envelope.flags as string[];
    expect(flags).toContain('--html');
    const usage = help.envelope.usage as string[];
    expect(usage.some((line) => line.startsWith('px render ') && line.includes('--html'))).toBe(
      true,
    );
  });
});

describe('px_render html parity', () => {
  it('AC-2: MCP html:true bytes equal CLI --html bytes for the same recipe', () => {
    const viaCli = run(['render', '--file', 'hero.px.json', '--out', 'cli-parity.png', '--html']);
    expect(viaCli.code).toBe(0);

    const result = callTool(
      'px_render',
      { file: 'hero.px.json', out: 'mcp-parity.png', html: true },
      { cwd: workspace },
    );
    expect(result.isError).toBeUndefined();
    const block = (result.content as Array<{ type: string; text?: string }>)[0];
    const envelope = JSON.parse(block?.text ?? '{}') as Envelope;
    expect(envelope.ok).toBe(true);
    expect(envelope.preview).toMatchObject({ out: 'mcp-parity.html' });

    expect(existsSync(pathOf('mcp-parity.html'))).toBe(true);
    expect(Array.from(bytesOf('mcp-parity.html'))).toEqual(Array.from(bytesOf('cli-parity.html')));
    expect(Array.from(bytesOf('mcp-parity.png'))).toEqual(Array.from(bytesOf('cli-parity.png')));
  });

  it('rejects html:true combined with a view before writing anything (review F2)', () => {
    const result = callTool(
      'px_render',
      { file: 'hero.px.json', out: 'mcp-view.png', html: true, onion: 1 },
      { cwd: workspace },
    );
    expect(result.isError).toBe(true);
    const block = (result.content as Array<{ type: string; text?: string }>)[0];
    const envelope = JSON.parse(block?.text ?? '{}') as Envelope;
    expect(envelope.ok).toBe(false);
    expect(envelope.error?.code).toBe('E_USAGE');
    expect(existsSync(pathOf('mcp-view.html'))).toBe(false);
  });

  it('declares html in the px_render schema and mentions it in the description', () => {
    const definition = TOOL_DEFINITIONS.find((tool) => tool.name === 'px_render');
    expect(definition).toBeDefined();
    expect(definition?.description).toContain('html');
    const properties = definition?.inputSchema.properties ?? {};
    expect(properties.html).toMatchObject({ type: 'boolean', default: false });
  });
});
