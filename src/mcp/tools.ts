/**
 * MCP tool surface (FR-22).
 *
 * Every tool is a thin adapter over the CLI: it turns its parameters into the
 * argv `px` already accepts, runs `runCli` in this process, and returns the
 * envelope verbatim. That is the whole parity argument (P6.T2.2) — there is one
 * implementation of every verb, and the transport only decides how the envelope
 * travels. The one exception is tile-addressed `px_inspect_pixels`: the CLI
 * flags land in a later phase, so that query runs the shared core directly
 * here and returns the identical envelope shapes.
 *
 * Diagnostics never go to stdout: stdout carries protocol frames only.
 */

import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import type { Tool } from '@modelcontextprotocol/sdk/types.js';
import { SUBJECTS } from '../brief/index.js';
import { runCli } from '../cli/main.js';
import { compileRecipeFrames } from '../core/compile.js';
import { errorPayload, internalError, PxError, type PxWarning } from '../core/errors.js';
import { CATALOG_KINDS } from '../core/inspect/catalog.js';
import type { PixelRect } from '../core/inspect/pixels.js';
import { inspectTileCell, type TileCellQuery } from '../core/inspect/tile.js';
import { parseRecipe } from '../core/recipe/parse.js';
import { RESPONSE_VERSION } from '../probe.js';
import { rasterizeSlots } from '../render/flatten.js';

export type Params = Record<string, unknown>;

export interface ImageBlock {
  type: 'image';
  data: string;
  mimeType: 'image/png';
}

export interface TextBlock {
  type: 'text';
  text: string;
}

export interface ToolResult {
  content: Array<TextBlock | ImageBlock>;
  isError?: boolean;
  [key: string]: unknown;
}

export const MCP_TOOLS: readonly string[] = [
  'px_init',
  'px_draw',
  'px_edit',
  'px_frame',
  'px_fix',
  'px_anchor',
  'px_inspect',
  'px_inspect_pixels',
  'px_histogram',
  'px_crop',
  'px_render_diff',
  'px_validate',
  'px_render',
  'px_diff',
  'px_brief',
  'px_critique',
  'px_catalog',
];

const STRICT = {
  type: 'boolean',
  description:
    'Fail the call when a lint finding blocks; defaults to false unless the style profile enables strict. Error findings always block.',
  default: false,
} as const;

const FILE = { type: 'string', description: 'Recipe path, resolved against the server cwd.' };

function schema(properties: Record<string, unknown>, required: string[]): Tool['inputSchema'] {
  return { type: 'object', properties, required } as Tool['inputSchema'];
}

