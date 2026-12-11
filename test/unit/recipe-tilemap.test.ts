// NOTE: this dedicated file lives under test/recipe/ alongside the other
// per-version suites (version-1-2/1-3/1-4.test.ts).
/**
 * Schema 1.5: an optional, version-gated `tilemap` block. A tilemap is either
 * explicit (`tiles`) or auto (`terrain` + `auto`); the grid must exactly cover
 * the canvas and every `tileset` entry must name a declared part. Phase 1
 * validates the block's shape and canonicalizes it; resolving terrain to
 * tiles is a later phase.
 */

import { describe, expect, it } from 'vitest';
import { PxError } from '../../src/core/errors.js';
import { parseRecipe } from '../../src/core/recipe/parse.js';
import { serializeRecipe } from '../../src/core/recipe/serialize.js';

const CLEAN_LAYERS = [{ id: 'base', ops: [['rect', 0, 0, 4, 4, 'c.0']] }];

function explicitTilemap(): Record<string, unknown> {
  return {
    tile_width: 4,
    tile_height: 4,
    columns: 2,
    rows: 2,
    tileset: ['grass', 'dirt'],
    tiles: [
      [0, 1],
      [-1, 0],
    ],
  };
}

function autoTilemap(): Record<string, unknown> {
  return {
    tile_width: 4,
    tile_height: 4,
    columns: 2,
    rows: 2,
    tileset: ['grass', 'dirt'],
    terrain: [
      ['grass', 'sand'],
      [null, 'grass'],
    ],
    auto: {
      sand: { '16': 1, '0': 1 },
      grass: { '255': 0, '0': 1, '16': 0, '128': 0, '1': 1 },
    },
  };
}

function document(tilemap?: unknown, version: unknown = '1.5'): Record<string, unknown> {
  const raw: Record<string, unknown> = {
    version,
    meta: { name: 'field', width: 8, height: 8, alpha_mode: 'binary' },
    palette: {
      c: { colors: ['#000000', '#ffffff'] },
      steel: {
        ramp: {
          outline: '#11151c',
          shadow: '#333a44',
          base: '#7d8a9a',
          highlight: '#c8d4e0',
        },
      },
      leather: { ramp: { t0: '#4a2f1b', t1: '#8a5a30' } },
    },
    parts: {
      grass: { material: 'steel' },
      dirt: { material: 'leather' },
    },
    anchors: {},
    layers: CLEAN_LAYERS,
  };
  if (tilemap !== undefined) {
    raw.tilemap = tilemap;
  }
  return raw;
}

function parseDoc(doc: Record<string, unknown>) {
  return parseRecipe(JSON.stringify(doc));
}

function codeOf(run: () => unknown): string {
  try {
    run();
  } catch (error) {
    if (error instanceof PxError) {
      return error.code;
    }
    return 'not-a-px-error';
  }
  return 'no-error';
}

function messageOf(run: () => unknown): string {
  try {
    run();
  } catch (error) {
    if (error instanceof PxError) {
      return `${error.message} ${error.hint}`;
    }
  }
  return '';
}

function reject(
  makeTilemap: () => Record<string, unknown>,
  mutate: (tilemap: Record<string, unknown>) => void,
  code: string,
): void {
  const doc = document(makeTilemap());
  mutate(doc.tilemap as Record<string, unknown>);
  expect(codeOf(() => parseDoc(doc))).toBe(code);
}

