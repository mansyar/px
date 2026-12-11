import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { apngPath, gifPath, padFrameIndices } from '../../src/cli/commands.js';
import { runCli } from '../../src/cli/main.js';
import { TRANSPARENT_SLOT } from '../../src/core/palette.js';
import { callTool, TOOL_DEFINITIONS } from '../../src/mcp/tools.js';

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

interface Receipt {
  out: string;
  bytes: number;
  sha256: string;
}

const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];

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

function bytesOf(name: string): Uint8Array {
  return new Uint8Array(readFileSync(pathOf(name)));
}

function sha256Hex(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function asciiOf(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('latin1');
}

function receiptOf(envelope: Envelope, key: string): Receipt {
  const receipt = envelope[key] as Receipt | undefined;
  if (receipt === undefined) {
    throw new Error(`expected a ${key} receipt in the render envelope`);
  }
  return receipt;
}

function expectReceiptToMatchFile(envelope: Envelope, key: string, file: string): Uint8Array {
  const receipt = receiptOf(envelope, key);
  expect(receipt.out).toBe(file);
  const bytes = bytesOf(file);
  expect(receipt.bytes).toBe(bytes.length);
  expect(receipt.sha256).toBe(sha256Hex(bytes));
  return bytes;
}

/**
 * Minimal block walkers over CLI-produced files (F4): structural delay and
 * frame-count assertions through the writers' duration mapping. Deep parsing
 * stays in the unit suites.
 */
function gifDelaysCs(bytes: Uint8Array): number[] {
  let offset = 13;
  const packed = bytes[10] ?? 0;
  if ((packed & 0x80) !== 0) {
    offset += 3 * (1 << ((packed & 0x07) + 1));
  }
  const skipSubBlocks = (from: number): number => {
    let cursor = from;
    for (;;) {
      const size = bytes[cursor] ?? 0;
      cursor += 1 + size;
      if (size === 0) {
        return cursor;
      }
    }
  };
  const delays: number[] = [];
  for (;;) {
    const introducer = bytes[offset] ?? 0;
    if (introducer === 0x3b) {
      return delays;
    }
    if (introducer === 0x21 && (bytes[offset + 1] ?? 0) === 0xf9) {
      delays.push((bytes[offset + 4] ?? 0) | ((bytes[offset + 5] ?? 0) << 8));
      offset += 8;
    } else if (introducer === 0x21) {
      offset = skipSubBlocks(offset + 2);
    } else if (introducer === 0x2c) {
      const imagePacked = bytes[offset + 9] ?? 0;
      offset += 10;
      if ((imagePacked & 0x80) !== 0) {
        offset += 3 * (1 << ((imagePacked & 0x07) + 1));
      }
      offset = skipSubBlocks(offset + 1);
    } else {
      throw new Error(`unexpected GIF block 0x${introducer.toString(16)} at ${offset}`);
    }
  }
}

function apngDelays(bytes: Uint8Array): Array<[number, number]> {
  const delays: Array<[number, number]> = [];
  let offset = 8;
  while (offset < bytes.length) {
    const length =
      (((bytes[offset] ?? 0) << 24) |
        ((bytes[offset + 1] ?? 0) << 16) |
        ((bytes[offset + 2] ?? 0) << 8) |
        (bytes[offset + 3] ?? 0)) >>>
      0;
    const type = String.fromCharCode(
      bytes[offset + 4] ?? 0,
      bytes[offset + 5] ?? 0,
      bytes[offset + 6] ?? 0,
      bytes[offset + 7] ?? 0,
    );
    if (type === 'fcTL') {
      const data = bytes.subarray(offset + 8, offset + 8 + length);
      delays.push([
        ((data[20] ?? 0) << 8) | (data[21] ?? 0),
        ((data[22] ?? 0) << 8) | (data[23] ?? 0),
      ]);
    }
    offset += 12 + length;
  }
  return delays;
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
  workspace = mkdtempSync(join(tmpdir(), 'px-animated-export-'));
});

afterAll(() => {
  rmSync(workspace, { recursive: true, force: true });
});