export const TOOL_DEFINITIONS: Tool[] = [
  {
    name: 'px_brief',
    description:
      'Plan a subject before drawing. Returns parts with proportion ranges, a hero part and a 1-5 value hierarchy, plus a paste-ready 1.2 design block. Local templates only; writes no recipe and no PNG.',
    inputSchema: schema(
      {
        subject: {
          type: 'string',
          enum: [...SUBJECTS],
          description: 'The built-in subject to plan.',
        },
        size: {
          type: 'integer',
          minimum: 8,
          maximum: 256,
          default: 32,
          description: 'Square canvas size the proportion ranges are scaled against.',
        },
        strict: STRICT,
      },
      ['subject'],
    ),
  },
  {
    name: 'px_critique',
    description:
      'Rank the gaps between the declared design intent and the compiled sprite. Returns intended vs observed for each criterion with a concrete, applyable fix per finding. Diagnostic proxies only; no vision and no network. Writes nothing and remembers no streak.',
    inputSchema: schema(
      {
        file: FILE,
        streak: {
          type: 'integer',
          minimum: 0,
          description: 'Caller-supplied count of unchanged calls; signal at 4 or more.',
        },
        previous: {
          type: 'string',
          description: 'Fingerprint from the previous critique; must match the current one.',
        },
        strict: STRICT,
      },
      ['file'],
    ),
  },
  {
    name: 'px_fix',
    description:
      'Apply one ranked critique fix by its zero-based finding index, append the complete op to its layer and re-render. Pass the digest from the critique to reject stale findings (E_FIX_STALE); an applied op with no visible change reports W_FIX_NOOP.',
    inputSchema: schema(
      {
        file: FILE,
        finding: {
          type: 'integer',
          minimum: 0,
          description: 'Zero-based index of the finding to apply from px critique.',
        },
        sha256: {
          type: 'string',
          description: 'Digest from the critique envelope; a mismatch reports E_FIX_STALE.',
        },
        strict: STRICT,
      },
      ['file', 'finding'],
    ),
  },
  {
    name: 'px_init',
    description:
      'Create a recipe with a palette, one layer, and a centred pivot anchor. Declare parts here if you intend to tag ops with "part": an op naming a part that is not declared raises E_PART_UNKNOWN. When the design style is "@project", the resolved px.style.json is embedded into the recipe as design.style_snapshot, so the recipe renders identically after being moved alone; an explicit style path is not embedded.',
    inputSchema: schema(
      {
        file: FILE,
        name: { type: 'string' },
        width: { type: 'integer', minimum: 8, maximum: 256 },
        height: { type: 'integer', minimum: 8, maximum: 256 },
        palette: {
          description:
            'Comma-separated hex colours, an array of hex strings, or an object of families with explicit roles: {"steel": {"ramp": {"shadow": "#303030", "base": "#808080", "highlight": "#c0c0c0"}}} or {"leaf": {"colors": ["#1a1c2c", "#4a8f3c"]}}.',
          anyOf: [
            { type: 'string' },
            { type: 'array', items: { type: 'string' } },
            { type: 'object' },
          ],
        },
        parts: {
          description:
            'Parts to declare, as an inline object or a path to a JSON file: {"blade": {"material": "steel", "gloss": "metal", "z": 1}, "wall": {"material": "stone", "facing": "right"}}. Each material must name a palette family; "facing" names the plane the part looks at (front, back, left, right, top, bottom) or gives a unit [x, y, z] vector, and makes "light" shade it per plane.',
          anyOf: [{ type: 'object' }, { type: 'string' }],
        },
        design: {
          description:
            'Authoritative design intent, as an inline object or a path to a JSON file. It declares subject, light, hierarchy, values (1-5 per part), edges (silhouette, material, detail), materials and style ("@project" inherits px.style.json and embeds the resolved style as design.style_snapshot at init; an explicit style path is not embedded). Declaring it writes schema 1.2.',
          anyOf: [{ type: 'object' }, { type: 'string' }],
        },
        profile: {
          type: 'string',
          description:
            'Scale profile written to meta.profile: tiny, small, medium or large. It should agree with the canvas size; a contradicting override reports W_PROFILE_MISMATCH. Omit it to derive the profile from the canvas.',
        },
        derive_ramps: {
          type: 'boolean',
          description:
            'Lift shadow/highlight/outline roles from a flat palette by luminance. Without it a flat palette has positional slots only, and the ramp-dependent ops cannot be used.',
          default: false,
        },
        force: { type: 'boolean', default: false },
        synthesize: {
          description:
            'Ramp families to synthesise, as name=#hex:steps entries (3-6 steps), an array or a comma-separated string. Steps are written as explicit tones t0..t(n-1).',
          anyOf: [{ type: 'array', items: { type: 'string' } }, { type: 'string' }],
        },
        strict: STRICT,
      },
      ['file'],
    ),
  },
  {
    name: 'px_draw',
    description:
      'Append ops to a layer and report the op index map. Ops may carry "part": "<name>" to claim pixels for a declared part; an undeclared name raises E_PART_UNKNOWN.',
    inputSchema: schema(
      {
        file: FILE,
        layer: { type: 'string' },
        ops: {
          description: 'Op objects or compact tuples, as an array or a JSON string.',
          anyOf: [{ type: 'array' }, { type: 'string' }],
        },
        out: { type: 'string' },
        strict: STRICT,
      },
      ['file', 'ops'],
    ),
  },
  {
    name: 'px_edit',
    description:
      'Replace one op by id or index with one or more new ops. The response reports the zero-based replaced_index of the address that was replaced. Replacement ops may carry "part": "<name>" to claim pixels for a declared part; an undeclared name raises E_PART_UNKNOWN.',
    inputSchema: schema(
      {
        file: FILE,
        layer: { type: 'string' },
        id: { type: 'string' },
        op_index: { type: 'integer' },
        ops: {
          description: 'Replacement ops, as an array or a JSON string.',
          anyOf: [{ type: 'array' }, { type: 'string' }],
        },
        out: { type: 'string' },
        strict: STRICT,
      },
      ['file', 'ops'],
    ),
  },
  {
    name: 'px_frame',
    description:
      'Author animation frames in a v1.4 recipe. The subcommand picks one of add, edit, remove, list, set-duration or move; all other parameters map to the matching px frame flags. Frame 0 is the base and cannot be removed; --from clones the base or another frame, and explicit --ops take precedence over --from. Omit --duration to clear a frame duration.',
    inputSchema: schema(
      {
        subcommand: {
          type: 'string',
          enum: ['add', 'edit', 'remove', 'list', 'set-duration', 'move'],
          description: 'The frame operation to perform.',
        },
        file: FILE,
        out: {
          type: 'string',
          description: 'Optional path to write the recipe to, leaving the source untouched.',
        },
        frame: {
          description:
            'Frame to address: 0 for the base, a logical index from 1, or an exact frame id.',
          anyOf: [{ type: 'string' }, { type: 'integer' }],
        },
        from: {
          description: 'Clone source for add: a frame index or id.',
          anyOf: [{ type: 'string' }, { type: 'integer' }],
        },
        ops: {
          description: 'Op objects or compact tuples, as an array or a JSON string.',
          anyOf: [{ type: 'array' }, { type: 'string' }],
        },
        op_index: { type: 'integer', description: 'Zero-based op index to replace in a frame.' },
        layer: {
          type: 'string',
          description: 'Layer holding the ops; defaults to the first layer.',
        },
        to: { type: 'integer', description: 'Zero-based destination index for move.' },
        duration: {
          type: 'number',
          description: 'Frame duration in milliseconds; a positive integer. Omit it to clear.',
        },
        replace: {
          type: 'boolean',
          default: false,
          description: 'Replace the whole ops list instead of one op index.',
        },
        id: { type: 'string', description: 'Id to assign to a newly added frame.' },
        strict: STRICT,
      },
      ['subcommand', 'file'],
    ),
  },
  {
    name: 'px_anchor',
    description: 'Set or move one named anchor, in canvas coordinates.',
    inputSchema: schema(
      {
        file: FILE,
        name: { type: 'string' },
        x: { type: 'integer' },
        y: { type: 'integer' },
        out: { type: 'string' },
        strict: STRICT,
      },
      ['file', 'name', 'x', 'y'],
    ),
  },
  {
    name: 'px_inspect',
    description: 'Return ASCII matrices for every requested region plus a role-code legend.',
    inputSchema: schema(
      {
        file: FILE,
        regions: {
          type: 'array',
          items: { type: 'string' },
          description: 'Each entry is x,y,w,h. Omit for the full-canvas summary.',
        },
        summary: { type: 'boolean', default: false },
        strict: STRICT,
      },
      ['file'],
    ),
  },
  {
    name: 'px_catalog',
    description:
      'List what a recipe declares, without compiling it: part names with their declared material/gloss/z/facing, palette family names with their slots and ramp-role availability, or one entry per tileset member with its tile index and tilemap dimensions. Read-only; complements px_inspect measurements.',
    inputSchema: schema(
      {
        file: FILE,
        kind: {
          type: 'string',
          enum: [...CATALOG_KINDS],
          description: 'Which declaration list to return: parts, materials or tilesets.',
        },
        filter: {
          type: 'string',
          description:
            'Optional case-sensitive substring matched against entry names only. Omit or pass "" for the full list.',
        },
        strict: STRICT,
      },
      ['file', 'kind'],
    ),
  },
  {
    name: 'px_inspect_pixels',
    description:
      'Return the exact pixels of one rectangle of a recipe frame or a PNG: canvas coordinates, palette slot index (null for PNG), hex colour (null when transparent) and RGBA bytes, plus transparent/painted counts. Pass exactly one of file or png; region defaults to the full canvas and must lie fully inside it. Alternatively pass tile_col and tile_row (recipe tilemaps only) to read one tile cell — full or sub_rect — with its tile identity.',
    inputSchema: schema(
      {
        file: FILE,
        png: {
          type: 'string',
          description: 'PNG path, resolved against the server cwd. Alternative to file.',
        },
        frame: {
          description:
            'Recipe frame to read: 0 for the base frame, a logical index from 1, or an exact frame id. Defaults to 0. Ignored with png.',
          anyOf: [{ type: 'string' }, { type: 'integer' }],
        },
        region: {
          type: 'string',
          description:
            'One rectangle as x,y,w,h in canvas pixels. Omit for the full canvas. Mutually exclusive with tile_col/tile_row.',
        },
        layer: {
          type: 'string',
          description:
            'Tile-addressing layer reference. Only "tilemap" addresses tiles; omit it to use the recipe\'s sole tilemap layer. A declared non-tilemap layer or an unknown layer is a structured error.',
        },
        tile_col: {
          type: 'integer',
          description:
            "Zero-based tilemap column to inspect (with tile_row). Returns the cell's tile identity (source part/tile index, or auto terrain and neighbor mask) plus its rendered pixels. Recipe files only; a PNG has no tilemap.",
        },
        tile_row: {
          type: 'integer',
          description:
            'Zero-based tilemap row to inspect (with tile_col). Column and row must lie inside the tilemap grid; out-of-grid cells are a structured error, never clamped.',
        },
        sub_rect: {
          type: 'string',
          description:
            "Optional sub-cell rectangle as x,y,w,h relative to the addressed cell's top-left corner. Omit for the full cell. It must lie fully inside the cell; partially outside is a structured error, never clamped.",
        },
        strict: STRICT,
      },
      [],
    ),
  },
  {
    name: 'px_histogram',
    description:
      'Count the exact colours of one rectangle of a recipe frame or a PNG, keyed by full RGBA with palette slot index (null for PNG), hex colour (null when transparent), alpha and count, ordered by count descending. Pass exactly one of file or png; region defaults to the full canvas and must lie fully inside it.',
    inputSchema: schema(
      {
        file: FILE,
        png: {
          type: 'string',
          description: 'PNG path, resolved against the server cwd. Alternative to file.',
        },
        frame: {
          description:
            'Recipe frame to read: 0 for the base frame, a logical index from 1, or an exact frame id. Defaults to 0. Ignored with png.',
          anyOf: [{ type: 'string' }, { type: 'integer' }],
        },
        region: {
          type: 'string',
          description: 'One rectangle as x,y,w,h in canvas pixels. Omit for the full canvas.',
        },
        strict: STRICT,
      },
      [],
    ),
  },
  {
    name: 'px_crop',
    description:
      'Write an exact PNG of one rectangle cropped from a recipe frame or a PNG. Pass exactly one of file or png; region (x,y,w,h) and out are required and the rectangle must lie fully inside the canvas (out-of-bounds is an error, never clamped). Returns the written path, dimensions and byte size; no image block is returned.',
    inputSchema: schema(
      {
        file: FILE,
        png: {
          type: 'string',
          description: 'PNG path, resolved against the server cwd. Alternative to file.',
        },
        frame: {
          description:
            'Recipe frame to read: 0 for the base frame, a logical index from 1, or an exact frame id. Defaults to 0. Ignored with png.',
          anyOf: [{ type: 'string' }, { type: 'integer' }],
        },
        region: {
          type: 'string',
          description: 'Required rectangle as x,y,w,h in canvas pixels.',
        },
        out: { type: 'string', description: 'Required path of the cropped PNG to write.' },
        strict: STRICT,
      },
      ['region', 'out'],
    ),
  },
  {
    name: 'px_render_diff',
    description:
      'Rasterize one recipe frame and diff it, RGBA byte for byte, against a PNG: equality, total pixels, mismatched count and the tight bounding box of differences. file and png are both required; png is the comparison image, not a source. Dimension mismatches are errors.',
    inputSchema: schema(
      {
        file: FILE,
        frame: {
          description:
            'Recipe frame to render: 0 for the base frame, a logical index from 1, or an exact frame id. Defaults to 0.',
          anyOf: [{ type: 'string' }, { type: 'integer' }],
        },
        png: {
          type: 'string',
          description: 'Comparison PNG path, resolved against the server cwd.',
        },
        strict: STRICT,
      },
      ['file', 'png'],
    ),
  },
  {
    name: 'px_validate',
    description:
      'Lint a recipe without writing a PNG: returns findings, trim bounds, and warnings.',
    inputSchema: schema(
      {
        file: FILE,
        strict: STRICT,
      },
      ['file'],
    ),
  },
  {
    name: 'px_render',
    description:
      'Write the 1x PNG and return it, with findings and optional metadata. With export=true on a framed recipe (version 1.4 with frames), also writes a single-row <stem>.sheet.png and an additive <stem>.sheet.meta.json beside the normal PNG; the normal PNG stays frame 0 and is unchanged. With html=true, also writes a self-contained animated HTML preview at <stem>.html carrying every frame in order (a static recipe gets a one-frame player); the normal PNG stays frame 0 and is unchanged. With gif=true, also writes an animated GIF at <stem>.gif carrying every frame in order (a static recipe gets a one-frame loop); the normal PNG stays frame 0 and is unchanged. With apng=true, also writes an animated PNG at <stem>.apng carrying every frame in order (a static recipe gets a one-frame loop); the normal PNG stays frame 0 and is unchanged. With --onion <index> on a framed recipe, writes a sibling <stem>.onion<index>.png prev/selected/next strip instead; the normal PNG stays frame 0 and is unchanged.',
    inputSchema: schema(
      {
        file: FILE,
        out: { type: 'string' },
        debug: { type: 'boolean', default: false },
        backdrop: {
          type: ['string', 'null'],
          description:
            'Panel B backdrop: a #rrggbb hex colour, or null for a transparent panel. Requires debug.',
        },
        export: { type: 'boolean', default: false },
        html: {
          type: 'boolean',
          default: false,
          description:
            'Also write an animated HTML preview beside the PNG at <stem>.html, playing every frame in order with declared durations (100ms where a frame declares none). A static recipe gets a one-frame player. Cannot combine with blockout, values or onion.',
        },
        gif: {
          type: 'boolean',
          default: false,
          description:
            'Also write an animated GIF beside the PNG at <stem>.gif, playing every frame in order with declared durations (100ms where a frame declares none; sub-10ms delays round to 1cs; delays cap at 65535cs = 655350ms). A static recipe gets a one-frame loop. Cannot combine with blockout, values or onion.',
        },
        apng: {
          type: 'boolean',
          default: false,
          description:
            'Also write an animated PNG beside the PNG at <stem>.apng, playing every frame in order with declared durations (100ms where a frame declares none; delays are exact milliseconds, capped at 65535ms). A static recipe gets a one-frame loop. Cannot combine with blockout, values or onion.',
        },
        swap: {
          description:
            'Family swaps as from=to entries, an array or a comma-separated string. Applied to the rendered palette and the exported manifest; the recipe file is untouched.',
          anyOf: [{ type: 'array', items: { type: 'string' } }, { type: 'string' }],
        },
        blockout: {
          type: 'boolean',
          default: false,
          description:
            'Judgement view: three flat value bands (highlight/base/shadow) per part from the compiled sprite. No outline, AO or texture. Writes a sibling PNG, never --out; cannot combine with debug, export or values.',
        },
        values: {
          type: 'integer',
          minimum: 2,
          maximum: 8,
          description:
            'Judgement view: posterise the render into this many grey steps by fixed relative-luma mapping. Writes a sibling PNG, never --out; cannot combine with debug, export or blockout.',
        },
        onion: {
          type: 'integer',
          minimum: 0,
          description:
            'Judgement view selected by --onion <index>: three full-canvas panels showing the previous, selected and next frames side by side, with out-of-range panels transparent. Writes a sibling PNG, never --out; needs a framed recipe; cannot combine with debug, export, blockout or values.',
        },
        strict: STRICT,
      },
      ['file', 'out'],
    ),
  },
  {
    name: 'px_diff',
    description:
      'Render a recipe and compare it with a previous PNG or a sha256 ref: reports identical, changed count, bounding box and per-part breakdown. A 1x1 bounding box is the changed coordinate itself. A hash can prove difference but not locate it.',
    inputSchema: schema(
      {
        file: FILE,
        against: {
          type: 'string',
          description:
            'Path to a previous PNG, resolved against the server cwd, or a sha256:<64 hex digits> of a previous render.',
        },
        out: {
          type: 'string',
          description: 'Optional path for the current render, so the next diff has a baseline.',
        },
        strict: STRICT,
      },
      ['file', 'against'],
    ),
  },
];

