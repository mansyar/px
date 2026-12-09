import {
  copyFileSync,
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { runCli } from '../../src/cli/main.js';
import { parseRecipe } from '../../src/core/recipe/parse.js';

interface Envelope {
  v: number;
  ok: boolean;
  command?: string;
  sha256?: string;
  error?: { code: string; message: string; hint: string };
  [key: string]: unknown;
}

interface RunResult {
  code: number;
  envelope: Envelope;
  raw: string;
}

const dirs: string[] = [];

function makeDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  dirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

function runIn(cwd: string, args: string[]): RunResult {
  let raw = '';
  const code = runCli(args, {
    cwd,
    stdout: (text) => {
      raw += text;
    },
    stderr: () => undefined,
  });
  return { code, envelope: JSON.parse(raw) as Envelope, raw };
}

const STYLE = {
  allowed_ramps: ['steel'],
  edge_vocabulary: ['none', 'outline', 'shadow', 'highlight'],
  default_light: 'top-left',
  min_contrast: 2,
  value_rules: { body: 5 },
};

function writeStyle(
  dir: string,
  overrides: Record<string, unknown> = {},
  file = 'px.style.json',
): void {
  writeFileSync(join(dir, file), JSON.stringify({ ...STYLE, ...overrides }));
}

function designInput(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    subject: 'lantern',
    hierarchy: ['body'],
    values: { body: 3 },
    edges: { silhouette: 'outline', material: 'shadow', detail: 'highlight' },
    materials: ['steel'],
    style: '@project',
    ...overrides,
  };
}

const PARTS = JSON.stringify({ body: { material: 'steel' } });
const OPS = JSON.stringify([
  { op: 'rect', x: 2, y: 2, w: 8, h: 8, color: 'steel.base', part: 'body' },
]);

function initHero(dir: string, overrides: Record<string, unknown> = {}): RunResult {
  return runIn(dir, [
    'init',
    '--file',
    'hero.px.json',
    '--width',
    '16',
    '--height',
    '16',
    '--parts',
    PARTS,
    '--design',
    JSON.stringify(designInput(overrides)),
  ]);
}

function authorHero(dir: string): void {
  const init = initHero(dir);
  expect(init.code, init.raw).toBe(0);
  const draw = runIn(dir, ['draw', '--file', 'hero.px.json', '--ops', OPS]);
  expect(draw.code, draw.raw).toBe(0);
}

function renderHero(dir: string): RunResult {
  return runIn(dir, ['render', '--file', 'hero.px.json', '--out', 'hero.png', '--export']);
}

interface RecipeDoc {
  design?: {
    style?: string;
    light?: string;
    style_snapshot?: Record<string, unknown>;
  };
}

function readRecipe(dir: string): { text: string; doc: RecipeDoc } {
  const text = readFileSync(join(dir, 'hero.px.json'), 'utf8');
  return { text, doc: JSON.parse(text) as RecipeDoc };
}

