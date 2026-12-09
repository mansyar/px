/**
 * FR-3/AC-3: a design block inherits its project style from an explicitly
 * supplied base directory. No global cache, no ambient cwd in the library.
 */

import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  EMBEDDED_STYLE_PATH,
  normalizeDesign,
  resolveDesign,
  resolveStyleStrictDefault,
} from '../../src/core/design.js';
import { parseRecipe } from '../../src/core/recipe/parse.js';
import { serializeRecipe } from '../../src/core/recipe/serialize.js';

const dirs: string[] = [];

function makeDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'px-style-'));
  dirs.push(dir);
  return dir;
}

function writeStyle(dir: string, file = 'px.style.json', overrides: Record<string, unknown> = {}) {
  writeFileSync(
    join(dir, file),
    JSON.stringify({
      allowed_ramps: ['brass', 'glass'],
      edge_vocabulary: ['none', 'outline', 'shadow', 'highlight'],
      default_light: 'bottom-right',
      min_contrast: 2,
      value_rules: { hero: 5 },
      ...overrides,
    }),
  );
}

function recipe(overrides: Record<string, unknown> = {}) {
  return JSON.stringify({
    version: '1.2',
    meta: { name: 'v', width: 8, height: 8, alpha_mode: 'binary' },
    palette: {
      ink: {
        ramp: {
          outline: '#000000',
          shadow: '#333333',
          base: '#888888',
          highlight: '#ffffff',
        },
      },
    },
    parts: { body: { material: 'ink' } },
    design: {
      subject: 'lantern',
      hierarchy: ['body'],
      values: { body: 3 },
      edges: { silhouette: 'outline', material: 'shadow', detail: 'highlight' },
      materials: ['brass'],
      style: '@project',
      ...overrides,
    },
    anchors: {},
    layers: [
      {
        id: 'base',
        ops: [{ op: 'rect', x: 0, y: 0, w: 1, h: 1, color: 'ink.base', part: 'body' }],
      },
    ],
  });
}

function codeOf(run: () => unknown): string {
  try {
    run();
  } catch (error) {
    return (error as { code?: string }).code ?? 'THREW';
  }
  return 'NO_ERROR';
}

afterEach(() => {
  while (dirs.length > 0) {
    const dir = dirs.pop();
    if (dir !== undefined) rmSync(dir, { recursive: true, force: true });
  }
});

