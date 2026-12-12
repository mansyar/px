import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { runCli } from '../../src/cli/main.js';
import { argvFor, callTool, type Params, type TextBlock } from '../../src/mcp/tools.js';

/**
 * Phase 2 (20261212-agent-discovery-verbs, P2.T1/FR-2/AC-2): the `catalog`
 * CLI verb and the `px_catalog` MCP tool return identical payloads for the
 * same recipe, kind, and filter — successes and structured errors alike.
 * Mirrors the two-workspace parity pattern in `parity.test.ts`: separate
 * identical copies, one driven by CLI argv, one by `callTool`.
 */

interface Envelope {
  v: number;
  ok: boolean;
  command?: string;
  kind?: string;
  filter?: string;
  entries?: unknown[];
  error?: { code: string; message: string; hint?: string };
  [key: string]: unknown;
}

const FILE = 'catalog.px.json';

const RECIPE_TEXT = JSON.stringify(
  {
    version: '1.5',
    meta: { name: 'catalog-fixture', width: 8, height: 8, alpha_mode: 'binary' },
    palette: {
      steel: {
        ramp: {
          outline: '#11151c',
          shadow: '#333a44',
          base: '#7d8a9a',
          highlight: '#c8d4e0',
        },
      },
      leaf: { colors: ['#2e7d32', '#66bb6a'] },
      wood: { derive: { base: '#8a5a2b', stops: 4 } },
    },
    parts: {
      blade: { material: 'steel', gloss: 'metal', z: 2, facing: 'right' },
      grip: { material: 'wood', gloss: 'cloth', z: 0 },
      bark: { material: 'wood' },
    },
    anchors: {},
    layers: [{ id: 'base', ops: [['rect', 0, 0, 4, 4, 'steel.base']] }],
    tilemap: {
      tile_width: 4,
      tile_height: 4,
      columns: 2,
      rows: 2,
      tileset: ['blade', 'bark'],
      tiles: [
        [0, 1],
        [1, -1],
      ],
    },
  },
  null,
  2,
);

const EXPECTED: Record<string, unknown[]> = {
  parts: [
    { name: 'bark', material: 'wood', gloss: 'matte', z: 0 },
    { name: 'blade', material: 'steel', gloss: 'metal', z: 2, facing: 'right' },
    { name: 'grip', material: 'wood', gloss: 'cloth', z: 0 },
  ],
  materials: [
    { name: 'leaf', kind: 'flat', slots: ['leaf.0', 'leaf.1'], roles: [] },
    {
      name: 'steel',
      kind: 'ramp',
      slots: ['steel.outline', 'steel.shadow', 'steel.base', 'steel.highlight'],
      roles: ['outline', 'shadow', 'base', 'highlight'],
    },
    {
      name: 'wood',
      kind: 'ramp',
      slots: ['wood.t0', 'wood.t1', 'wood.t2', 'wood.t3'],
      roles: ['shadow', 'base', 'highlight'],
    },
  ],
  tilesets: [
    { name: 'bark', tilemap: 0, index: 1, tile_width: 4, tile_height: 4, columns: 2, rows: 2 },
    { name: 'blade', tilemap: 0, index: 0, tile_width: 4, tile_height: 4, columns: 2, rows: 2 },
  ],
};

let cliDir = '';
let mcpDir = '';

beforeEach(() => {
  cliDir = mkdtempSync(join(tmpdir(), 'px-catalog-parity-cli-'));
  mcpDir = mkdtempSync(join(tmpdir(), 'px-catalog-parity-mcp-'));
  writeFileSync(join(cliDir, FILE), RECIPE_TEXT, 'utf8');
  writeFileSync(join(mcpDir, FILE), RECIPE_TEXT, 'utf8');
});

afterEach(() => {
  rmSync(cliDir, { recursive: true, force: true });
  rmSync(mcpDir, { recursive: true, force: true });
});

function runCliCapture(
  args: string[],
  cwd: string,
): { code: number; raw: string; envelope: Envelope } {
  let raw = '';
  const code = runCli(args, {
    cwd,
    stdout: (text) => {
      raw += text;
    },
    stderr: () => undefined,
  });
  return { code, raw, envelope: JSON.parse(raw) as Envelope };
}

function cliCatalog(args: string[]): { code: number; raw: string; envelope: Envelope } {
  return runCliCapture(['catalog', ...args], cliDir);
}

function mcpCatalog(params: Params): { isError: boolean; text: string; envelope: Envelope } {
  const result = callTool('px_catalog', params, { cwd: mcpDir });
  const block = result.content.find((entry) => entry.type === 'text') as TextBlock | undefined;
  const text = block?.text ?? '';
  return {
    isError: result.isError === true,
    text,
    envelope: JSON.parse(text) as Envelope,
  };
}