function str(value: unknown): string | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  return typeof value === 'string' ? value : String(value);
}

function flag(argv: string[], name: string, value: string | undefined): void {
  if (value !== undefined) {
    argv.push(`--${name}`, value);
  }
}

function booleanFlag(argv: string[], name: string, value: unknown): void {
  if (value === true) {
    argv.push(`--${name}`);
  }
}

/** Ops travel as JSON either way: the CLI parses one array, and so does the engine. */
function opsArg(value: unknown): string | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  return typeof value === 'string' ? value : JSON.stringify(value);
}

/**
 * A palette is a hex list, an array of hex strings, or an object of families with
 * explicit roles. The CLI parses the object form from the same JSON text.
 */
function paletteArg(value: unknown): string | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value === 'string') {
    return value;
  }
  return Array.isArray(value)
    ? value.map((entry) => String(entry)).join(',')
    : JSON.stringify(value);
}

/** A repeatable flag: an array of entries, or one comma-separated string. */
function repeatedFlag(argv: string[], name: string, value: unknown): void {
  if (Array.isArray(value)) {
    for (const entry of value) {
      const text = str(entry);
      if (text !== undefined && text !== '') {
        argv.push(`--${name}`, text);
      }
    }
    return;
  }
  const text = str(value);
  if (text === undefined) {
    return;
  }
  for (const entry of text.split(',')) {
    const trimmed = entry.trim();
    if (trimmed !== '') {
      argv.push(`--${name}`, trimmed);
    }
  }
}

