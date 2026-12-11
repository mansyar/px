/**
 * P3.T2 (FR-6, AC-5): scripted task-scenario proof driven through the MCP
 * surface using only the new inspection tools. A recipe paints a 2x2 green
 * block at (2,2) where red belongs, inside a solid 4x4 blue-bordered tile on
 * an 8x8 canvas so the paint is connected. The agent produces the before
 * image with a full-canvas px_crop (a new tool), locates the wrong pixels
 * with px_inspect_pixels, confirms the count by histogram, repaints the block
 * red, verifies the edit with render-diff, and sees the fixed tile large via
 * crop. Recipe file writes are harness setup, not tool calls: every MCP tool
 * call below is one of px_crop / px_inspect_pixels / px_histogram /
 * px_render_diff. Every step asserts exact pixels, counts and bounds.
 */

import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { callTool } from '../../src/mcp/tools.js';
import { decodePng } from '../../src/render/png.js';

const dirs: string[] = [];

const BLOCK: ReadonlyArray<readonly [number, number]> = [
  [2, 2],
  [3, 2],
  [2, 3],
  [3, 3],
];

function recipeText(blockColor: string): string {
  return JSON.stringify({
    version: '1.4',
    meta: { name: 'tile', width: 8, height: 8, alpha_mode: 'binary' },
    palette: { c: { colors: ['#ff0000', '#00ff00', '#0000ff'] } },
    layers: [
      {
        id: 'base',
        ops: [
          [
            'set_pixels',
            [
              [1, 1],
              [2, 1],
              [3, 1],
              [4, 1],
              [1, 2],
              [4, 2],
              [1, 3],
              [4, 3],
              [1, 4],
              [2, 4],
              [3, 4],
              [4, 4],
            ],
            'c.2',
          ],
          ['set_pixels', BLOCK, blockColor],
        ],
      },
    ],
  });
}

interface PixelEntry {
  x: number;
  y: number;
  index: number | null;
  hex: string | null;
  rgba: [number, number, number, number];
}

interface HistogramEntry {
  index: number | null;
  hex: string | null;
  alpha: number;
  count: number;
}

function mcpCall(
  dir: string,
  tool: string,
  args: Record<string, unknown>,
): { text: string; payload: Record<string, unknown> } {
  const result = callTool(tool, args, { cwd: dir });
  const text = (result.content[0] as { text: string }).text;
  const payload = JSON.parse(text) as Record<string, unknown>;
  expect(payload.ok).toBe(true);
  return { text, payload };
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

describe('agent visual inspection scenario (P3.T2, FR-6/AC-5)', () => {
  it('locates a wrong tile, diffs the fix, and crops the repaired tile, via MCP only', () => {
    const dir = mkdtempSync(join(tmpdir(), 'px-inspect-scenario-'));
    dirs.push(dir);
    // Step 1: the wrong recipe — green (slot c.1) where red belongs.
    writeFileSync(join(dir, 'wrong.px.json'), recipeText('c.1'));

    // Step 2: crop the full canvas from the wrong recipe as the before PNG,
    // then inspect that PNG over the full canvas.
    mcpCall(dir, 'px_crop', { file: 'wrong.px.json', region: '0,0,8,8', out: 'before.png' });
    const firstInspect = mcpCall(dir, 'px_inspect_pixels', { png: 'before.png' });
    const pixels = firstInspect.payload.pixels as PixelEntry[];
    expect(pixels).toHaveLength(64);
    for (const [x, y] of BLOCK) {
      const pixel = pixels.find((entry) => entry.x === x && entry.y === y);
      expect(pixel).toEqual({ x, y, index: null, hex: '#00ff00', rgba: [0, 255, 0, 255] });
    }
    const greenPixels = pixels.filter((entry) => entry.hex === '#00ff00');
    expect(greenPixels).toHaveLength(4);
    expect(greenPixels.map((entry) => [entry.x, entry.y])).toEqual(BLOCK);

    // Step 3: histogram the recipe file — the wrong colour is slot 1, count 4.
    const histogram = mcpCall(dir, 'px_histogram', { file: 'wrong.px.json' });
    const colors = histogram.payload.colors as HistogramEntry[];
    expect(colors.find((entry) => entry.hex === '#00ff00')).toEqual({
      index: 1,
      hex: '#00ff00',
      alpha: 255,
      count: 4,
    });

    // Step 4: repaint the block red (slot c.0) and diff against the before PNG.
    writeFileSync(join(dir, 'fixed.px.json'), recipeText('c.0'));
    const diff = mcpCall(dir, 'px_render_diff', { file: 'fixed.px.json', png: 'before.png' });
    expect(diff.payload.equal).toBe(false);
    expect(diff.payload.total).toBe(64);
    expect(diff.payload.mismatched).toBe(4);
    expect(diff.payload.bounds).toEqual({ x: 2, y: 2, width: 2, height: 2 });

    // Step 5: crop the block rect from the fixed recipe and see it large.
    const crop = mcpCall(dir, 'px_crop', {
      file: 'fixed.px.json',
      region: '2,2,2,2',
      out: 'fixed-tile.png',
    });
    expect(crop.payload.width).toBe(2);
    expect(crop.payload.height).toBe(2);
    const decoded = decodePng(readFileSync(join(dir, 'fixed-tile.png')));
    expect(decoded.width).toBe(2);
    expect(decoded.height).toBe(2);
    for (let y = 0; y < 2; y += 1) {
      for (let x = 0; x < 2; x += 1) {
        expect(pixelAt(decoded.rgba, 2, x, y)).toEqual([255, 0, 0, 255]);
      }
    }

    // Step 6 (determinism): repeat the inspect call and the crop.
    const secondInspect = mcpCall(dir, 'px_inspect_pixels', { png: 'before.png' });
    expect(secondInspect.text).toBe(firstInspect.text);
    mcpCall(dir, 'px_crop', {
      file: 'fixed.px.json',
      region: '2,2,2,2',
      out: 'fixed-tile-2.png',
    });
    const firstCropBytes = readFileSync(join(dir, 'fixed-tile.png'));
    const secondCropBytes = readFileSync(join(dir, 'fixed-tile-2.png'));
    expect(secondCropBytes.equals(firstCropBytes)).toBe(true);
  });
});
