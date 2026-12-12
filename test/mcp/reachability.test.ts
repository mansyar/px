import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BOOLEAN_FLAGS, COMMANDS, VALUE_FLAGS } from '../../src/cli/args.js';
import { runCli } from '../../src/cli/main.js';
import {
  argvFor,
  callTool,
  MCP_TOOLS,
  type Params,
  TOOL_DEFINITIONS,
} from '../../src/mcp/tools.js';

/**
 * FR-22: the MCP surface exposes the same verbs as the CLI. A CLI flag no tool
 * can set is a dead surface for an agent that only speaks MCP — which is how
 * `--derive-ramps` shipped unreachable. This table is exhaustive on purpose:
 * every flag the parser accepts must have a mapping here, or the test fails.
 *
 * `--pretty`, `--color` and `--help` are excluded: they shape a human's terminal
 * or answer discovery, and an agent reads the envelope either way.
 */

interface Mapping {
  /** The CLI flag this parameter is expected to emit. */
  flag: string;
  tool: string;
  params: Params;
  /** Expected argv token after the flag; omitted for switches. */
  value?: string;
}

/**
 * One row per (flag, tool) pair. A flag can be reachable through more than one
 * tool — `--name` is both `px_init`'s recipe name and `px_anchor`'s anchor name
 * — and each pair needs its own row, or the reverse check below cannot tell
 * that a declared schema property is never actually sent.
 */