export function argvFor(tool: string, params: Params): string[] {
  const argv: string[] = [];
  const file = str(params.file);
  const strict = params.strict === true;
  switch (tool) {
    case 'px_brief': {
      argv.push('brief');
      flag(argv, 'subject', str(params.subject));
      flag(argv, 'size', str(params.size));
      break;
    }
    case 'px_critique': {
      argv.push('critique');
      flag(argv, 'file', file);
      flag(argv, 'streak', str(params.streak));
      flag(argv, 'previous', str(params.previous));
      break;
    }
    case 'px_fix': {
      argv.push('fix');
      flag(argv, 'file', file);
      flag(argv, 'finding', str(params.finding));
      flag(argv, 'sha256', str(params.sha256));
      break;
    }
    case 'px_init': {
      argv.push('init');
      flag(argv, 'file', file);
      flag(argv, 'name', str(params.name));
      flag(argv, 'width', str(params.width));
      flag(argv, 'height', str(params.height));
      flag(argv, 'palette', paletteArg(params.palette));
      flag(argv, 'parts', opsArg(params.parts));
      flag(argv, 'design', opsArg(params.design));
      flag(argv, 'profile', str(params.profile));
      booleanFlag(argv, 'derive-ramps', params.derive_ramps);
      repeatedFlag(argv, 'synthesize', params.synthesize);
      booleanFlag(argv, 'force', params.force);
      break;
    }
    case 'px_draw': {
      argv.push('draw');
      flag(argv, 'file', file);
      flag(argv, 'layer', str(params.layer));
      flag(argv, 'ops', opsArg(params.ops));
      flag(argv, 'out', str(params.out));
      break;
    }
    case 'px_edit': {
      argv.push('edit');
      flag(argv, 'file', file);
      flag(argv, 'layer', str(params.layer));
      flag(argv, 'id', str(params.id));
      flag(argv, 'op-index', str(params.op_index));
      flag(argv, 'ops', opsArg(params.ops));
      flag(argv, 'out', str(params.out));
      break;
    }
    case 'px_frame': {
      argv.push('frame');
      // The subcommand is the verb's second positional, not a flag.
      const subcommand = str(params.subcommand);
      if (subcommand !== undefined) {
        argv.push(subcommand);
      }
      flag(argv, 'file', file);
      flag(argv, 'out', str(params.out));
      flag(argv, 'id', str(params.id));
      flag(argv, 'from', str(params.from));
      flag(argv, 'ops', opsArg(params.ops));
      flag(argv, 'op-index', str(params.op_index));
      flag(argv, 'layer', str(params.layer));
      flag(argv, 'frame', str(params.frame));
      flag(argv, 'to', str(params.to));
      flag(argv, 'duration', str(params.duration));
      booleanFlag(argv, 'replace', params.replace);
      break;
    }
    case 'px_anchor': {
      argv.push('anchor');
      flag(argv, 'file', file);
      flag(argv, 'name', str(params.name));
      flag(argv, 'x', str(params.x));
      flag(argv, 'y', str(params.y));
      flag(argv, 'out', str(params.out));
      break;
    }
    case 'px_inspect': {
      argv.push('inspect');
      flag(argv, 'file', file);
      const regions = params.regions;
      if (Array.isArray(regions)) {
        for (const region of regions) {
          const text = str(region);
          if (text !== undefined) {
            argv.push('--region', text);
          }
        }
      } else if (str(regions) !== undefined) {
        argv.push('--region', str(regions) ?? '');
      }
      booleanFlag(argv, 'summary', params.summary);
      break;
    }
    case 'px_catalog': {
      argv.push('catalog');
      flag(argv, 'file', file);
      flag(argv, 'kind', str(params.kind));
      flag(argv, 'filter', str(params.filter));
      break;
    }
    case 'px_inspect_pixels': {
      argv.push('inspect-pixels');
      flag(argv, 'file', file);
      flag(argv, 'png', str(params.png));
      flag(argv, 'frame', str(params.frame));
      flag(argv, 'region', str(params.region));
      // Tile flags ride the same argv once the CLI parser accepts them
      // (Phase 2); until then callTool answers tile queries in-process.
      if (params.tile_col !== undefined || params.tile_row !== undefined) {
        flag(argv, 'layer', str(params.layer));
        flag(argv, 'tile-col', str(params.tile_col));
        flag(argv, 'tile-row', str(params.tile_row));
        flag(argv, 'sub-rect', str(params.sub_rect));
      }
      break;
    }
    case 'px_histogram': {
      argv.push('histogram');
      flag(argv, 'file', file);
      flag(argv, 'png', str(params.png));
      flag(argv, 'frame', str(params.frame));
      flag(argv, 'region', str(params.region));
      break;
    }
    case 'px_crop': {
      argv.push('crop');
      flag(argv, 'file', file);
      flag(argv, 'png', str(params.png));
      flag(argv, 'frame', str(params.frame));
      flag(argv, 'region', str(params.region));
      flag(argv, 'out', str(params.out));
      break;
    }
    case 'px_render_diff': {
      argv.push('render-diff');
      flag(argv, 'file', file);
      flag(argv, 'frame', str(params.frame));
      flag(argv, 'png', str(params.png));
      break;
    }
    case 'px_validate': {
      argv.push('validate');
      flag(argv, 'file', file);
      break;
    }
    case 'px_render': {
      argv.push('render');
      flag(argv, 'file', file);
      flag(argv, 'out', str(params.out));
      booleanFlag(argv, 'debug', params.debug);
      if (params.backdrop === null) {
        flag(argv, 'backdrop', 'null');
      } else {
        flag(argv, 'backdrop', str(params.backdrop));
      }
      booleanFlag(argv, 'export', params.export);
      booleanFlag(argv, 'html', params.html);
      booleanFlag(argv, 'gif', params.gif);
      booleanFlag(argv, 'apng', params.apng);
      repeatedFlag(argv, 'swap', params.swap);
      booleanFlag(argv, 'blockout', params.blockout);
      flag(argv, 'values', str(params.values));
      flag(argv, 'onion', str(params.onion));
      break;
    }
    case 'px_diff': {
      argv.push('diff');
      flag(argv, 'file', file);
      flag(argv, 'against', str(params.against));
      flag(argv, 'out', str(params.out));
      break;
    }
    default:
      return argv;
  }
  if (strict) {
    argv.push('--strict');
  }
  return argv;
}