describe('px render --gif / --apng', () => {
  it('derives sibling paths from the PNG output like previewPath does', () => {
    expect(gifPath('hero.png')).toBe('hero.gif');
    expect(gifPath('out/hero.png')).toBe('out/hero.gif');
    expect(gifPath('hero')).toBe('hero.gif');
    expect(apngPath('hero.png')).toBe('hero.apng');
    expect(apngPath('out/hero.png')).toBe('out/hero.apng');
    expect(apngPath('hero')).toBe('hero.apng');
  });

  it('AC-9/F2: pads undersized frames transparently to the shared APNG canvas', () => {
    const source = new Int16Array([3, 5]);
    expect(padFrameIndices(source, 2, 1, 2, 1)).toBe(source);
    expect(Array.from(padFrameIndices(source, 2, 1, 3, 2))).toEqual([
      3,
      5,
      TRANSPARENT_SLOT,
      TRANSPARENT_SLOT,
      TRANSPARENT_SLOT,
      TRANSPARENT_SLOT,
    ]);
  });

  it('AC-3/AC-9: --gif writes a looping GIF beside the PNG with a matching receipt, deterministically', () => {
    const name = 'hero.px.json';
    framedRecipe(name);

    const result = run(['render', '--file', name, '--out', 'out/hero.png', '--gif']);
    expect(result.code).toBe(0);
    expect(result.envelope).toMatchObject({
      v: 1,
      ok: true,
      command: 'render',
      out: 'out/hero.png',
    });
    expect(existsSync(pathOf('out/hero.gif'))).toBe(true);

    const gif = expectReceiptToMatchFile(result.envelope, 'gif', 'out/hero.gif');
    expect(asciiOf(gif.subarray(0, 6))).toBe('GIF89a');
    expect(asciiOf(gif)).toContain('NETSCAPE2.0');
    // F4: declared-or-100ms through the writer mapping, as centiseconds:
    // frame 0 default 100ms -> 10, declared 250ms -> 25, undeclared -> 10.
    expect(gifDelaysCs(gif)).toEqual([10, 25, 10]);

    const rerun = run(['render', '--file', name, '--out', 'out/hero.png', '--gif']);
    expect(rerun.code).toBe(0);
    expectReceiptToMatchFile(rerun.envelope, 'gif', 'out/hero.gif');
    expect(Array.from(bytesOf('out/hero.gif'))).toEqual(Array.from(gif));
  });

  it('AC-3/AC-9: --apng writes an APNG beside the PNG with a matching receipt, deterministically', () => {
    const result = run(['render', '--file', 'hero.px.json', '--out', 'out/hero.png', '--apng']);
    expect(result.code).toBe(0);
    expect(existsSync(pathOf('out/hero.apng'))).toBe(true);

    const apng = expectReceiptToMatchFile(result.envelope, 'apng', 'out/hero.apng');
    expect(Array.from(apng.subarray(0, 8))).toEqual(PNG_SIGNATURE);
    expect(asciiOf(apng)).toContain('acTL');
    // F4: exact-ms fcTL delays through the writer mapping, frame count 3.
    expect(apngDelays(apng)).toEqual([
      [100, 1000],
      [250, 1000],
      [100, 1000],
    ]);

    const rerun = run(['render', '--file', 'hero.px.json', '--out', 'out/hero.png', '--apng']);
    expect(rerun.code).toBe(0);
    expectReceiptToMatchFile(rerun.envelope, 'apng', 'out/hero.apng');
    expect(Array.from(bytesOf('out/hero.apng'))).toEqual(Array.from(apng));
  });

  it('AC-8: --gif --apng --html together write all three siblings', () => {
    const result = run([
      'render',
      '--file',
      'hero.px.json',
      '--out',
      'combo.png',
      '--gif',
      '--apng',
      '--html',
    ]);
    expect(result.code).toBe(0);
    expect(existsSync(pathOf('combo.gif'))).toBe(true);
    expect(existsSync(pathOf('combo.apng'))).toBe(true);
    expect(existsSync(pathOf('combo.html'))).toBe(true);
    expect(receiptOf(result.envelope, 'gif').out).toBe('combo.gif');
    expect(receiptOf(result.envelope, 'apng').out).toBe('combo.apng');
    expect(receiptOf(result.envelope, 'preview').out).toBe('combo.html');
  });

  it('without --gif/--apng no animated siblings are written', () => {
    const result = run(['render', '--file', 'hero.px.json', '--out', 'plain.png']);
    expect(result.code).toBe(0);
    expect(result.envelope.gif).toBeUndefined();
    expect(result.envelope.apng).toBeUndefined();
    expect(existsSync(pathOf('plain.gif'))).toBe(false);
    expect(existsSync(pathOf('plain.apng'))).toBe(false);
  });

  it('AC-4: a static recipe writes a valid one-frame GIF and APNG', () => {
    expect(run(['init', '--file', 'still.px.json', '--width', '8', '--height', '8']).code).toBe(0);
    expect(
      run(['draw', '--file', 'still.px.json', '--ops', '[["rect",2,2,2,2,"steel.base"]]']).code,
    ).toBe(0);

    const gifResult = run(['render', '--file', 'still.px.json', '--out', 'still.png', '--gif']);
    expect(gifResult.code).toBe(0);
    const gif = expectReceiptToMatchFile(gifResult.envelope, 'gif', 'still.gif');
    expect(asciiOf(gif.subarray(0, 6))).toBe('GIF89a');
    expect(asciiOf(gif)).toContain('NETSCAPE2.0');

    const apngResult = run(['render', '--file', 'still.px.json', '--out', 'still.png', '--apng']);
    expect(apngResult.code).toBe(0);
    const apng = expectReceiptToMatchFile(apngResult.envelope, 'apng', 'still.apng');
    expect(Array.from(apng.subarray(0, 8))).toEqual(PNG_SIGNATURE);
    expect(asciiOf(apng)).toContain('acTL');
  });

  it('rejects --gif/--apng combined with a render view before writing anything', () => {
    const gifConflict = run([
      'render',
      '--file',
      'hero.px.json',
      '--out',
      'view-gif.png',
      '--gif',
      '--blockout',
    ]);
    expect(gifConflict.code).toBe(1);
    expect(gifConflict.envelope.ok).toBe(false);
    expect(gifConflict.envelope.error?.code).toBe('E_USAGE');
    expect(existsSync(pathOf('view-gif.gif'))).toBe(false);

    const apngConflict = run([
      'render',
      '--file',
      'hero.px.json',
      '--out',
      'view-apng.png',
      '--apng',
      '--values',
      '3',
    ]);
    expect(apngConflict.code).toBe(1);
    expect(apngConflict.envelope.ok).toBe(false);
    expect(apngConflict.envelope.error?.code).toBe('E_USAGE');
    expect(existsSync(pathOf('view-apng.apng'))).toBe(false);
  });

  it('AC-7: mentions --gif and --apng in --help', () => {
    const help = run(['--help']);
    expect(help.code).toBe(0);
    const flags = help.envelope.flags as string[];
    expect(flags).toContain('--gif');
    expect(flags).toContain('--apng');
    const usage = help.envelope.usage as string[];
    const renderLine = usage.find((line) => line.startsWith('px render '));
    expect(renderLine).toContain('--gif');
    expect(renderLine).toContain('--apng');
  });
});

