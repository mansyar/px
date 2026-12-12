import { describe, expect, it } from 'vitest';
import { PxError } from '../../src/core/errors.js';
import {
  CATALOG_KINDS,
  type CatalogEntry,
  catalogEntries,
} from '../../src/core/inspect/catalog.js';
import { parseRecipe } from '../../src/core/recipe/parse.js';

/**
 * Phase 1 pinning (verification/phase-1.md): recipe-scoped declaration
 * enumeration. Parts carry only declared fields (painted/bounds/tones belong
 * to px_inspect), materials carry family kind + slots + ramp-role
 * availability, tilesets carry one entry per tileset member of the recipe's
 * single tilemap. Filter is a case-sensitive substring on `name` only.
 */

function codeOf(run: () => unknown): string {
  try {
    run();
  } catch (error) {
    if (error instanceof PxError) {
      return error.code;
    }
    throw error;
  }
  throw new Error('expected a PxError');
}

function fixture(partsOrder: string[] = ['blade', 'grip', 'bark']) {
  const allParts: Record<string, unknown> = {
    blade: { material: 'steel', gloss: 'metal', z: 2, facing: 'right' },
    grip: { material: 'wood', gloss: 'cloth', z: 0 },
    bark: { material: 'leather' },
  };
  const parts: Record<string, unknown> = {};
  for (const name of partsOrder) {
    parts[name] = allParts[name];
  }
  const doc = {
    version: '1.5',
    meta: { name: 'catalog-unit', width: 8, height: 8, alpha_mode: 'binary' },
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
      leather: { ramp: { t0: '#4a2f1b', t1: '#6b4423', t2: '#8a5a30', t3: '#b07f4a' } },
      wood: { derive: { base: '#8a5a2b', stops: 4 } },
    },
    parts,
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
  return parseRecipe(JSON.stringify(doc));
}

function names(entries: readonly CatalogEntry[]): string[] {
  return entries.map((entry) => entry.name);
}

describe('catalogEntries: parts', () => {
  it('lists declared parts name-sorted with declared fields only', () => {
    const { recipe, slots } = fixture();
    expect(catalogEntries(recipe, slots, 'parts')).toEqual([
      // bark declares no gloss/z/facing: normalize defaults gloss matte, z 0,
      // and the facing key stays absent.
      { name: 'bark', material: 'leather', gloss: 'matte', z: 0 },
      { name: 'blade', material: 'steel', gloss: 'metal', z: 2, facing: 'right' },
      { name: 'grip', material: 'wood', gloss: 'cloth', z: 0 },
    ]);
  });

  it('is deterministic regardless of declaration order and does not mutate the recipe', () => {
    const forward = fixture();
    const reversed = fixture(['grip', 'blade', 'bark']);
    const before = JSON.stringify(forward.recipe);
    const entries = catalogEntries(forward.recipe, forward.slots, 'parts');
    expect(entries).toEqual(catalogEntries(reversed.recipe, reversed.slots, 'parts'));
    expect(catalogEntries(forward.recipe, forward.slots, 'parts')).toEqual(entries);
    expect(JSON.stringify(forward.recipe)).toBe(before);
  });
});