/** Tile-addressed px_inspect_pixels, answered in-process until the CLI flags land. */
function tileUsageError(message: string, hint: string): PxError {
  return new PxError('E_USAGE', message, hint);
}

function presentParam(value: unknown): string | undefined {
  const text = str(value);
  return text === undefined || text === '' ? undefined : text;
}

/** Whether this call carries tile addressing (a cell, or a sub_rect alone). */
function hasTileAddressing(params: Params): boolean {
  return (
    params.tile_col !== undefined ||
    params.tile_row !== undefined ||
    presentParam(params.sub_rect) !== undefined
  );
}

function tileNumber(value: unknown): number {
  if (typeof value === 'number') {
    return value;
  }
  if (typeof value === 'string' && value.trim() !== '') {
    return Number(value);
  }
  return Number.NaN;
}

/** Parse a sub_rect "x,y,w,h" string; shape errors mirror the CLI region flag. */
function parseSubRect(value: string | undefined): PixelRect | undefined {
  if (value === undefined) {
    return undefined;
  }
  const parts = value.split(',').map((entry) => entry.trim());
  if (parts.length !== 4) {
    throw tileUsageError(
      `sub_rect is not x,y,w,h: "${value}"`,
      'Pass sub_rect x,y,w,h with integers inside the addressed cell.',
    );
  }
  const numbers = parts.map((entry) => Number(entry));
  if (numbers.some((entry) => !Number.isInteger(entry))) {
    throw tileUsageError(
      `sub_rect contains a non-integer: "${value}"`,
      'Pass four integers: x,y,w,h.',
    );
  }
  const [x = 0, y = 0, w = 0, h = 0] = numbers;
  return { x, y, w, h };
}