const MAPPINGS: Mapping[] = [
  {
    flag: 'subject',
    tool: 'px_brief',
    params: { subject: 'character', size: 32 },
    value: 'character',
  },
  {
    flag: 'size',
    tool: 'px_brief',
    params: { subject: 'character', size: 32 },
    value: '32',
  },
  { flag: 'file', tool: 'px_inspect', params: { file: 'hero.px.json' }, value: 'hero.px.json' },
  {
    flag: 'layer',
    tool: 'px_draw',
    params: { file: 'hero.px.json', layer: 'base', ops: [] },
    value: 'base',
  },
  {
    flag: 'layer',
    tool: 'px_edit',
    params: { file: 'hero.px.json', layer: 'base', ops: [] },
    value: 'base',
  },
  { flag: 'ops', tool: 'px_draw', params: { file: 'hero.px.json', ops: [] }, value: '[]' },
  {
    flag: 'out',
    tool: 'px_draw',
    params: { file: 'hero.px.json', ops: [], out: 'copy.px.json' },
    value: 'copy.px.json',
  },
  {
    flag: 'out',
    tool: 'px_edit',
    params: { file: 'hero.px.json', ops: [], out: 'copy.px.json' },
    value: 'copy.px.json',
  },
  {
    flag: 'out',
    tool: 'px_anchor',
    params: { file: 'hero.px.json', name: 'tip', x: 1, y: 2, out: 'copy.px.json' },
    value: 'copy.px.json',
  },
  {
    flag: 'id',
    tool: 'px_edit',
    params: { file: 'hero.px.json', ops: [], id: 'body' },
    value: 'body',
  },
  {
    flag: 'op-index',
    tool: 'px_edit',
    params: { file: 'hero.px.json', ops: [], op_index: 0 },
    value: '0',
  },
  {
    flag: 'x',
    tool: 'px_anchor',
    params: { file: 'hero.px.json', name: 'tip', x: 1, y: 2 },
    value: '1',
  },
  {
    flag: 'y',
    tool: 'px_anchor',
    params: { file: 'hero.px.json', name: 'tip', x: 1, y: 2 },
    value: '2',
  },
  {
    flag: 'name',
    tool: 'px_anchor',
    params: { file: 'hero.px.json', name: 'tip', x: 1, y: 2 },
    value: 'tip',
  },
  { flag: 'name', tool: 'px_init', params: { file: 'hero.px.json', name: 'hero' }, value: 'hero' },
  { flag: 'width', tool: 'px_init', params: { file: 'hero.px.json', width: 16 }, value: '16' },
  { flag: 'height', tool: 'px_init', params: { file: 'hero.px.json', height: 16 }, value: '16' },
  {
    flag: 'palette',
    tool: 'px_init',
    params: { file: 'hero.px.json', palette: '#000000,#ffffff' },
    value: '#000000,#ffffff',
  },
  {
    flag: 'palette',
    tool: 'px_init',
    params: { file: 'hero.px.json', palette: { steel: { colors: ['#000000', '#ffffff'] } } },
    value: '{"steel":{"colors":["#000000","#ffffff"]}}',
  },
  {
    flag: 'parts',
    tool: 'px_init',
    params: { file: 'hero.px.json', parts: { blade: { material: 'steel' } } },
    value: '{"blade":{"material":"steel"}}',
  },
  {
    flag: 'design',
    tool: 'px_init',
    params: {
      file: 'hero.px.json',
      design: {
        subject: 'hero',
        light: 'top-left',
        hierarchy: ['body'],
        values: { body: 3 },
        edges: { silhouette: 'hard', material: 'soft', detail: 'soft' },
        materials: ['ink'],
        style: '@project',
      },
    },
    value:
      '{"subject":"hero","light":"top-left","hierarchy":["body"],"values":{"body":3},"edges":{"silhouette":"hard","material":"soft","detail":"soft"},"materials":["ink"],"style":"@project"}',
  },
  {
    flag: 'profile',
    tool: 'px_init',
    params: { file: 'hero.px.json', profile: 'small' },
    value: 'small',
  },
  { flag: 'derive-ramps', tool: 'px_init', params: { file: 'hero.px.json', derive_ramps: true } },
  {
    flag: 'synthesize',
    tool: 'px_init',
    params: { file: 'hero.px.json', synthesize: ['leaf=#4a8f3c:5'] },
    value: 'leaf=#4a8f3c:5',
  },
  { flag: 'force', tool: 'px_init', params: { file: 'hero.px.json', force: true } },
  {
    flag: 'region',
    tool: 'px_inspect',
    params: { file: 'hero.px.json', regions: ['0,0,2,2'] },
    value: '0,0,2,2',
  },
  { flag: 'summary', tool: 'px_inspect', params: { file: 'hero.px.json', summary: true } },
  {
    flag: 'file',
    tool: 'px_inspect_pixels',
    params: { file: 'hero.px.json' },
    value: 'hero.px.json',
  },
  { flag: 'png', tool: 'px_inspect_pixels', params: { png: 'hero.png' }, value: 'hero.png' },
  {
    flag: 'frame',
    tool: 'px_inspect_pixels',
    params: { file: 'hero.px.json', frame: 1 },
    value: '1',
  },
  {
    flag: 'region',
    tool: 'px_inspect_pixels',
    params: { file: 'hero.px.json', region: '0,0,2,2' },
    value: '0,0,2,2',
  },
  {
    // Tile-addressing flags land in the CLI in a later phase; argvFor already
    // emits them and the MCP tool special-cases tile queries in-process.
    flag: 'layer',
    tool: 'px_inspect_pixels',
    params: { file: 'hero.px.json', layer: 'tilemap', tile_col: 0, tile_row: 0 },
    value: 'tilemap',
  },
  {
    flag: 'tile-col',
    tool: 'px_inspect_pixels',
    params: { file: 'hero.px.json', tile_col: 0, tile_row: 0 },
    value: '0',
  },
  {
    flag: 'tile-row',
    tool: 'px_inspect_pixels',
    params: { file: 'hero.px.json', tile_col: 0, tile_row: 0 },
    value: '0',
  },
  {
    flag: 'sub-rect',
    tool: 'px_inspect_pixels',
    params: { file: 'hero.px.json', tile_col: 0, tile_row: 0, sub_rect: '0,0,2,2' },
    value: '0,0,2,2',
  },
  {
    flag: 'file',
    tool: 'px_histogram',
    params: { file: 'hero.px.json' },
    value: 'hero.px.json',
  },
  { flag: 'png', tool: 'px_histogram', params: { png: 'hero.png' }, value: 'hero.png' },
  {
    flag: 'frame',
    tool: 'px_histogram',
    params: { file: 'hero.px.json', frame: 1 },
    value: '1',
  },
  {
    flag: 'region',
    tool: 'px_histogram',
    params: { file: 'hero.px.json', region: '0,0,2,2' },
    value: '0,0,2,2',
  },
  {
    // Tile-addressing flags for the three scoped verbs: argvFor already emits
    // them; the MCP tool special-cases tile queries in-process until the CLI
    // mirror lands (Phase 2 of 20261212-tilemap-crop-diff-histogram).
    flag: 'layer',
    tool: 'px_histogram',
    params: { file: 'hero.px.json', layer: 'tilemap', tile_col: 0, tile_row: 0 },
    value: 'tilemap',
  },
  {
    flag: 'tile-col',
    tool: 'px_histogram',
    params: { file: 'hero.px.json', tile_col: 0, tile_row: 0 },
    value: '0',
  },
  {
    flag: 'tile-row',
    tool: 'px_histogram',
    params: { file: 'hero.px.json', tile_col: 0, tile_row: 0 },
    value: '0',
  },
  {
    flag: 'sub-rect',
    tool: 'px_histogram',
    params: { file: 'hero.px.json', tile_col: 0, tile_row: 0, sub_rect: '0,0,2,2' },
    value: '0,0,2,2',
  },
  {
    flag: 'file',
    tool: 'px_crop',
    params: { file: 'hero.px.json', region: '0,0,2,2', out: 'crop.png' },
    value: 'hero.px.json',
  },
  {
    flag: 'png',
    tool: 'px_crop',
    params: { png: 'hero.png', region: '0,0,2,2', out: 'crop.png' },
    value: 'hero.png',
  },
  {
    flag: 'frame',
    tool: 'px_crop',
    params: { file: 'hero.px.json', frame: 1, region: '0,0,2,2', out: 'crop.png' },
    value: '1',
  },
  {
    flag: 'region',
    tool: 'px_crop',
    params: { file: 'hero.px.json', region: '0,0,2,2', out: 'crop.png' },
    value: '0,0,2,2',
  },
  {
    flag: 'out',
    tool: 'px_crop',
    params: { file: 'hero.px.json', region: '0,0,2,2', out: 'crop.png' },
    value: 'crop.png',
  },
  {
    flag: 'layer',
    tool: 'px_crop',
    params: { file: 'hero.px.json', out: 'crop.png', layer: 'tilemap', tile_col: 0, tile_row: 0 },
    value: 'tilemap',
  },
  {
    flag: 'tile-col',
    tool: 'px_crop',
    params: { file: 'hero.px.json', out: 'crop.png', tile_col: 0, tile_row: 0 },
    value: '0',
  },
  {
    flag: 'tile-row',
    tool: 'px_crop',
    params: { file: 'hero.px.json', out: 'crop.png', tile_col: 0, tile_row: 0 },
    value: '0',
  },
  {
    flag: 'sub-rect',
    tool: 'px_crop',
    params: {
      file: 'hero.px.json',
      out: 'crop.png',
      tile_col: 0,
      tile_row: 0,
      sub_rect: '0,0,2,2',
    },
    value: '0,0,2,2',
  },
  {
    flag: 'file',
    tool: 'px_render_diff',
    params: { file: 'hero.px.json', png: 'hero.png' },
    value: 'hero.px.json',
  },
  {
    flag: 'frame',
    tool: 'px_render_diff',
    params: { file: 'hero.px.json', frame: 1, png: 'hero.png' },
    value: '1',
  },
  {
    flag: 'png',
    tool: 'px_render_diff',
    params: { file: 'hero.px.json', png: 'hero.png' },
    value: 'hero.png',
  },
  {
    flag: 'layer',
    tool: 'px_render_diff',
    params: { file: 'hero.px.json', png: 'hero.png', layer: 'tilemap', tile_col: 0, tile_row: 0 },
    value: 'tilemap',
  },
  {
    flag: 'tile-col',
    tool: 'px_render_diff',
    params: { file: 'hero.px.json', png: 'hero.png', tile_col: 0, tile_row: 0 },
    value: '0',
  },
  {
    flag: 'tile-row',
    tool: 'px_render_diff',
    params: { file: 'hero.px.json', png: 'hero.png', tile_col: 0, tile_row: 0 },
    value: '0',
  },
  {
    flag: 'sub-rect',
    tool: 'px_render_diff',
    params: {
      file: 'hero.px.json',
      png: 'hero.png',
      tile_col: 0,
      tile_row: 0,
      sub_rect: '0,0,2,2',
    },
    value: '0,0,2,2',
  },
  {
    flag: 'debug',
    tool: 'px_render',
    params: { file: 'hero.px.json', out: 'hero.png', debug: true },
  },
  {
    flag: 'export',
    tool: 'px_render',
    params: { file: 'hero.px.json', out: 'hero.png', export: true },
  },
  {
    flag: 'html',
    tool: 'px_render',
    params: { file: 'hero.px.json', out: 'hero.png', html: true },
  },
  {
    flag: 'gif',
    tool: 'px_render',
    params: { file: 'hero.px.json', out: 'hero.png', gif: true },
  },
  {
    flag: 'apng',
    tool: 'px_render',
    params: { file: 'hero.px.json', out: 'hero.png', apng: true },
  },
  {
    flag: 'backdrop',
    tool: 'px_render',
    params: { file: 'hero.px.json', out: 'hero.png', debug: true, backdrop: '#102030' },
    value: '#102030',
  },
  {
    flag: 'swap',
    tool: 'px_render',
    params: { file: 'hero.px.json', out: 'hero.png', swap: ['steel=gold'] },
    value: 'steel=gold',
  },
  {
    flag: 'blockout',
    tool: 'px_render',
    params: { file: 'hero.px.json', out: 'hero.png', blockout: true },
  },
  {
    flag: 'values',
    tool: 'px_render',
    params: { file: 'hero.px.json', out: 'hero.png', values: 5 },
    value: '5',
  },
  {
    flag: 'onion',
    tool: 'px_render',
    params: { file: 'hero.px.json', out: 'hero.png', onion: 1 },
    value: '1',
  },
  { flag: 'strict', tool: 'px_validate', params: { file: 'hero.px.json', strict: true } },
  // Every tool declares `strict`, so every tool needs a row that proves it
  // forwards it; px_validate alone would leave the other tools unproven.
  { flag: 'strict', tool: 'px_brief', params: { subject: 'character', strict: true } },
  { flag: 'strict', tool: 'px_init', params: { file: 'hero.px.json', strict: true } },
  { flag: 'strict', tool: 'px_draw', params: { file: 'hero.px.json', strict: true } },
  { flag: 'strict', tool: 'px_edit', params: { file: 'hero.px.json', strict: true } },
  { flag: 'strict', tool: 'px_anchor', params: { file: 'hero.px.json', strict: true } },
  { flag: 'strict', tool: 'px_inspect', params: { file: 'hero.px.json', strict: true } },
  { flag: 'strict', tool: 'px_inspect_pixels', params: { file: 'hero.px.json', strict: true } },
  { flag: 'strict', tool: 'px_histogram', params: { file: 'hero.px.json', strict: true } },
  {
    flag: 'strict',
    tool: 'px_crop',
    params: { file: 'hero.px.json', region: '0,0,2,2', out: 'crop.png', strict: true },
  },
  {
    flag: 'strict',
    tool: 'px_render_diff',
    params: { file: 'hero.px.json', png: 'hero.png', strict: true },
  },
  { flag: 'strict', tool: 'px_render', params: { file: 'hero.px.json', strict: true } },
  { flag: 'strict', tool: 'px_diff', params: { file: 'hero.px.json', strict: true } },
  { flag: 'strict', tool: 'px_critique', params: { file: 'hero.px.json', strict: true } },
  {
    flag: 'streak',
    tool: 'px_critique',
    params: { file: 'hero.px.json', streak: 5 },
    value: '5',
  },
  {
    flag: 'previous',
    tool: 'px_critique',
    params: { file: 'hero.px.json', previous: 'c'.repeat(64) },
    value: 'c'.repeat(64),
  },
  { flag: 'strict', tool: 'px_fix', params: { file: 'hero.px.json', finding: 1, strict: true } },
  {
    flag: 'finding',
    tool: 'px_fix',
    params: { file: 'hero.px.json', finding: 2 },
    value: '2',
  },
  {
    flag: 'sha256',
    tool: 'px_fix',
    params: { file: 'hero.px.json', finding: 1, sha256: 'a'.repeat(64) },
    value: 'a'.repeat(64),
  },
  {
    flag: 'against',
    tool: 'px_diff',
    params: { file: 'hero.px.json', against: 'prev.png' },
    value: 'prev.png',
  },
  {
    flag: 'out',
    tool: 'px_diff',
    params: { file: 'hero.px.json', against: 'prev.png', out: 'now.png' },
    value: 'now.png',
  },
  // Phase 3: px_frame maps the frame verb's subcommand and every flag. The
  // subcommand is a positional, not a flag, so its row has no `value` check.
  { flag: 'subcommand', tool: 'px_frame', params: { subcommand: 'list', file: 'hero.px.json' } },
  {
    flag: 'out',
    tool: 'px_frame',
    params: { subcommand: 'add', file: 'hero.px.json', out: 'copy.px.json' },
    value: 'copy.px.json',
  },
  {
    flag: 'id',
    tool: 'px_frame',
    params: { subcommand: 'add', file: 'hero.px.json', id: 'walk' },
    value: 'walk',
  },
  {
    flag: 'from',
    tool: 'px_frame',
    params: { subcommand: 'add', file: 'hero.px.json', from: '0' },
    value: '0',
  },
  {
    flag: 'ops',
    tool: 'px_frame',
    params: { subcommand: 'add', file: 'hero.px.json', ops: [] },
    value: '[]',
  },
  {
    flag: 'op-index',
    tool: 'px_frame',
    params: { subcommand: 'edit', file: 'hero.px.json', ops: [], op_index: 0 },
    value: '0',
  },
  {
    flag: 'layer',
    tool: 'px_frame',
    params: { subcommand: 'edit', file: 'hero.px.json', ops: [], layer: 'base' },
    value: 'base',
  },
  {
    flag: 'frame',
    tool: 'px_frame',
    params: { subcommand: 'remove', file: 'hero.px.json', frame: '1' },
    value: '1',
  },
  {
    flag: 'to',
    tool: 'px_frame',
    params: { subcommand: 'move', file: 'hero.px.json', frame: '1', to: 0 },
    value: '0',
  },
  {
    flag: 'duration',
    tool: 'px_frame',
    params: { subcommand: 'set-duration', file: 'hero.px.json', frame: '1', duration: 120 },
    value: '120',
  },
  {
    flag: 'replace',
    tool: 'px_frame',
    params: { subcommand: 'edit', file: 'hero.px.json', ops: [], replace: true },
  },
  {
    flag: 'strict',
    tool: 'px_frame',
    params: { subcommand: 'list', file: 'hero.px.json', strict: true },
  },
  // px_catalog maps the catalog verb: file + kind always, filter optional.
  {
    flag: 'file',
    tool: 'px_catalog',
    params: { file: 'hero.px.json', kind: 'parts' },
    value: 'hero.px.json',
  },
  {
    flag: 'kind',
    tool: 'px_catalog',
    params: { file: 'hero.px.json', kind: 'parts' },
    value: 'parts',
  },
  {
    flag: 'filter',
    tool: 'px_catalog',
    params: { file: 'hero.px.json', kind: 'materials', filter: 'ste' },
    value: 'ste',
  },
  {
    flag: 'strict',
    tool: 'px_catalog',
    params: { file: 'hero.px.json', kind: 'parts', strict: true },
  },
];