describe('catalogEntries: materials', () => {
  it('lists palette families with kind, slots and ramp-role availability', () => {
    const { recipe, slots } = fixture();
    expect(catalogEntries(recipe, slots, 'materials')).toEqual([
      { name: 'leaf', kind: 'flat', slots: ['leaf.0', 'leaf.1'], roles: [] },
      {
        name: 'leather',
        kind: 'ramp',
        slots: ['leather.t0', 'leather.t1', 'leather.t2', 'leather.t3'],
        // Tones-only ramp: roles derived highlight=t0, base=t1, shadow=t3,
        // reported in RAMP_ROLES canonical order (outline, shadow, base,
        // highlight) filtered to what the family defines.
        roles: ['shadow', 'base', 'highlight'],
      },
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
});

describe('catalogEntries: tilesets', () => {
  it('lists one entry per tileset member with tilemap identity and tile fields', () => {
    const { recipe, slots } = fixture();
    // Name-sorted, so bark (tileset index 1) precedes blade (index 0);
    // `index` preserves the tile-index mapping into `tiles` grids.
    expect(catalogEntries(recipe, slots, 'tilesets')).toEqual([
      { name: 'bark', tilemap: 0, index: 1, tile_width: 4, tile_height: 4, columns: 2, rows: 2 },
      { name: 'blade', tilemap: 0, index: 0, tile_width: 4, tile_height: 4, columns: 2, rows: 2 },
    ]);
  });
});

describe('catalogEntries: filter', () => {
  it('matches a case-sensitive substring of the name only', () => {
    const { recipe, slots } = fixture();
    expect(names(catalogEntries(recipe, slots, 'parts', 'bl'))).toEqual(['blade']);
    expect(names(catalogEntries(recipe, slots, 'parts', 'BL'))).toEqual([]);
    expect(names(catalogEntries(recipe, slots, 'materials', 'e'))).toEqual([
      'leaf',
      'leather',
      'steel',
    ]);
    expect(names(catalogEntries(recipe, slots, 'tilesets', 'ba'))).toEqual(['bark']);
  });

  it('treats an absent filter and an empty filter as the full list', () => {
    const { recipe, slots } = fixture();
    const all = catalogEntries(recipe, slots, 'parts');
    expect(catalogEntries(recipe, slots, 'parts', undefined)).toEqual(all);
    expect(catalogEntries(recipe, slots, 'parts', '')).toEqual(all);
  });

  it('returns an empty list for a no-match filter instead of throwing', () => {
    const { recipe, slots } = fixture();
    expect(catalogEntries(recipe, slots, 'materials', 'zzz')).toEqual([]);
  });
});

describe('catalogEntries: empty declarations and errors', () => {
  it('publishes exactly the three pinned kinds', () => {
    expect([...CATALOG_KINDS]).toEqual(['parts', 'materials', 'tilesets']);
  });

  it('returns valid empty lists when a recipe declares no parts or tilemap', () => {
    const parsed = parseRecipe(
      JSON.stringify({
        version: '1.5',
        meta: { name: 'catalog-empty', width: 8, height: 8, alpha_mode: 'binary' },
        palette: { main: { colors: ['#112233'] } },
        anchors: {},
        layers: [{ id: 'base', ops: [['rect', 0, 0, 2, 2, 'main.0']] }],
      }),
    );
    expect(catalogEntries(parsed.recipe, parsed.slots, 'parts')).toEqual([]);
    expect(catalogEntries(parsed.recipe, parsed.slots, 'tilesets')).toEqual([]);
    expect(catalogEntries(parsed.recipe, parsed.slots, 'materials')).toEqual([
      { name: 'main', kind: 'flat', slots: ['main.0'], roles: [] },
    ]);
  });

  it('breaks same-name tileset ties by tileset index', () => {
    const { recipe, slots } = fixture();
    // Duplicates are rejected by recipe validation, so exercise the pinned
    // tie-break through a direct core call on a mutated parsed recipe.
    if (recipe.tilemap !== undefined) {
      recipe.tilemap.tileset = ['bark', 'blade', 'bark'];
    }
    const entries = catalogEntries(recipe, slots, 'tilesets');
    expect(entries.map((e) => `${e.name}:${'index' in e ? e.index : -1}`)).toEqual([
      'bark:0',
      'bark:2',
      'blade:1',
    ]);
  });

  it('copies vector facing values so entries cannot mutate the recipe', () => {
    const { recipe, slots } = fixture();
    const blade = recipe.parts?.blade;
    if (blade !== undefined) {
      blade.facing = [0, 1, 0];
    }
    const [entry] = catalogEntries(recipe, slots, 'parts', 'blade');
    const facing = entry !== undefined && 'material' in entry ? entry.facing : undefined;
    if (Array.isArray(facing)) {
      facing[0] = 99;
    }
    expect(recipe.parts?.blade?.facing).toEqual([0, 1, 0]);
  });

  it('rejects an unknown kind with E_BAD_PARAM', () => {
    const { recipe, slots } = fixture();
    expect(codeOf(() => catalogEntries(recipe, slots, 'bogus'))).toBe('E_BAD_PARAM');
    expect(codeOf(() => catalogEntries(recipe, slots, ''))).toBe('E_BAD_PARAM');
  });
});