function mergeTileWarnings(...groups: PxWarning[][]): PxWarning[] {
  const seen = new Set<string>();
  const merged: PxWarning[] = [];
  for (const group of groups) {
    for (const warning of group) {
      const key = JSON.stringify(warning);
      if (seen.has(key)) {
        continue;
      }
      seen.add(key);
      merged.push(warning);
    }
  }
  return merged;
}

/**
 * Run one tile-addressed inspect-pixels query through the shared core and
 * return the payload `runInspectPixels` produces for a region query, plus
 * the additive `tile` identity. Source, frame, and warning handling mirror
 * the CLI helpers; errors keep their `E_*` codes and bounds messages.
 */
function runTileInspectPixels(params: Params, cwd: string): Record<string, unknown> {
  const hasCol = params.tile_col !== undefined;
  const hasRow = params.tile_row !== undefined;
  if (hasCol !== hasRow) {
    throw tileUsageError(
      'Pass tile_col and tile_row together',
      'Tile addressing needs both coordinates: tile_col for the column and tile_row for the row.',
    );
  }
  if (!hasCol) {
    throw tileUsageError(
      'sub_rect requires tile_col and tile_row',
      'Address a tile cell with tile_col and tile_row before narrowing it with sub_rect.',
    );
  }
  if (presentParam(params.region) !== undefined) {
    throw tileUsageError(
      'Pass either region or tile addressing, not both',
      'Use region for a canvas rectangle, or tile_col/tile_row (plus optional sub_rect) for one tile cell.',
    );
  }
  const file = presentParam(params.file);
  const png = presentParam(params.png);
  if ((file === undefined) === (png === undefined)) {
    throw tileUsageError(
      'Pass exactly one of --file or --png',
      'inspect-pixels, histogram, and crop read either a recipe frame (--file <recipe.px.json> with --frame) or a rendered PNG (--png <image.png>), never both.',
    );
  }
  if (png !== undefined) {
    throw new PxError(
      'E_BAD_PARAM',
      'Tile addressing requires a recipe tilemap layer; a PNG has no tilemap',
      'Point tile_col/tile_row at a recipe file (--file) whose tilemap declares the cell, or inspect the PNG with region.',
    );
  }
  const subRect = parseSubRect(presentParam(params.sub_rect));
  const target = resolve(cwd, file as string);
  if (!existsSync(target)) {
    throw new PxError(
      'E_FILE_NOT_FOUND',
      `Recipe not found: ${file as string}`,
      'Check the path passed to file; it is resolved against the working directory.',
    );
  }
  const parsed = parseRecipe(readFileSync(target, 'utf8'), { baseDir: dirname(target) });
  const { recipe } = parsed;
  const rawFrame = presentParam(params.frame);
  let selector: number | string = 0;
  if (rawFrame !== undefined) {
    if ((recipe.frames ?? []).some((frame) => frame.id === rawFrame)) {
      selector = rawFrame;
    } else {
      const numeric = Number(rawFrame);
      selector = Number.isInteger(numeric) && String(numeric) === rawFrame ? numeric : rawFrame;
    }
  }
  const frames = compileRecipeFrames(recipe);
  const chosen =
    typeof selector === 'number'
      ? frames.find((frame) => frame.index === selector)
      : frames.find((frame) => frame.id === selector);
  if (chosen === undefined) {
    throw tileUsageError(
      `No frame ${JSON.stringify(rawFrame ?? '0')} in ${file as string}`,
      'Address frame 0 for the base frame, a logical index from 1 for declared frames, or an exact declared frame id.',
    );
  }
  const compiled = chosen.compiled;
  const surface = {
    width: compiled.width,
    height: compiled.height,
    indices: Int32Array.from(compiled.flattened),
    rgba: rasterizeSlots(compiled.flattened, compiled.width, compiled.height, compiled.slots),
  };
  const query: TileCellQuery = {
    layer: presentParam(params.layer),
    col: tileNumber(params.tile_col),
    row: tileNumber(params.tile_row),
    ...(subRect === undefined ? {} : { subRect }),
  };
  const result = inspectTileCell(recipe, surface, query);
  const payload: Record<string, unknown> = {
    source: {
      kind: 'recipe',
      file: file as string,
      frame: chosen.index,
      ...(chosen.id === undefined ? {} : { frame_id: chosen.id }),
    },
    canvas: { width: compiled.width, height: compiled.height },
    tile: result.tile,
    rect: result.rect,
    pixels: result.pixels,
    counts: result.counts,
  };
  const warnings = mergeTileWarnings(parsed.warnings, compiled.warnings);
  if (warnings.length > 0) {
    payload.warnings = warnings;
  }
  return payload;
}