const NOT_AGENT_FLAGS = new Set([
  'pretty',
  'color',
  'help',
  // `px synthesize` edits one recipe in place; agents synthesise at creation
  // time via `px_init.synthesize`, so the verb has no tool of its own. `from` is
  // also reachable through px_frame.add, but stays excluded because the
  // synthesize verb itself has no tool.
  'family',
  'from',
  'steps',
]);

describe('MCP flag reachability', () => {
  it('publishes seventeen tools, each with a definition', () => {
    expect([...MCP_TOOLS].sort()).toEqual(TOOL_DEFINITIONS.map((tool) => tool.name).sort());
    expect(MCP_TOOLS).toHaveLength(17);
    expect(MCP_TOOLS).toContain('px_brief');
    expect(MCP_TOOLS).toContain('px_validate');
    expect(MCP_TOOLS).toContain('px_diff');
    expect(MCP_TOOLS).toContain('px_critique');
    expect(MCP_TOOLS).toContain('px_fix');
    expect(MCP_TOOLS).toContain('px_frame');
  });

  it('publishes the feedback verbs with every parameter their CLI flags need', () => {
    const schemas = new Map(
      TOOL_DEFINITIONS.map((tool) => [
        tool.name,
        Object.keys(tool.inputSchema.properties ?? {}).sort(),
      ]),
    );
    expect(COMMANDS).toContain('critique');
    expect(COMMANDS).toContain('fix');
    expect(schemas.get('px_critique')).toEqual(['file', 'previous', 'streak', 'strict']);
    expect(schemas.get('px_fix')).toEqual(['file', 'finding', 'sha256', 'strict']);
    for (const tool of ['px_critique', 'px_fix']) {
      const params = schemas.get(tool) ?? [];
      for (const param of params) {
        expect(
          MAPPINGS.some((mapping) => mapping.tool === tool && Object.hasOwn(mapping.params, param)),
          `${tool}.${param} is not exercised by the bidirectional reachability table`,
        ).toBe(true);
      }
    }
  });

  it('maps px_critique to the read-only critique verb', () => {
    expect(argvFor('px_critique', { file: 'hero.px.json' })).toEqual([
      'critique',
      '--file',
      'hero.px.json',
    ]);
    expect(
      argvFor('px_critique', {
        file: 'hero.px.json',
        streak: 5,
        previous: 'd'.repeat(64),
      }),
    ).toEqual([
      'critique',
      '--file',
      'hero.px.json',
      '--streak',
      '5',
      '--previous',
      'd'.repeat(64),
    ]);
  });

  it('maps px_fix to the fix verb with a finding and a digest', () => {
    expect(argvFor('px_fix', { file: 'hero.px.json', finding: 3, sha256: 'b'.repeat(64) })).toEqual(
      ['fix', '--file', 'hero.px.json', '--finding', '3', '--sha256', 'b'.repeat(64)],
    );
  });

  it('maps px_brief to the brief verb without a recipe file', () => {
    expect(argvFor('px_brief', { subject: 'prop', size: 48 })).toEqual([
      'brief',
      '--subject',
      'prop',
      '--size',
      '48',
    ]);
  });

  it('maps px_diff to the diff verb with both comparison sources', () => {
    expect(argvFor('px_diff', { file: 'hero.px.json', against: 'sha256:abc' })).toEqual([
      'diff',
      '--file',
      'hero.px.json',
      '--against',
      'sha256:abc',
    ]);
  });

  it('maps px_validate to the validate verb without writing a PNG', () => {
    expect(argvFor('px_validate', { file: 'hero.px.json' })).toEqual([
      'validate',
      '--file',
      'hero.px.json',
    ]);
  });

  it('maps a null backdrop to the literal null, not a missing flag', () => {
    const argv = argvFor('px_render', {
      file: 'hero.px.json',
      out: 'hero.png',
      debug: true,
      backdrop: null,
    });
    expect(argv.slice(-2)).toEqual(['--backdrop', 'null']);
  });

  it('reaches every CLI flag through some tool parameter', () => {
    const flags = [...VALUE_FLAGS, ...BOOLEAN_FLAGS].filter((flag) => !NOT_AGENT_FLAGS.has(flag));
    expect(flags.length).toBeGreaterThan(0);

    for (const flag of flags) {
      const rows = MAPPINGS.filter((mapping) => mapping.flag === flag);
      expect(rows.length, `no MCP tool parameter reaches --${flag}`).toBeGreaterThan(0);

      for (const mapping of rows) {
        const argv = argvFor(mapping.tool, mapping.params);
        const at = argv.indexOf(`--${flag}`);
        expect(at, `${mapping.tool} did not emit --${flag}`).toBeGreaterThanOrEqual(0);
        if (mapping.value !== undefined) {
          expect(argv[at + 1], `${mapping.tool} gave --${flag} the wrong value`).toBe(
            mapping.value,
          );
        }
      }
    }
  });

  it('declares in the published schema every parameter a mapping sends', () => {
    for (const mapping of MAPPINGS) {
      const definition = TOOL_DEFINITIONS.find((tool) => tool.name === mapping.tool);
      expect(definition, `${mapping.tool} is not a published tool`).toBeDefined();
      const schema = definition?.inputSchema;
      expect(schema, `${mapping.tool} publishes no input schema`).toBeDefined();
      const properties = schema?.properties ?? {};

      for (const param of Object.keys(mapping.params)) {
        expect(
          Object.hasOwn(properties, param),
          `${mapping.tool} reads ${param} for --${mapping.flag} but never declares it to the agent`,
        ).toBe(true);
      }
    }
  });

  it('reaches every declared schema property through some mapping', () => {
    for (const tool of TOOL_DEFINITIONS) {
      const properties = Object.keys(tool.inputSchema.properties ?? {});
      expect(properties.length, `${tool.name} declares no parameters`).toBeGreaterThan(0);

      for (const param of properties) {
        const reached = MAPPINGS.some(
          (mapping) => mapping.tool === tool.name && Object.hasOwn(mapping.params, param),
        );
        expect(reached, `${tool.name} declares ${param} but no mapping ever sends it`).toBe(true);
      }
    }
  });
});

