/**
 * P2.T3 (20261212-agent-discovery-verbs, FR-1..FR-4, AC-6): discover-only
 * task proof. Following the AVI scenario precedent
 * (`test/integration/inspect-scenario.test.ts`), the recipe file write is
 * harness setup only — every agent step below goes through MCP `callTool`,
 * and no step reads the recipe source. `px_catalog` is the only discovery
 * surface: the agent selects a tileset member, confirms its part entry and
 * material family from catalog payloads, derives a paintable slot from the
 * family's slots, authors a draw op referencing that discovered part and
 * slot, then validates and renders through the existing verbs.
 */

import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { callTool } from '../../src/mcp/tools.js';
import { decodePng } from '../../src/render/png.js';
import { sha256Hex } from '../../src/render/render.js';

const dirs: string[] = [];

const FILE = 'scene.px.json';

function recipeText(): string {
  return JSON.stringify({
    version: '1.5',
    meta: { name: 'catalog-scene', width: 16, height: 16, alpha_mode: 'binary' },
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
      bark: { material: 'wood' },
    },
    anchors: {},
    // Harness prototypes: each declared tileset member owns one 4x4
    // part-tagged block, as draw-time tilemap validation requires.
    layers: [
      {
        id: 'base',
        ops: [
          { op: 'rect', x: 0, y: 0, w: 4, h: 4, color: 'steel.base', part: 'blade' },
          { op: 'rect', x: 4, y: 0, w: 4, h: 4, color: 'wood.t1', part: 'bark' },
        ],
      },
    ],
    tilemap: {
      tile_width: 4,
      tile_height: 4,
      columns: 4,
      rows: 4,
      tileset: ['blade', 'bark'],
      tiles: [
        [0, 1, -1, -1],
        [-1, -1, -1, -1],
        [-1, -1, -1, -1],
        [-1, -1, -1, -1],
      ],
    },
  });
}

interface PartEntry {
  name: string;
  material: string;
  gloss: string;
  z: number;
  facing?: string;
}

interface MaterialEntry {
  name: string;
  kind: string;
  slots: string[];
  roles: string[];
}

interface TilesetEntry {
  name: string;
  tilemap: number;
  index: number;
  tile_width: number;
  tile_height: number;
  columns: number;
  rows: number;
}

function mcpCall(
  dir: string,
  tool: string,
  args: Record<string, unknown>,
): Record<string, unknown> {
  const result = callTool(tool, args, { cwd: dir });
  const text = (result.content[0] as { text: string }).text;
  const payload = JSON.parse(text) as Record<string, unknown>;
  expect(payload.ok, JSON.stringify(payload)).toBe(true);
  return payload;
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

describe('agent discovery scenario (P2.T3, AC-6)', () => {
  it('discovers identifiers via px_catalog only, authors an edit, validates and renders', () => {
    const dir = mkdtempSync(join(tmpdir(), 'px-catalog-scenario-'));
    dirs.push(dir);
    // Harness setup only: the agent steps below never read this file.
    writeFileSync(join(dir, FILE), recipeText(), 'utf8');

    // Step 1: discover the palette families and their paintable slots.
    const materials = mcpCall(dir, 'px_catalog', { file: FILE, kind: 'materials' });
    expect(materials.entries).toEqual([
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
    const steel = (materials.entries as MaterialEntry[]).find((entry) => entry.name === 'steel');
    expect(steel).toBeDefined();

    // Step 2: discover the declared parts.
    const parts = mcpCall(dir, 'px_catalog', { file: FILE, kind: 'parts' });
    expect(parts.entries).toEqual([
      { name: 'bark', material: 'wood', gloss: 'matte', z: 0 },
      { name: 'blade', material: 'steel', gloss: 'metal', z: 2, facing: 'right' },
    ]);

    // Step 3: discover the tileset members (tilemap 0, index = tile index).
    const tilesets = mcpCall(dir, 'px_catalog', { file: FILE, kind: 'tilesets' });
    expect(tilesets.entries).toEqual([
      { name: 'bark', tilemap: 0, index: 1, tile_width: 4, tile_height: 4, columns: 4, rows: 4 },
      { name: 'blade', tilemap: 0, index: 0, tile_width: 4, tile_height: 4, columns: 4, rows: 4 },
    ]);

    // Step 4: select identifiers from the catalog payloads alone — the
    // tileset member at index 0, its part entry, that part's material
    // family, and a highlight slot that family actually defines.
    const chosenTile = (tilesets.entries as TilesetEntry[]).find((entry) => entry.index === 0);
    expect(chosenTile).toEqual({
      name: 'blade',
      tilemap: 0,
      index: 0,
      tile_width: 4,
      tile_height: 4,
      columns: 4,
      rows: 4,
    });
    const chosenPart = (parts.entries as PartEntry[]).find(
      (entry) => entry.name === chosenTile?.name,
    );
    expect(chosenPart?.material).toBe(steel?.name);
    const chosenSlot = steel?.slots.find((slot) => slot.endsWith('.highlight'));
    expect(chosenSlot).toBe('steel.highlight');

    // Step 5: author a small edit referencing only discovered names — a
    // 4x4 rect in the discovered slot (the slot of the discovered part's
    // material family), edge-adjacent to the painted prototype strip so it
    // stays connected. Untagged: part-tagged pixels would widen the
    // tileset member's prototype bounds beyond exactly 4x4.
    const draw = mcpCall(dir, 'px_draw', {
      file: FILE,
      layer: 'base',
      ops: [
        {
          op: 'rect',
          x: 8,
          y: 2,
          w: 4,
          h: 4,
          color: chosenSlot,
        },
      ],
    });
    expect(draw.command).toBe('draw');

    // Step 6: validate the edited recipe through the existing verb.
    // Two 4x4 harness prototypes (32) + 4x4 authored rect (16) = 48 pixels.
    const validated = mcpCall(dir, 'px_validate', { file: FILE });
    expect(validated.command).toBe('validate');
    expect(validated.canvas).toEqual({ width: 16, height: 16 });
    expect(validated.pixel_count).toBe(48);

    // Step 7: render successfully and confirm the authored pixels landed.
    const rendered = mcpCall(dir, 'px_render', { file: FILE, out: 'out.png' });
    expect(rendered.command).toBe('render');
    expect(rendered.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(existsSync(join(dir, 'out.png'))).toBe(true);
    const pngBytes = readFileSync(join(dir, 'out.png'));
    expect(sha256Hex(pngBytes)).toBe(rendered.sha256);
    const decoded = decodePng(pngBytes);
    expect(decoded.width).toBe(16);
    expect(decoded.height).toBe(16);
    expect(pixelAt(decoded.rgba, 16, 8, 2)).toEqual([0xc8, 0xd4, 0xe0, 255]);
    expect(pixelAt(decoded.rgba, 16, 11, 5)).toEqual([0xc8, 0xd4, 0xe0, 255]);
    expect(pixelAt(decoded.rgba, 16, 0, 0)).toEqual([0x7d, 0x8a, 0x9a, 255]);

    // Step 8: catalog still reports the same declarations — the authored
    // pixels declared nothing new.
    const after = mcpCall(dir, 'px_catalog', { file: FILE, kind: 'parts' });
    expect(after.entries).toEqual(parts.entries);
  });
});