/** CLI and MCP must agree on the parsed envelope and on the emitted text. */
function expectParity(cliArgs: string[], params: Params): { cli: Envelope; mcp: Envelope } {
  const cli = cliCatalog(cliArgs);
  const mcp = mcpCatalog(params);
  expect(mcp.envelope).toEqual(cli.envelope);
  expect(mcp.text).toBe(cli.raw.trimEnd());
  expect(mcp.isError).toBe(cli.envelope.ok !== true);
  if (cli.envelope.ok) {
    expect(cli.code).toBe(0);
  } else {
    expect(cli.code).toBe(1);
  }
  return { cli: cli.envelope, mcp: mcp.envelope };
}

describe('catalog CLI/MCP parity (P2.T1, FR-2, AC-2)', () => {
  it('returns identical payloads for every kind with no filter', () => {
    for (const kind of ['parts', 'materials', 'tilesets']) {
      const { cli } = expectParity(['--file', FILE, '--kind', kind], { file: FILE, kind });
      expect(cli).toMatchObject({ v: 1, ok: true, command: 'catalog', file: FILE, kind });
      expect(cli.entries).toEqual(EXPECTED[kind]);
      expect('filter' in cli).toBe(false);
    }
  });

  it('returns identical payloads for filtered calls, including empty and no-match filters', () => {
    const filtered = expectParity(['--file', FILE, '--kind', 'parts', '--filter', 'bl'], {
      file: FILE,
      kind: 'parts',
      filter: 'bl',
    });
    expect(filtered.cli.entries).toEqual([EXPECTED.parts[1]]);
    expect(filtered.cli.filter).toBe('bl');

    const noMatch = expectParity(['--file', FILE, '--kind', 'materials', '--filter', 'zzz'], {
      file: FILE,
      kind: 'materials',
      filter: 'zzz',
    });
    expect(noMatch.cli.entries).toEqual([]);
    expect(noMatch.cli.filter).toBe('zzz');

    const empty = expectParity(['--file', FILE, '--kind', 'tilesets', '--filter', ''], {
      file: FILE,
      kind: 'tilesets',
      filter: '',
    });
    expect(empty.cli.entries).toEqual(EXPECTED.tilesets);
    expect(empty.cli.filter).toBe('');
  });

  it('fails identically for unknown kind, missing kind, missing file, and unreadable recipe', () => {
    const unknown = expectParity(['--file', FILE, '--kind', 'bogus'], {
      file: FILE,
      kind: 'bogus',
    });
    expect(unknown.cli.ok).toBe(false);
    expect(unknown.cli.error?.code).toBe('E_BAD_PARAM');

    const missingKind = expectParity(['--file', FILE], { file: FILE });
    expect(missingKind.cli.error?.code).toBe('E_USAGE');

    const missingFile = expectParity(['--file', 'nope.px.json', '--kind', 'parts'], {
      file: 'nope.px.json',
      kind: 'parts',
    });
    expect(missingFile.cli.error?.code).toBe('E_FILE_NOT_FOUND');

    writeFileSync(join(cliDir, 'broken.px.json'), '{not json', 'utf8');
    writeFileSync(join(mcpDir, 'broken.px.json'), '{not json', 'utf8');
    const broken = expectParity(['--file', 'broken.px.json', '--kind', 'parts'], {
      file: 'broken.px.json',
      kind: 'parts',
    });
    expect(broken.cli.error?.code).toBe('E_PARSE');
  });

  it('documents the verb in CLI help', () => {
    const { code, envelope } = runCliCapture(['--help'], cliDir);
    expect(code).toBe(0);
    const usage = envelope.usage as string[];
    const line = usage.find((entry) => entry.startsWith('px catalog '));
    expect(line).toContain('--kind <parts|materials|tilesets>');
    expect(line).toContain('[--filter <substring>]');
    expect(line).toContain('read-only');
    expect(envelope.commands).toContain('catalog');
    expect(envelope.flags).toContain('--kind');
    expect(envelope.flags).toContain('--filter');
    expect(envelope.flags).toContain('--strict');
  });

  it('forwards --strict like sibling verbs, in argv and in behaviour', () => {
    expect(argvFor('px_catalog', { file: FILE, kind: 'parts', strict: true })).toEqual([
      'catalog',
      '--file',
      FILE,
      '--kind',
      'parts',
      '--strict',
    ]);
    // The shared tail rule: strict:true appends '--strict', absent strict
    // appends nothing — identical for sibling read verbs.
    for (const [tool, params] of [
      ['px_validate', { file: FILE }],
      ['px_inspect', { file: FILE }],
      ['px_histogram', { file: FILE }],
    ] as Array<[string, Params]>) {
      const bare = argvFor(tool, params);
      const strict = argvFor(tool, { ...params, strict: true });
      expect(strict).toEqual([...bare, '--strict']);
    }
    expect(argvFor('px_catalog', { file: FILE, kind: 'parts' })).toEqual([
      'catalog',
      '--file',
      FILE,
      '--kind',
      'parts',
    ]);

    const { cli } = expectParity(['--file', FILE, '--kind', 'parts', '--strict'], {
      file: FILE,
      kind: 'parts',
      strict: true,
    });
    expect(cli.ok).toBe(true);
    expect(cli.entries).toEqual(EXPECTED.parts);
  });
});