describe('schema 1.5 tilemap acceptance', () => {
  it('accepts a plain 1.5 recipe without a tilemap (additive)', () => {
    const { recipe } = parseDoc(document());
    expect(recipe.version).toBe('1.5');
    expect(recipe.tilemap).toBeUndefined();
    expect(serializeRecipe(recipe)).not.toContain('"tilemap"');
  });

  it('accepts an explicit tilemap and normalizes it to camelCase', () => {
    const { recipe } = parseDoc(document(explicitTilemap()));
    expect(recipe.tilemap).toEqual({
      tileWidth: 4,
      tileHeight: 4,
      columns: 2,
      rows: 2,
      tileset: ['grass', 'dirt'],
      tiles: [
        [0, 1],
        [-1, 0],
      ],
    });
  });

  it('round-trips an explicit tilemap byte-identically (twice), between anchors and layers', () => {
    const once = serializeRecipe(parseDoc(document(explicitTilemap())).recipe);
    expect(serializeRecipe(parseDoc(JSON.parse(once) as Record<string, unknown>).recipe)).toBe(
      once,
    );
    expect(once.indexOf('"anchors"')).toBeLessThan(once.indexOf('"tilemap"'));
    expect(once.indexOf('"tilemap"')).toBeLessThan(once.indexOf('"layers"'));
    const tilemapKeys = [
      '"tile_width"',
      '"tile_height"',
      '"columns"',
      '"rows"',
      '"tileset"',
      '"tiles"',
    ];
    for (let index = 1; index < tilemapKeys.length; index += 1) {
      expect(once.indexOf(tilemapKeys[index - 1] as string)).toBeLessThan(
        once.indexOf(tilemapKeys[index] as string),
      );
    }
  });

  it('accepts an auto tilemap and normalizes terrain/auto', () => {
    const { recipe } = parseDoc(document(autoTilemap()));
    expect(recipe.tilemap).toEqual({
      tileWidth: 4,
      tileHeight: 4,
      columns: 2,
      rows: 2,
      tileset: ['grass', 'dirt'],
      terrain: [
        ['grass', 'sand'],
        [null, 'grass'],
      ],
      auto: {
        grass: { '0': 1, '1': 1, '16': 0, '128': 0, '255': 0 },
        sand: { '0': 1, '16': 1 },
      },
    });
  });

  it('round-trips an auto tilemap byte-identically with sorted terrain keys and numeric mask order', () => {
    const once = serializeRecipe(parseDoc(document(autoTilemap())).recipe);
    const twice = serializeRecipe(parseDoc(JSON.parse(once) as Record<string, unknown>).recipe);
    expect(twice).toBe(once);
    expect(once.indexOf('"terrain"')).toBeLessThan(once.indexOf('"auto"'));
    const autoSection = once.slice(once.indexOf('"auto"'));
    expect(autoSection.indexOf('"grass"')).toBeLessThan(autoSection.indexOf('"sand"'));
    expect(autoSection.indexOf('"0"')).toBeLessThan(autoSection.indexOf('"16"'));
    expect(autoSection.indexOf('"16"')).toBeLessThan(autoSection.indexOf('"255"'));
  });

  it('rejects a tilemap at 1.4 and 1.1 with an error that names 1.5', () => {
    for (const version of ['1.4', '1.1']) {
      const run = () => parseDoc(document(explicitTilemap(), version));
      expect(codeOf(run)).toBe('E_BAD_VERSION');
      expect(messageOf(run)).toContain('1.5');
      const autoRun = () => parseDoc(document(autoTilemap(), version));
      expect(codeOf(autoRun)).toBe('E_BAD_VERSION');
      expect(messageOf(autoRun)).toContain('1.5');
    }
  });
});

