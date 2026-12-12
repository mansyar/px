import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { runCli } from '../../src/cli/main.js';
import {
  argvFor,
  callTool,
  MCP_TOOLS,
  type Params,
  type TextBlock,
  TOOL_DEFINITIONS,
  type ToolResult,
} from '../../src/mcp/tools.js';

/**
 * Phase 1 (20261212-agent-discovery-verbs): `px_catalog` enumerates the parts,
 * materials and tilesets a recipe itself declares. The tool is a thin adapter
 * over the `catalog` CLI verb — same envelope, same errors — and it is
 * read-only: the recipe file and the workspace are untouched by a call.
 * Semantics pinned in verification/phase-1.md (filter = case-sensitive
 * substring on the entry name; empty declarations = valid empty list;
 * unknown kind = E_BAD_PARAM; missing kind = E_USAGE).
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

const RECIPE = {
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
};

let workspace = '';

beforeEach(() => {
  workspace = mkdtempSync(join(tmpdir(), 'px-mcp-catalog-'));
  writeFileSync(join(workspace, FILE), JSON.stringify(RECIPE, null, 2), 'utf8');
});

afterEach(() => {
  rmSync(workspace, { recursive: true, force: true });
});

function envelopeOf(result: ToolResult): Envelope {
  const block = result.content.find((entry) => entry.type === 'text') as TextBlock | undefined;
  return JSON.parse(block?.text ?? '{}') as Envelope;
}

function catalog(params: Params): ToolResult {
  return callTool('px_catalog', params, { cwd: workspace });
}

describe('px_catalog surface', () => {
  it('publishes px_catalog with file and kind required and kind closed over the three kinds', () => {
    expect(MCP_TOOLS).toContain('px_catalog');
    const definition = TOOL_DEFINITIONS.find((tool) => tool.name === 'px_catalog');
    expect(definition).toBeDefined();
    const schema = definition?.inputSchema;
    expect(schema?.required).toEqual(['file', 'kind']);
    const kind = schema?.properties?.kind as { type?: string; enum?: string[] } | undefined;
    expect(kind?.enum).toEqual(['parts', 'materials', 'tilesets']);
    expect(schema?.properties?.filter).toBeDefined();
  });

  it('maps params to the catalog verb argv, forwarding strict', () => {
    expect(argvFor('px_catalog', { file: FILE, kind: 'parts', filter: 'bl' })).toEqual([
      'catalog',
      '--file',
      FILE,
      '--kind',
      'parts',
      '--filter',
      'bl',
    ]);
    expect(argvFor('px_catalog', { file: FILE, kind: 'tilesets' })).toEqual([
      'catalog',
      '--file',
      FILE,
      '--kind',
      'tilesets',
    ]);
    expect(argvFor('px_catalog', { file: FILE, kind: 'parts', strict: true })).toEqual([
      'catalog',
      '--file',
      FILE,
      '--kind',
      'parts',
      '--strict',
    ]);
  });
});

describe('px_catalog enumeration', () => {
  it('returns exactly the declared part names plus their declared fields', () => {
    const result = catalog({ file: FILE, kind: 'parts' });
    expect(result.isError).toBeUndefined();
    const envelope = envelopeOf(result);
    expect(envelope).toMatchObject({
      v: 1,
      ok: true,
      command: 'catalog',
      file: FILE,
      kind: 'parts',
    });
    expect(envelope.entries).toEqual([
      { name: 'bark', material: 'wood', gloss: 'matte', z: 0 },
      { name: 'blade', material: 'steel', gloss: 'metal', z: 2, facing: 'right' },
      { name: 'grip', material: 'wood', gloss: 'cloth', z: 0 },
    ]);
    expect('filter' in envelope).toBe(false);
  });

  it('returns palette families with kind, slots and ramp-role availability', () => {
    const envelope = envelopeOf(catalog({ file: FILE, kind: 'materials' }));
    expect(envelope.entries).toEqual([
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
    ]);
  });

  it('returns one entry per tileset member with tile fields', () => {
    const envelope = envelopeOf(catalog({ file: FILE, kind: 'tilesets' }));
    expect(envelope.entries).toEqual([
      { name: 'bark', tilemap: 0, index: 1, tile_width: 4, tile_height: 4, columns: 2, rows: 2 },
      { name: 'blade', tilemap: 0, index: 0, tile_width: 4, tile_height: 4, columns: 2, rows: 2 },
    ]);
  });

  it('narrows by a case-sensitive substring filter on the name', () => {
    const narrowed = envelopeOf(catalog({ file: FILE, kind: 'parts', filter: 'bl' }));
    expect(narrowed.entries).toEqual([
      { name: 'blade', material: 'steel', gloss: 'metal', z: 2, facing: 'right' },
    ]);
    expect(narrowed.filter).toBe('bl');

    const upper = catalog({ file: FILE, kind: 'parts', filter: 'BL' });
    expect(upper.isError).toBeUndefined();
    expect(envelopeOf(upper).entries).toEqual([]);
  });

  it('returns the full list for an empty filter and echoes it', () => {
    const envelope = envelopeOf(catalog({ file: FILE, kind: 'parts', filter: '' }));
    expect(envelope.filter).toBe('');
    expect(envelope.entries).toHaveLength(3);
  });

  it('returns valid empty lists for kinds a recipe does not declare', () => {
    writeFileSync(
      join(workspace, 'empty.px.json'),
      JSON.stringify({
        version: '1.5',
        meta: { name: 'catalog-empty', width: 8, height: 8, alpha_mode: 'binary' },
        palette: { main: { colors: ['#112233'] } },
        anchors: {},
        layers: [{ id: 'base', ops: [['rect', 0, 0, 2, 2, 'main.0']] }],
      }),
      'utf8',
    );
    for (const kind of ['parts', 'tilesets']) {
      const result = catalog({ file: 'empty.px.json', kind });
      expect(result.isError).toBeUndefined();
      expect(envelopeOf(result).entries).toEqual([]);
    }
  });

  it('is byte-identical across repeated calls and writes nothing', () => {
    const before = readFileSync(join(workspace, FILE), 'utf8');
    const first = catalog({ file: FILE, kind: 'materials' });
    const second = catalog({ file: FILE, kind: 'materials' });
    expect(second.content).toEqual(first.content);
    expect(readFileSync(join(workspace, FILE), 'utf8')).toBe(before);
    expect(readdirSync(workspace).sort()).toEqual([FILE]);
  });

  it('matches the CLI catalog verb on the same recipe', () => {
    let raw = '';
    const code = runCli(['catalog', '--file', FILE, '--kind', 'parts', '--filter', 'b'], {
      cwd: workspace,
      stdout: (text) => {
        raw += text;
      },
      stderr: () => undefined,
    });
    expect(code).toBe(0);
    const cli = JSON.parse(raw) as Envelope;
    const mcp = envelopeOf(catalog({ file: FILE, kind: 'parts', filter: 'b' }));
    expect(mcp.entries).toEqual(cli.entries);
    expect(mcp).toMatchObject({ ok: true, command: 'catalog' });
  });
});

describe('px_catalog errors', () => {
  it('reports an unknown kind as a structured E_BAD_PARAM envelope', () => {
    const result = catalog({ file: FILE, kind: 'bogus' });
    expect(result.isError).toBe(true);
    const envelope = envelopeOf(result);
    expect(envelope.ok).toBe(false);
    expect(envelope.error?.code).toBe('E_BAD_PARAM');
    expect(envelope.error?.message).toContain('bogus');
    expect(envelope.error?.hint).toContain('parts, materials, tilesets');
  });

  it('reports a missing kind as E_USAGE', () => {
    const result = catalog({ file: FILE });
    expect(result.isError).toBe(true);
    expect(envelopeOf(result).error?.code).toBe('E_USAGE');
  });

  it('reports an empty kind as E_USAGE, mirroring missing kind', () => {
    const result = catalog({ file: FILE, kind: '' });
    expect(result.isError).toBe(true);
    expect(envelopeOf(result).error?.code).toBe('E_USAGE');
  });

  it('reports a missing recipe file as E_FILE_NOT_FOUND', () => {
    const result = catalog({ file: 'nope.px.json', kind: 'parts' });
    expect(result.isError).toBe(true);
    expect(envelopeOf(result).error?.code).toBe('E_FILE_NOT_FOUND');
  });

  it('reports an unreadable recipe as a structured parse envelope', () => {
    writeFileSync(join(workspace, 'broken.px.json'), '{not json', 'utf8');
    const result = catalog({ file: 'broken.px.json', kind: 'parts' });
    expect(result.isError).toBe(true);
    expect(envelopeOf(result).error?.code).toBe('E_PARSE');
  });
});
