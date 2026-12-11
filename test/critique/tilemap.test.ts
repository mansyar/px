/**
 * Review regression: a tilemap recipe compiles a synthetic bottom `tilemap`
 * layer ahead of the drawn layers. Critique fix ops carry `target_layer`, which
 * must name a recipe layer — never the synthetic tilemap layer, which no recipe
 * declares and target-layer validation would reject.
 */

import { describe, expect, it } from 'vitest';
import { compileRecipe } from '../../src/core/compile.js';
import { parseRecipe } from '../../src/core/recipe/parse.js';
import { buildCritique } from '../../src/critique/index.js';
import { rasterizeSlots } from '../../src/render/flatten.js';
import { encodePng } from '../../src/render/png.js';

function tilemapRecipe() {
  return parseRecipe(
    JSON.stringify({
      version: '1.5',
      meta: { name: 'critique-tilemap', width: 32, height: 32, alpha_mode: 'binary' },
      palette: {
        grass: { ramp: { t0: '#00aa00', t1: '#008800' } },
        steel: {
          ramp: { outline: '#000000', shadow: '#333333', base: '#888888', highlight: '#ffffff' },
        },
      },
      parts: { grass: { material: 'grass' } },
      design: {
        subject: 'prop',
        light: 'top-left',
        hierarchy: ['grass'],
        values: { grass: 3 },
        edges: { silhouette: 'outline', material: 'shadow', detail: 'highlight' },
        materials: ['steel'],
        style: '@project',
      },
      tilemap: {
        tile_width: 8,
        tile_height: 8,
        columns: 4,
        rows: 4,
        tileset: ['grass'],
        tiles: [
          [0, -1, -1, -1],
          [-1, -1, -1, -1],
          [-1, -1, -1, -1],
          [-1, -1, -1, -1],
        ],
      },
      layers: [
        {
          id: 'base',
          ops: [{ op: 'rect', x: 0, y: 0, w: 8, h: 8, color: 'grass.t0', part: 'grass' }],
        },
      ],
    }),
  ).recipe;
}

describe('critique on a tilemap recipe', () => {
  it('targets fix ops at declared recipe layers, never the synthetic tilemap layer', () => {
    const recipe = tilemapRecipe();
    const compiled = compileRecipe(recipe);
    // Sanity: the synthetic layer really is compiled first, so a naive
    // layers[0] pick would target it.
    expect(compiled.layers[0]?.id).toBe('tilemap');
    const png = encodePng(
      compiled.width,
      compiled.height,
      rasterizeSlots(compiled.flattened, compiled.width, compiled.height, compiled.slots),
    );
    const report = buildCritique({ recipe, compiled, png, lint: [] });
    const layerIds = recipe.layers.map((layer) => layer.id);
    const targets = report.findings.flatMap((finding) => {
      const op = finding.fix?.op;
      return op !== undefined && 'target_layer' in op ? [op.target_layer] : [];
    });
    // The sparse tilemap (one 8x8 tile of 32x32) must trip the silhouette fix.
    expect(targets.length).toBeGreaterThan(0);
    for (const target of targets) {
      expect(layerIds).toContain(target);
    }
    expect(targets).not.toContain('tilemap');
  });
});