describe('recipe portability', () => {
  it('embeds the resolved @project style as design.style_snapshot at init', () => {
    const dir = makeDir('px-portable-init-');
    writeStyle(dir);

    const init = initHero(dir);
    expect(init.code, init.raw).toBe(0);

    const { text, doc } = readRecipe(dir);
    expect(text).toContain('style_snapshot');
    expect(doc.design?.style_snapshot).toEqual(STYLE);
    // The style default still fills the declared light at init.
    expect(doc.design?.light).toBe('top-left');

    // Drawing through the recipe must not strip or rewrite the embed.
    const draw = runIn(dir, ['draw', '--file', 'hero.px.json', '--ops', OPS]);
    expect(draw.code, draw.raw).toBe(0);
    expect(readRecipe(dir).doc.design?.style_snapshot).toEqual(STYLE);
  });

  it('preserves an already-embedded snapshot at init instead of overwriting it', () => {
    const dir = makeDir('px-portable-authored-');
    writeStyle(dir);
    const authoredSnapshot = {
      ...STYLE,
      allowed_ramps: ['steel', 'glass'],
      default_light: 'bottom-right',
      min_contrast: 4,
      value_rules: { body: 3 },
    };

    const init = initHero(dir, { style_snapshot: authoredSnapshot });
    expect(init.code, init.raw).toBe(0);

    const { doc } = readRecipe(dir);
    expect(doc.design?.style_snapshot).toEqual(authoredSnapshot);
    expect(doc.design?.style_snapshot).not.toEqual(STYLE);
    expect(doc.design?.light).toBe('bottom-right');

    const draw = runIn(dir, ['draw', '--file', 'hero.px.json', '--ops', OPS]);
    expect(draw.code, draw.raw).toBe(0);
    expect(readRecipe(dir).doc.design?.style_snapshot).toEqual(authoredSnapshot);

    const rendered = renderHero(dir);
    expect(rendered.code, rendered.raw).toBe(0);
    const png = readFileSync(join(dir, 'hero.png'));

    const moved = makeDir('px-portable-authored-moved-');
    copyFileSync(join(dir, 'hero.px.json'), join(moved, 'hero.px.json'));
    expect(readdirSync(moved)).toEqual(['hero.px.json']);

    const parsed = parseRecipe(readFileSync(join(moved, 'hero.px.json'), 'utf8'), {
      baseDir: moved,
    });
    expect(parsed.design?.style.defaultLight).toBe('bottom-right');
    expect(parsed.design?.style.minContrast).toBe(4);

    const rerendered = renderHero(moved);
    expect(rerendered.code, rerendered.raw).toBe(0);
    expect(rerendered.envelope.sha256).toBe(rendered.envelope.sha256);
    expect(readFileSync(join(moved, 'hero.png')).equals(png)).toBe(true);
  });

  it('leaves an explicit-path style unembedded at init', () => {
    const dir = makeDir('px-portable-explicit-');
    writeStyle(dir, { default_light: 'bottom-right' }, 'studio.style.json');

    const init = initHero(dir, { style: 'studio.style.json' });
    expect(init.code, init.raw).toBe(0);

    const { text, doc } = readRecipe(dir);
    expect(doc.design?.style).toBe('studio.style.json');
    expect(doc.design?.style_snapshot).toBeUndefined();
    expect(text).not.toContain('style_snapshot');
    expect(doc.design?.light).toBe('bottom-right');
  });

  it('keeps the init error when the @project style file is absent', () => {
    const dir = makeDir('px-portable-missing-');

    const init = initHero(dir);
    expect(init.code).toBe(1);
    expect(init.envelope.error?.code).toBe('E_STYLE_MISSING');
    expect(existsSync(join(dir, 'hero.px.json'))).toBe(false);
  });

  it('renders byte-identical PNG and metadata JSON after moving the lone recipe', () => {
    const origin = makeDir('px-portable-origin-');
    writeStyle(origin);
    authorHero(origin);
    const rendered = renderHero(origin);
    expect(rendered.code, rendered.raw).toBe(0);
    const png = readFileSync(join(origin, 'hero.png'));
    const meta = readFileSync(join(origin, 'hero.meta.json'));

    const moved = makeDir('px-portable-moved-');
    copyFileSync(join(origin, 'hero.px.json'), join(moved, 'hero.px.json'));
    expect(readdirSync(moved)).toEqual(['hero.px.json']);

    const rerendered = renderHero(moved);
    expect(rerendered.code, rerendered.raw).toBe(0);
    expect(rerendered.envelope.sha256).toBe(rendered.envelope.sha256);
    expect(readFileSync(join(moved, 'hero.png')).equals(png)).toBe(true);
    expect(readFileSync(join(moved, 'hero.meta.json')).equals(meta)).toBe(true);
  });

  it('ignores a conflicting adjacent px.style.json after the move', () => {
    const origin = makeDir('px-portable-origin-');
    writeStyle(origin);
    authorHero(origin);
    const rendered = renderHero(origin);
    expect(rendered.code, rendered.raw).toBe(0);
    const png = readFileSync(join(origin, 'hero.png'));
    const meta = readFileSync(join(origin, 'hero.meta.json'));

    const conflicting = {
      allowed_ramps: ['unobtainium'],
      edge_vocabulary: ['none'],
      default_light: 'bottom-right',
      min_contrast: 7,
      value_rules: {},
    };

    const moved = makeDir('px-portable-conflict-');
    writeFileSync(join(moved, 'px.style.json'), JSON.stringify(conflicting));
    copyFileSync(join(origin, 'hero.px.json'), join(moved, 'hero.px.json'));

    const rerendered = renderHero(moved);
    expect(rerendered.code, rerendered.raw).toBe(0);
    expect(readFileSync(join(moved, 'hero.png')).equals(png)).toBe(true);
    expect(readFileSync(join(moved, 'hero.meta.json')).equals(meta)).toBe(true);

    // The conflict is real: the same recipe without its snapshot is rejected
    // by the adjacent file, so the identical output above came from the embed.
    const stripped = makeDir('px-portable-stripped-');
    writeFileSync(join(stripped, 'px.style.json'), JSON.stringify(conflicting));
    const { doc } = readRecipe(origin);
    if (doc.design !== undefined) {
      delete doc.design.style_snapshot;
    }
    writeFileSync(join(stripped, 'hero.px.json'), `${JSON.stringify(doc, null, 2)}\n`);
    const rejected = renderHero(stripped);
    expect(rejected.code).toBe(1);
    expect(rejected.envelope.error?.code).toBe('E_INTENT_EDGE');
  });

  it('honours an explicit style path over the embedded snapshot', () => {
    const origin = makeDir('px-portable-origin-');
    writeStyle(origin);
    authorHero(origin);

    const moved = makeDir('px-portable-explicit-move-');
    writeStyle(moved, { default_light: 'bottom-right' }, 'studio.style.json');
    copyFileSync(join(origin, 'hero.px.json'), join(moved, 'hero.px.json'));

    const { doc } = readRecipe(moved);
    if (doc.design === undefined) {
      throw new Error('expected design');
    }
    doc.design.style = 'studio.style.json';
    delete doc.design.light;
    const text = `${JSON.stringify(doc, null, 2)}\n`;
    writeFileSync(join(moved, 'hero.px.json'), text);

    const rendered = renderHero(moved);
    expect(rendered.code, rendered.raw).toBe(0);

    // The embedded snapshot says top-left; the explicit file says
    // bottom-right, and the explicit path wins (FR-2).
    const parsed = parseRecipe(text, { baseDir: moved });
    expect(parsed.design?.design.light).toBe('bottom-right');
    expect(parsed.design?.stylePath).toContain('studio.style.json');
  });
});