describe('schema 1.5 explicit tilemap rejection', () => {
  it('rejects a tile index at or beyond the tileset length and below -1', () => {
    reject(
      explicitTilemap,
      (tilemap) => {
        tilemap.tiles = [
          [2, 1],
          [-1, 0],
        ];
      },
      'E_BAD_PARAM',
    );
    reject(
      explicitTilemap,
      (tilemap) => {
        tilemap.tiles = [
          [-2, 1],
          [-1, 0],
        ];
      },
      'E_BAD_PARAM',
    );
  });

  it('rejects the wrong row count and the wrong row length', () => {
    reject(
      explicitTilemap,
      (tilemap) => {
        tilemap.tiles = [[0, 1]];
      },
      'E_BAD_META',
    );
    reject(
      explicitTilemap,
      (tilemap) => {
        tilemap.tiles = [[0], [-1, 0]];
      },
      'E_BAD_META',
    );
  });

  it('rejects columns = 0 and a grid that does not exactly cover the canvas', () => {
    reject(
      explicitTilemap,
      (tilemap) => {
        tilemap.columns = 0;
      },
      'E_BAD_PARAM',
    );
    reject(
      explicitTilemap,
      (tilemap) => {
        tilemap.tile_width = 2;
      },
      'E_BAD_META',
    );
    reject(
      explicitTilemap,
      (tilemap) => {
        tilemap.rows = 3;
      },
      'E_BAD_META',
    );
  });

  it('rejects an unknown tileset part, a duplicate tileset part and an empty tileset', () => {
    reject(
      explicitTilemap,
      (tilemap) => {
        tilemap.tileset = ['grass', 'stone'];
      },
      'E_PART_UNKNOWN',
    );
    reject(
      explicitTilemap,
      (tilemap) => {
        tilemap.tileset = ['grass', 'grass'];
      },
      'E_BAD_META',
    );
    reject(
      explicitTilemap,
      (tilemap) => {
        tilemap.tileset = [];
      },
      'E_BAD_META',
    );
  });
});

describe('schema 1.5 auto tilemap rejection', () => {
  it('rejects tiles + terrain together, neither mode, and terrain/auto alone', () => {
    reject(
      explicitTilemap,
      (tilemap) => {
        tilemap.terrain = [
          ['grass', null],
          [null, 'grass'],
        ];
        tilemap.auto = { grass: { '0': 0 } };
      },
      'E_BAD_META',
    );
    reject(
      explicitTilemap,
      (tilemap) => {
        delete tilemap.tiles;
      },
      'E_BAD_META',
    );
    reject(
      autoTilemap,
      (tilemap) => {
        delete tilemap.auto;
      },
      'E_BAD_META',
    );
    reject(
      autoTilemap,
      (tilemap) => {
        delete tilemap.terrain;
      },
      'E_BAD_META',
    );
  });

  it('rejects mask keys "-1", "256" and "abc"', () => {
    for (const mask of ['-1', '256', 'abc']) {
      reject(
        autoTilemap,
        (tilemap) => {
          const auto = tilemap.auto as Record<string, Record<string, number>>;
          auto.grass = { [mask]: 0 };
        },
        'E_BAD_PARAM',
      );
    }
  });

  it('rejects numeric-duplicate masks "255" and "0255"', () => {
    reject(
      autoTilemap,
      (tilemap) => {
        const auto = tilemap.auto as Record<string, Record<string, number>>;
        auto.grass = { '255': 0, '0255': 1 };
      },
      'E_BAD_PARAM',
    );
  });

  it('rejects a table tile index out of range', () => {
    reject(
      autoTilemap,
      (tilemap) => {
        const auto = tilemap.auto as Record<string, Record<string, number>>;
        auto.grass = { '0': 2 };
      },
      'E_BAD_PARAM',
    );
    reject(
      autoTilemap,
      (tilemap) => {
        const auto = tilemap.auto as Record<string, Record<string, number>>;
        auto.grass = { '0': -1 };
      },
      'E_BAD_PARAM',
    );
  });

  it('rejects a grid terrain missing from the table and a table terrain unused by the grid', () => {
    reject(
      autoTilemap,
      (tilemap) => {
        const auto = tilemap.auto as Record<string, number>;
        delete auto.sand;
      },
      'E_BAD_META',
    );
    reject(
      autoTilemap,
      (tilemap) => {
        const auto = tilemap.auto as Record<string, Record<string, number>>;
        auto.stone = { '0': 0 };
      },
      'E_BAD_META',
    );
  });

  it('rejects an empty-string terrain id in the grid', () => {
    reject(
      autoTilemap,
      (tilemap) => {
        tilemap.terrain = [
          ['grass', ''],
          [null, 'grass'],
        ];
      },
      'E_BAD_PARAM',
    );
  });
});