/** Answer a tile-addressed px_inspect_pixels call with the standard envelope. */
function tileInspectToolResult(params: Params, cwd: string): ToolResult {
  let envelope: Record<string, unknown>;
  try {
    envelope = {
      v: RESPONSE_VERSION,
      ok: true,
      command: 'inspect-pixels',
      ...runTileInspectPixels(params, cwd),
    };
  } catch (cause) {
    const error = cause instanceof PxError ? cause : internalError(cause);
    envelope = {
      v: RESPONSE_VERSION,
      ok: false,
      command: 'inspect-pixels',
      error: errorPayload(error),
    };
  }
  const result: ToolResult = { content: [{ type: 'text', text: JSON.stringify(envelope) }] };
  if (envelope.ok !== true) {
    result.isError = true;
  }
  return result;
}

function pngBlock(path: string, cwd: string): ImageBlock | null {
  try {
    const bytes = readFileSync(resolve(cwd, path));
    return { type: 'image', data: Buffer.from(bytes).toString('base64'), mimeType: 'image/png' };
  } catch {
    return null;
  }
}

/**
 * Runs one tool and returns its MCP content blocks.
 *
 * `options.cwd` exists so the parity suite can point the in-process call at a
 * scratch workspace; the server itself always uses `process.cwd()`.
 */
