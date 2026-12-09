import { copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { EXIT_LINT } from '../../src/cli/envelope.js';
import { runCli } from '../../src/cli/main.js';
import { profileFor } from '../../src/core/profile.js';
import { parseRecipe } from '../../src/core/recipe/parse.js';
import { recipeParts } from '../../src/core/recipe/types.js';

/**
 * Guards the personal art assets under `test/art/personal/`: an animated
 * sprite (`ember-slime`, 24×24, three frames) and a larger landscape scene
 * (`forest-shrine`, 160×96). Both are complete personal recipes with a
 * declared design block and a `@project` style, following the v2 pattern in
 * `test/art/assets-v2.test.ts` but with the tighter personal call budget.
 *
 * The CLI resolves `@project` from the recipe's own directory, so each render
 * below copies the root style into a temporary workspace next to the recipe.
 * That exercises the real strict gate against the committed root style.
 */

const ROOT = join(process.cwd(), 'test/art');
const PERSONAL = join(ROOT, 'personal');
const STYLE = join(process.cwd(), 'px.style.json');
const MAX_CALLS = 12;
const EDGE_VOCABULARY = ['none', 'outline', 'shadow', 'highlight'];

const ASSETS = ['ember-slime', 'forest-shrine'] as const;

const REQUIRED_ANCHORS: Record<string, string[]> = {
  'ember-slime': ['base_pivot', 'core_pivot', 'crest_top'],
  'forest-shrine': ['shrine_door', 'lantern_core', 'ridge_top'],
};

const HERO_PARTS: Record<string, string> = {
  'ember-slime': 'flame',
  'forest-shrine': 'stone',
};

const EXPECTED_SIZE: Record<string, { width: number; height: number }> = {
  'ember-slime': { width: 24, height: 24 },
  'forest-shrine': { width: 160, height: 96 },
};

const EXPECTED_PROFILE: Record<string, string> = {
  'ember-slime': 'small',
  'forest-shrine': 'large',
};

const EXPECTED_VERSIONS: Record<string, string[]> = {
  'ember-slime': ['1.4'],
  'forest-shrine': ['1.3', '1.4'],
};

const workspaces: string[] = [];

function workspace(asset: string): string {
  const dir = mkdtempSync(join(tmpdir(), `px-art-personal-${asset}-`));
  workspaces.push(dir);
  return dir;
}

interface Envelope {
  exit_code?: number;
  sha256?: string;
  findings?: Array<{ severity: string; code: string }>;
}

function call(cwd: string, argv: Array<string | number>): Envelope {
  let stdout = '';
  let stderr = '';
  const code = runCli(argv.map(String), {
    cwd,
    stdout: (text: string) => {
      stdout += text;
    },
    stderr: (text: string) => {
      stderr += text;
    },
  });
  if (code !== 0 && code !== EXIT_LINT) {
    throw new Error(`render failed (${code}): ${stderr || stdout}`);
  }
  const envelope = JSON.parse(stdout) as Envelope;
  envelope.exit_code = code;
  return envelope;
}

afterAll(() => {
  for (const dir of workspaces) {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('ships a root style with exactly the closed reader keys', () => {
  const style = JSON.parse(readFileSync(STYLE, 'utf8')) as Record<string, unknown>;
  expect(Object.keys(style).sort()).toEqual(
    ['allowed_ramps', 'default_light', 'edge_vocabulary', 'min_contrast', 'value_rules'].sort(),
  );
  expect(style.edge_vocabulary).toEqual(EDGE_VOCABULARY);
  expect(style.default_light).toBe('top-left');
});

describe.each(ASSETS)('personal art asset %s', (asset) => {
  const dir = join(PERSONAL, asset);
  const recipePath = join(dir, `${asset}.px.json`);

  it('ships a recipe, a transcript, a design note and a digest', () => {
    for (const name of [
      `${asset}.px.json`,
      `${asset}.calls.json`,
      `${asset}.design.md`,
      `${asset}.sha256`,
    ]) {
      expect(readFileSync(join(dir, name), 'utf8').length).toBeGreaterThan(0);
    }
    expect(readFileSync(join(dir, `${asset}.sha256`), 'utf8').trim()).toMatch(/^[0-9a-f]{64}$/);
  });

  it('declares a real design block that resolves against the root style', () => {
    const parsed = parseRecipe(readFileSync(recipePath, 'utf8'), { baseDir: process.cwd() });
    expect(parsed.warnings).toEqual([]);
    const recipe = parsed.recipe;
    expect(EXPECTED_VERSIONS[asset]).toContain(String(recipe.version));
    expect(recipe.meta.width).toBe(EXPECTED_SIZE[asset]?.width);
    expect(recipe.meta.height).toBe(EXPECTED_SIZE[asset]?.height);
    expect(profileFor(recipe.meta.width, recipe.meta.height)).toBe(EXPECTED_PROFILE[asset]);
    if (asset === 'ember-slime') {
      // Frame 0 lives in the top-level layers; squash and stretch follow.
      expect(recipe.frames).toHaveLength(2);
    }
    const design = recipe.design;
    expect(design).toBeDefined();
    if (design === undefined) return;
    expect(design.style).toBe('@project');
    expect(design.subject.length).toBeGreaterThan(0);
    expect(design.light).toBe('top-left');
    expect(design.hierarchy.length).toBeGreaterThanOrEqual(2);
    const hero = HERO_PARTS[asset];
    expect(design.hierarchy[0], `${asset} hero part`).toBe(hero);
    expect(design.hierarchy, `${asset} hierarchy is not alphabetical`).not.toEqual(
      [...design.hierarchy].sort(),
    );
    expect(readFileSync(join(dir, `${asset}.design.md`), 'utf8')).toContain(
      `**Hero part:** \`${hero}\``,
    );

    const style = JSON.parse(readFileSync(STYLE, 'utf8')) as {
      allowed_ramps: string[];
      edge_vocabulary: string[];
    };
    const parts = recipeParts(recipe);
    expect(new Set(Object.keys(parts)).size).toBeGreaterThanOrEqual(2);
    expect(new Set(Object.values(parts).map((part) => part.material)).size).toBeGreaterThanOrEqual(
      2,
    );
    for (const part of design.hierarchy) {
      expect(parts[part]).toBeDefined();
      const value = design.values[part];
      expect(Number.isInteger(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(1);
      expect(value).toBeLessThanOrEqual(5);
    }
    for (const material of design.materials) {
      expect(style.allowed_ramps).toContain(material);
    }
    for (const treatment of Object.values(design.edges)) {
      expect(EDGE_VOCABULARY).toContain(treatment);
      expect(style.edge_vocabulary).toContain(treatment);
    }

    for (const anchor of REQUIRED_ANCHORS[asset] ?? []) {
      expect(recipe.anchors[anchor]).toBeDefined();
      const [x, y] = recipe.anchors[anchor] ?? [0, 0];
      expect(x).toBeGreaterThanOrEqual(0);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(recipe.meta.width);
      expect(y).toBeLessThan(recipe.meta.height);
    }
    for (const [name, [x, y]] of Object.entries(recipe.anchors)) {
      expect(x, `${asset} anchor ${name} x`).toBeLessThan(recipe.meta.width);
      expect(y, `${asset} anchor ${name} y`).toBeLessThan(recipe.meta.height);
    }
  });

  it('records a transcript inside the call budget with one strict render', () => {
    const transcript = JSON.parse(readFileSync(join(dir, `${asset}.calls.json`), 'utf8')) as {
      asset: string;
      v: number;
      calls: Array<{ verb: string; argv: Array<string | number> }>;
    };
    expect(transcript.asset).toBe(asset);
    expect(transcript.v).toBe(1);
    expect(transcript.calls.length).toBeLessThanOrEqual(MAX_CALLS);
    const renders = transcript.calls.filter((entry) => entry.verb === 'render');
    expect(renders).toHaveLength(1);
    expect(renders[0]?.argv).toContain('--strict');
    if (asset === 'ember-slime') {
      const frames = transcript.calls.filter((entry) => entry.verb === 'frame');
      expect(frames.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('renders to the committed digest twice with no blocking finding', () => {
    const committed = readFileSync(join(dir, `${asset}.sha256`), 'utf8').trim();
    const cwd = workspace(asset);
    copyFileSync(recipePath, join(cwd, `${asset}.px.json`));
    copyFileSync(STYLE, join(cwd, 'px.style.json'));
    const argv = ['render', '--file', `${asset}.px.json`, '--out', 'first.png', '--strict'];
    const first = call(cwd, argv);
    expect(first.exit_code).not.toBe(EXIT_LINT);
    expect(first.sha256).toBe(committed);
    const second = call(cwd, [...argv.slice(0, -2), 'second.png', '--strict']);
    expect(second.exit_code).not.toBe(EXIT_LINT);
    expect(second.sha256).toBe(committed);
    const blocking = (first.findings ?? []).filter(
      (finding) => finding.severity === 'error' || finding.severity === 'warning',
    );
    expect(blocking).toEqual([]);

    // The source recipe is never rewritten by a verification run.
    expect(readFileSync(join(dir, `${asset}.sha256`), 'utf8').trim()).toBe(committed);
  });
});