describe('project style inheritance', () => {
  it('fills an omitted light with default_light', () => {
    const dir = makeDir();
    writeStyle(dir);
    const parsed = parseRecipe(recipe(), { baseDir: dir });
    expect(parsed.recipe.design?.light).toBe('bottom-right');
  });

  it('lets an explicit design field override the style default', () => {
    const dir = makeDir();
    writeStyle(dir);
    const parsed = parseRecipe(recipe({ light: 'top-left' }), { baseDir: dir });
    expect(parsed.recipe.design?.light).toBe('top-left');
  });

  it('exposes the resolved style and its path', () => {
    const dir = makeDir();
    writeStyle(dir);
    const parsed = parseRecipe(recipe(), { baseDir: dir });
    expect(parsed.design?.style.allowedRamps).toEqual(['brass', 'glass']);
    expect(parsed.design?.style.minContrast).toBe(2);
    expect(parsed.design?.stylePath).toBe(join(dir, 'px.style.json'));
  });

  it('raises E_STYLE_MISSING naming the path and how to create it', () => {
    const dir = makeDir();
    let message = '';
    let hint = '';
    try {
      parseRecipe(recipe(), { baseDir: dir });
    } catch (error) {
      const px = error as { code?: string; message?: string; hint?: string };
      expect(px.code).toBe('E_STYLE_MISSING');
      message = px.message ?? '';
      hint = px.hint ?? '';
    }
    expect(message).toContain(join(dir, 'px.style.json'));
    expect(hint).toContain('px.style.json');
    expect(existsSync(join(dir, 'px.style.json'))).toBe(false);
  });

  it('resolves an explicit style path against baseDir, not cwd', () => {
    const other = makeDir();
    writeStyle(other, 'studio.style.json', { default_light: 'top-right' });
    const parsed = parseRecipe(recipe({ style: 'studio.style.json' }), { baseDir: other });
    expect(parsed.recipe.design?.light).toBe('top-right');
    expect(parsed.design?.stylePath).toBe(join(other, 'studio.style.json'));
  });

  it('is deterministic across base directories', () => {
    const first = makeDir();
    const second = makeDir();
    writeStyle(first, 'px.style.json', { default_light: 'top-left' });
    writeStyle(second, 'px.style.json', { default_light: 'bottom-left' });
    expect(parseRecipe(recipe(), { baseDir: first }).recipe.design?.light).toBe('top-left');
    expect(parseRecipe(recipe(), { baseDir: second }).recipe.design?.light).toBe('bottom-left');
    expect(parseRecipe(recipe(), { baseDir: first }).recipe.design?.light).toBe('top-left');
  });

  it('reports a required field that is absent after resolution', () => {
    const dir = makeDir();
    writeStyle(dir, 'px.style.json', { default_light: undefined });
    expect(codeOf(() => parseRecipe(recipe(), { baseDir: dir }))).toBe('E_INTENT_LIGHT');
  });

  it('rejects malformed style JSON with the path in the message', () => {
    const dir = makeDir();
    const path = join(dir, 'px.style.json');
    writeFileSync(path, '{ not json');
    let message = '';
    try {
      parseRecipe(recipe(), { baseDir: dir });
    } catch (error) {
      message = (error as { message?: string }).message ?? '';
    }
    expect(message).toContain(path);
  });

  it('rejects unknown style keys', () => {
    const dir = makeDir();
    writeStyle(dir, 'px.style.json', { surprise: true });
    expect(codeOf(() => parseRecipe(recipe(), { baseDir: dir }))).toBe('E_BAD_PARAM');
  });

  it('parses an explicit strict: true in the style file', () => {
    const dir = makeDir();
    writeStyle(dir, 'px.style.json', { strict: true });
    const parsed = parseRecipe(recipe(), { baseDir: dir });
    expect(parsed.design?.style.strict).toBe(true);
  });

  it('parses an explicit strict: false in the style file', () => {
    const dir = makeDir();
    writeStyle(dir, 'px.style.json', { strict: false });
    const parsed = parseRecipe(recipe(), { baseDir: dir });
    expect(parsed.design?.style.strict).toBe(false);
  });

  it('leaves strict unset when the style file omits the key', () => {
    const dir = makeDir();
    writeStyle(dir);
    const parsed = parseRecipe(recipe(), { baseDir: dir });
    expect(parsed.design?.style.strict).toBeUndefined();
  });

  it('rejects a non-boolean strict value through the style reader', () => {
    for (const bad of ['yes', 1]) {
      const dir = makeDir();
      writeStyle(dir, 'px.style.json', { strict: bad });
      expect(codeOf(() => parseRecipe(recipe(), { baseDir: dir }))).toBe('E_BAD_PARAM');
    }
  });
});