export function callTool(tool: string, params: Params, options: { cwd?: string } = {}): ToolResult {
  const cwd = options.cwd ?? process.cwd();
  if (tool === 'px_inspect_pixels' && hasTileAddressing(params)) {
    return tileInspectToolResult(params, cwd);
  }
  let text = '';
  const argv = argvFor(tool, params);
  runCli(argv, {
    cwd,
    stdout: (chunk) => {
      text += chunk;
    },
    stderr: () => undefined,
  });
  const envelope = JSON.parse(text.trim() === '' ? '{}' : text) as Record<string, unknown>;
  const content: Array<TextBlock | ImageBlock> = [{ type: 'text', text: text.trimEnd() }];

  if (tool === 'px_render' && envelope.ok === true) {
    // View modes write a sibling PNG, so the envelope is the authority: a tool
    // client must receive the image it actually asked for, not the normal out.
    const out = str(envelope.out) ?? str(params.out);
    const sheet = pngBlock(out ?? '', cwd);
    if (sheet !== null) {
      content.push(sheet);
    }
    // The 8x debug sheet is opt-in: it is only read when debug was asked for.
    if (params.debug === true) {
      const debug = envelope.debug as { out?: string } | undefined;
      const debugSheet = debug?.out === undefined ? null : pngBlock(debug.out, cwd);
      if (debugSheet !== null) {
        content.push(debugSheet);
      }
    }
  }

  const result: ToolResult = { content };
  if (envelope.ok !== true) {
    result.isError = true;
  }
  return result;
}

const BY_NAME = new Set(TOOL_DEFINITIONS.map((tool) => tool.name));

export function isToolName(name: string): boolean {
  return BY_NAME.has(name);
}