/**
 * Effective strict is per-call OR the recipe-directory style default, resolved
 * inside the CLI the tool forwards to — so MCP and CLI land on the same gate.
 */
describe('effective strict through MCP', () => {
  let workspace = '';

  beforeEach(() => {
    workspace = mkdtempSync(join(tmpdir(), 'px-mcp-strict-'));
  });

  afterEach(() => {
    rmSync(workspace, { recursive: true, force: true });
  });

  function writeRecipe(name: string, ops: unknown[], color: string): void {
    writeFileSync(
      join(workspace, name),
      JSON.stringify({
        version: 1,
        meta: { name: name.replace('.px.json', ''), width: 8, height: 8, alpha_mode: 'binary' },
        palette: { main: { colors: [color] } },
        anchors: { pivot: [3, 3] },
        layers: [{ id: 'base', ops }],
      }),
      'utf8',
    );
  }

  function writeStyleFile(strict?: boolean): void {
    writeFileSync(
      join(workspace, 'px.style.json'),
      JSON.stringify({
        allowed_ramps: ['brass', 'glass'],
        edge_vocabulary: ['none', 'outline', 'shadow', 'highlight'],
        default_light: 'bottom-right',
        min_contrast: 2,
        value_rules: { hero: 5 },
        ...(strict === undefined ? {} : { strict }),
      }),
      'utf8',
    );
  }

  function validateViaTool(params: Params): { ok: boolean; code?: string; isError?: boolean } {
    const result = callTool('px_validate', params, { cwd: workspace });
    const block = (result.content as Array<{ type: string; text?: string }>)[0];
    const envelope = JSON.parse(block?.text ?? '{}') as {
      ok: boolean;
      error?: { code: string };
    };
    return { ok: envelope.ok, code: envelope.error?.code, isError: result.isError };
  }

  it('forces strict on from the tool parameter when no style file sets a default', () => {
    writeRecipe('contrast.px.json', [['rect', 1, 1, 4, 4, 'main.0']], '#8a8a8a');
    const result = validateViaTool({ file: 'contrast.px.json', strict: true });
    expect(result.isError).toBe(true);
    expect(result.code).toBe('E_LINT_GATE');
  });

  it('forces strict on from the tool parameter over a style strict: false default', () => {
    writeRecipe('contrast.px.json', [['rect', 1, 1, 4, 4, 'main.0']], '#8a8a8a');
    writeStyleFile(false);
    const result = validateViaTool({ file: 'contrast.px.json', strict: true });
    expect(result.isError).toBe(true);
    expect(result.code).toBe('E_LINT_GATE');
  });

  it('blocks a warning on the style strict: true default with no parameter', () => {
    writeRecipe('contrast.px.json', [['rect', 1, 1, 4, 4, 'main.0']], '#8a8a8a');
    writeStyleFile(true);
    const result = validateViaTool({ file: 'contrast.px.json' });
    expect(result.isError).toBe(true);
    expect(result.code).toBe('E_LINT_GATE');
  });

  it('passes warnings with no parameter and no style key', () => {
    writeRecipe('contrast.px.json', [['rect', 1, 1, 4, 4, 'main.0']], '#8a8a8a');
    writeStyleFile();
    const result = validateViaTool({ file: 'contrast.px.json' });
    expect(result.isError).toBeUndefined();
    expect(result.ok).toBe(true);
  });

  it('blocks an error finding with no parameter and no style file', () => {
    writeRecipe('clip.px.json', [['rect', -2, -2, 4, 4, 'main.0']], '#000000');
    const result = validateViaTool({ file: 'clip.px.json' });
    expect(result.isError).toBe(true);
    expect(result.code).toBe('E_LINT_GATE');
  });

  it('lands on the same envelope as the CLI for the style-default gate', () => {
    writeRecipe('contrast.px.json', [['rect', 1, 1, 4, 4, 'main.0']], '#8a8a8a');
    writeStyleFile(true);

    const viaTool = validateViaTool({ file: 'contrast.px.json' });

    let raw = '';
    const code = runCli(['validate', '--file', 'contrast.px.json'], {
      cwd: workspace,
      stdout: (text) => {
        raw += text;
      },
      stderr: () => undefined,
    });
    const viaCli = JSON.parse(raw) as { ok: boolean; error?: { code: string } };

    expect(code).toBe(3);
    expect(viaTool).toEqual({ ok: viaCli.ok, code: viaCli.error?.code, isError: true });
  });
});