describe('embedded style_snapshot', () => {
  function snapshotStyle(overrides: Record<string, unknown> = {}) {
    return {
      allowed_ramps: ['brass', 'glass'],
      edge_vocabulary: ['none', 'outline', 'shadow', 'highlight'],
      default_light: 'top-left',
      min_contrast: 2,
      value_rules: { hero: 5 },
      ...overrides,
    };
  }

  function errorOf(run: () => unknown): { code?: string; message?: string } {
    try {
      run();
    } catch (error) {
      return error as { code?: string; message?: string };
    }
    return {};
  }

  it('resolves an @project snapshot with no adjacent style file', () => {
    const dir = makeDir();
    const snapshot = snapshotStyle();
    const parsed = parseRecipe(recipe({ style_snapshot: snapshot }), { baseDir: dir });
    expect(parsed.recipe.design?.light).toBe('top-left');
    expect(parsed.design?.style.defaultLight).toBe('top-left');
    expect(parsed.design?.stylePath).toBe(EMBEDDED_STYLE_PATH);
    expect(EMBEDDED_STYLE_PATH).toContain('style_snapshot');
    expect(parsed.recipe.design?.style).toBe('@project');
    expect(parsed.recipe.design?.style_snapshot).toEqual(snapshot);
  });

  it('prefers the embedded snapshot over an adjacent px.style.json', () => {
    const dir = makeDir();
    writeStyle(dir);
    const parsed = parseRecipe(
      recipe({ style_snapshot: snapshotStyle({ default_light: 'top-right' }) }),
      { baseDir: dir },
    );
    expect(parsed.recipe.design?.light).toBe('top-right');
    expect(parsed.design?.stylePath).toBe(EMBEDDED_STYLE_PATH);
  });

  it('lets an explicit style path win and ignores the snapshot', () => {
    const dir = makeDir();
    writeStyle(dir, 'studio.style.json', { default_light: 'bottom-left' });
    const snapshot = snapshotStyle({ default_light: 'top-left', surprise: true });
    const parsed = parseRecipe(recipe({ style: 'studio.style.json', style_snapshot: snapshot }), {
      baseDir: dir,
    });
    expect(parsed.recipe.design?.light).toBe('bottom-left');
    expect(parsed.design?.stylePath).toBe(join(dir, 'studio.style.json'));
    expect(parsed.recipe.design?.style_snapshot).toEqual(snapshot);
  });

  it('reads the adjacent file unchanged when no snapshot is present', () => {
    const dir = makeDir();
    writeStyle(dir);
    const parsed = parseRecipe(recipe(), { baseDir: dir });
    expect(parsed.recipe.design?.light).toBe('bottom-right');
    expect(parsed.design?.stylePath).toBe(join(dir, 'px.style.json'));
    expect(parsed.recipe.design?.style_snapshot).toBeUndefined();
    expect(serializeRecipe(parsed.recipe)).not.toContain('style_snapshot');
  });

  it('rejects a snapshot with an unknown key and never falls back to the file', () => {
    const dir = makeDir();
    writeStyle(dir);
    const error = errorOf(() =>
      parseRecipe(recipe({ style_snapshot: snapshotStyle({ surprise: true }) }), {
        baseDir: dir,
      }),
    );
    expect(error.code).toBe('E_BAD_PARAM');
    expect(error.message).toContain('style_snapshot');
  });

  it('names the recipe in a malformed snapshot error through parseRecipe', () => {
    const dir = makeDir();
    writeStyle(dir);
    const text = recipe({ style_snapshot: snapshotStyle({ surprise: true }) });
    const doc = JSON.parse(text) as Record<string, unknown>;
    (doc.meta as Record<string, unknown>).name = 'named-lantern';
    const error = errorOf(() => parseRecipe(JSON.stringify(doc), { baseDir: dir }));
    expect(error.code).toBe('E_BAD_PARAM');
    expect(error.message).toContain('named-lantern');
    expect(error.message).toContain('style_snapshot');
  });

  it('names the recipe label in a malformed snapshot error from resolveDesign', () => {
    const dir = makeDir();
    const error = errorOf(() =>
      resolveDesign(
        {
          subject: 'lantern',
          hierarchy: ['body'],
          values: { body: 3 },
          edges: { silhouette: 'outline', material: 'shadow', detail: 'highlight' },
          materials: ['brass'],
          style: '@project',
          style_snapshot: snapshotStyle({ strict: 'yes' }),
        },
        dir,
        'direct-lantern.px.json',
      ),
    );
    expect(error.code).toBe('E_BAD_PARAM');
    expect(error.message).toContain('direct-lantern.px.json');
    expect(error.message).toContain('style_snapshot');
  });

  it('rejects a non-object snapshot under an explicit style path', () => {
    const dir = makeDir();
    writeStyle(dir, 'studio.style.json', { default_light: 'bottom-left' });
    const error = errorOf(() =>
      parseRecipe(recipe({ style: 'studio.style.json', style_snapshot: 'embedded.json' }), {
        baseDir: dir,
      }),
    );
    expect(error.code).toBe('E_BAD_PARAM');
    expect(error.message).toContain('style_snapshot');
  });

  it('rejects snapshots with wrong-typed values', () => {
    for (const bad of [
      snapshotStyle({ strict: 'yes' }),
      snapshotStyle({ min_contrast: 'high' }),
      snapshotStyle({ allowed_ramps: 'brass' }),
    ]) {
      const dir = makeDir();
      writeStyle(dir);
      const error = errorOf(() => parseRecipe(recipe({ style_snapshot: bad }), { baseDir: dir }));
      expect(error.code).toBe('E_BAD_PARAM');
      expect(error.message).toContain('style_snapshot');
    }
  });

  it('rejects a non-object snapshot at the shape check', () => {
    const error = errorOf(() =>
      parseRecipe(recipe({ style_snapshot: 'embedded.json' }), { baseDir: makeDir() }),
    );
    expect(error.code).toBe('E_BAD_PARAM');
    expect(error.message).toContain('style_snapshot');
  });

  it('checks snapshot shape only in normalizeDesign, leaving style rules to resolution', () => {
    const design = {
      subject: 'lantern',
      light: 'top-left',
      hierarchy: ['body'],
      values: { body: 3 },
      edges: { silhouette: 'outline', material: 'shadow', detail: 'highlight' },
      materials: ['brass'],
      style: '@project',
    };
    expect(() =>
      normalizeDesign({ ...design, style_snapshot: snapshotStyle({ surprise: true }) }),
    ).not.toThrow();
    expect(normalizeDesign({ ...design, style_snapshot: snapshotStyle() }).style_snapshot).toEqual(
      snapshotStyle(),
    );
    expect(
      codeOf(() => normalizeDesign({ ...design, style_snapshot: ['not', 'an', 'object'] })),
    ).toBe('E_BAD_PARAM');
  });

  it('gates the strict default from an embedded strict style with no adjacent file', () => {
    const dir = makeDir();
    const parsed = parseRecipe(recipe({ style_snapshot: snapshotStyle({ strict: true }) }), {
      baseDir: dir,
    });
    expect(parsed.design?.style.strict).toBe(true);
    expect(resolveStyleStrictDefault(dir, parsed.design?.style)).toBe(true);
    expect(resolveStyleStrictDefault(dir)).toBe(false);
  });

  it('leaves the strict default off when the embedded snapshot omits strict', () => {
    const dir = makeDir();
    const parsed = parseRecipe(recipe({ style_snapshot: snapshotStyle() }), { baseDir: dir });
    expect(parsed.design?.style.strict).toBeUndefined();
    expect(resolveStyleStrictDefault(dir, parsed.design?.style)).toBe(false);
  });

  it('serializes the snapshot deterministically and round-trips without a style file', () => {
    const snapshot = snapshotStyle();
    const reversed = Object.fromEntries(Object.entries(snapshot).reverse());
    const first = parseRecipe(recipe({ style_snapshot: snapshot }), { baseDir: makeDir() });
    const second = parseRecipe(recipe({ style_snapshot: reversed }), { baseDir: makeDir() });
    const text = serializeRecipe(first.recipe);
    expect(text).toBe(serializeRecipe(second.recipe));
    expect(text).toContain('"style_snapshot"');
    expect(text.indexOf('"allowed_ramps"')).toBeLessThan(text.indexOf('"default_light"'));

    const roundTripped = parseRecipe(text, { baseDir: makeDir() });
    expect(roundTripped.recipe.design?.light).toBe('top-left');
    expect(roundTripped.design?.stylePath).toBe(EMBEDDED_STYLE_PATH);
    expect(roundTripped.recipe.design?.style_snapshot).toEqual(snapshot);
  });
});