/**
 * P2.T2 (FR-6/NFR-1/NFR-3, AC-5): repeated CLI catalog calls are
 * byte-identical — including when the recipe declares its parts, palette
 * families, and ramp roles in scrambled order — and the read-only verb
 * leaves the recipe bytes and the workspace directory untouched.
 */
const SCRAMBLED_RECIPE_TEXT = JSON.stringify(
  {
    version: '1.5',
    meta: { name: 'catalog-fixture', width: 8, height: 8, alpha_mode: 'binary' },
    palette: {
      wood: { derive: { base: '#8a5a2b', stops: 4 } },
      leaf: { colors: ['#2e7d32', '#66bb6a'] },
      steel: {
        ramp: {
          highlight: '#c8d4e0',
          base: '#7d8a9a',
          shadow: '#333a44',
          outline: '#11151c',
        },
      },
    },
    parts: {
      grip: { material: 'wood', gloss: 'cloth', z: 0 },
      bark: { material: 'wood' },
      blade: { material: 'steel', gloss: 'metal', z: 2, facing: 'right' },
    },
    anchors: {},
    layers: [{ id: 'base', ops: [['rect', 0, 0, 4, 4, 'steel.base']] }],
    tilemap: {
      tile_width: 4,
      tile_height: 4,
      columns: 2,
      rows: 2,
      tileset: ['blade', 'bark'],
      tiles: [
        [0, 1],
        [1, -1],
      ],
    },
  },
  null,
  2,
);

function listTree(dir: string, prefix = ''): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      out.push(...listTree(join(dir, entry.name), path));
    } else {
      out.push(path);
    }
  }
  return out.sort();
}

describe('catalog CLI determinism and read-only audits (P2.T2, NFR-1, NFR-3)', () => {
  it('produces byte-identical stdout across repeated calls for every kind', () => {
    for (const kind of ['parts', 'materials', 'tilesets']) {
      const runs = [
        cliCatalog(['--file', FILE, '--kind', kind]),
        cliCatalog(['--file', FILE, '--kind', kind]),
        cliCatalog(['--file', FILE, '--kind', kind]),
      ];
      expect(runs[1]?.raw).toBe(runs[0]?.raw);
      expect(runs[2]?.raw).toBe(runs[0]?.raw);
      expect(runs[0]?.envelope.entries).toEqual(EXPECTED[kind]);
    }
  });

  it('is unchanged when declarations are scrambled in the fixture', () => {
    const forward: Record<string, string> = {};
    for (const kind of ['parts', 'materials', 'tilesets']) {
      forward[kind] = cliCatalog(['--file', FILE, '--kind', kind]).raw;
    }
    writeFileSync(join(cliDir, FILE), SCRAMBLED_RECIPE_TEXT, 'utf8');
    for (const kind of ['parts', 'materials', 'tilesets']) {
      const scrambled = cliCatalog(['--file', FILE, '--kind', kind]);
      expect(scrambled.code).toBe(0);
      expect(scrambled.raw).toBe(forward[kind]);
      const repeat = cliCatalog(['--file', FILE, '--kind', kind]);
      expect(repeat.raw).toBe(scrambled.raw);
    }
  });

  it('leaves recipe bytes and the directory unchanged across all kinds and errors', () => {
    const beforeBytes = readFileSync(join(cliDir, FILE));
    const beforeTree = listTree(cliDir);
    for (const kind of ['parts', 'materials', 'tilesets']) {
      expect(cliCatalog(['--file', FILE, '--kind', kind]).code).toBe(0);
    }
    expect(cliCatalog(['--file', FILE, '--kind', 'parts', '--filter', 'b']).code).toBe(0);
    expect(cliCatalog(['--file', FILE, '--kind', 'bogus']).code).toBe(1);
    expect(cliCatalog(['--file', 'nope.px.json', '--kind', 'parts']).code).toBe(1);
    expect(readFileSync(join(cliDir, FILE)).equals(beforeBytes)).toBe(true);
    expect(listTree(cliDir)).toEqual(beforeTree);
    expect(beforeTree).toEqual([FILE]);
  });
});