describe('px_render gif/apng parity', () => {
  it('AC-3: MCP gif:true and apng:true bytes equal CLI bytes for the same recipe', () => {
    const viaCli = run([
      'render',
      '--file',
      'hero.px.json',
      '--out',
      'cli-parity.png',
      '--gif',
      '--apng',
    ]);
    expect(viaCli.code).toBe(0);

    const result = callTool(
      'px_render',
      { file: 'hero.px.json', out: 'mcp-parity.png', gif: true, apng: true },
      { cwd: workspace },
    );
    expect(result.isError).toBeUndefined();
    const block = (result.content as Array<{ type: string; text?: string }>)[0];
    const envelope = JSON.parse(block?.text ?? '{}') as Envelope;
    expect(envelope.ok).toBe(true);
    expect(receiptOf(envelope, 'gif').out).toBe('mcp-parity.gif');
    expect(receiptOf(envelope, 'apng').out).toBe('mcp-parity.apng');

    expect(existsSync(pathOf('mcp-parity.gif'))).toBe(true);
    expect(existsSync(pathOf('mcp-parity.apng'))).toBe(true);
    expect(Array.from(bytesOf('mcp-parity.gif'))).toEqual(Array.from(bytesOf('cli-parity.gif')));
    expect(Array.from(bytesOf('mcp-parity.apng'))).toEqual(Array.from(bytesOf('cli-parity.apng')));
    expect(Array.from(bytesOf('mcp-parity.png'))).toEqual(Array.from(bytesOf('cli-parity.png')));
    expect(sha256Hex(bytesOf('mcp-parity.gif'))).toBe(receiptOf(envelope, 'gif').sha256);
    expect(sha256Hex(bytesOf('mcp-parity.apng'))).toBe(receiptOf(envelope, 'apng').sha256);
  });

  it('declares gif/apng in the px_render schema and mentions them in the description', () => {
    const definition = TOOL_DEFINITIONS.find((tool) => tool.name === 'px_render');
    expect(definition).toBeDefined();
    expect(definition?.description).toContain('gif');
    expect(definition?.description).toContain('apng');
    const properties = definition?.inputSchema.properties ?? {};
    expect(properties.gif).toMatchObject({ type: 'boolean', default: false });
    expect(properties.apng).toMatchObject({ type: 'boolean', default: false });
  });
});
