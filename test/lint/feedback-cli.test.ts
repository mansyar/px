import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { runCli } from '../../src/cli/main.js';

interface Envelope {
  v: number;
  ok: boolean;
  command?: string;
  error?: { code: string; message: string; hint: string };
  findings?: Array<{
    code: string;
    severity: string;
    message: string;
    truncated?: boolean;
    frame?: number;
  }>;
  [key: string]: unknown;
}

interface RunResult {
  code: number;
  envelope: Envelope;
  raw: string;
}

let workspace = '';

function run(args: string[]): RunResult {
  let raw = '';
  const code = runCli(args, {
    cwd: workspace,
    stdout: (text) => {
      raw += text;
    },
    stderr: () => undefined,
  });
  return { code, envelope: JSON.parse(raw) as Envelope, raw };
}

function write(name: string, ops: unknown[], colors: string[] = ['#000000', '#ffffff']): void {
  writeFileSync(
    join(workspace, name),
    JSON.stringify({
      version: 1,
      meta: { name: name.replace('.px.json', ''), width: 8, height: 8, alpha_mode: 'binary' },
      palette: { main: { colors } },
      anchors: { pivot: [3, 3] },
      layers: [{ id: 'base', ops }],
    }),
    'utf8',
  );
}

/**
 * A v1.4 recipe with a clean frame 0 and an out-of-bounds warning confined to
 * frame 1. `withFrames: false` writes the same frame-0 layers as a single-frame
 * control, so the two renders can be compared byte for byte.
 */
function writeFramed(name: string, withFrames: boolean, frame1Ops?: unknown[]): void {
  writeFileSync(
    join(workspace, name),
    JSON.stringify({
      version: '1.4',
      meta: { name: name.replace('.px.json', ''), width: 8, height: 8, alpha_mode: 'binary' },
      palette: { main: { colors: ['#000000', '#ffffff'] } },
      anchors: { pivot: [3, 3] },
      layers: [{ id: 'base', ops: [['rect', 1, 1, 4, 4, 'main.0']] }],
      ...(withFrames
        ? {
            frames: [
              {
                id: 'clip',
                layers: [{ id: 'base', ops: frame1Ops ?? [['rect', -2, -2, 4, 4, 'main.0']] }],
              },
            ],
          }
        : {}),
    }),
    'utf8',
  );
}

/** Warning-only fixture: a near-grey block fires LOW_CONTRAST (warning) and nothing else. */
function writeContrast(name: string): void {
  write(name, [['rect', 1, 1, 4, 4, 'main.0']], ['#8a8a8a']);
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

beforeEach(() => {
  workspace = mkdtempSync(join(tmpdir(), 'px-feedback-'));
});

afterEach(() => {
  rmSync(workspace, { recursive: true, force: true });
});

describe('validate', () => {
  it('reports bounds, pixel count, findings, and warnings without writing anything', () => {
    write('clean.px.json', [
      ['rect', 1, 1, 4, 4, 'main.0'],
      ['rect', 1, 2, 4, 1, 'main.1'],
    ]);
    const before = readdirSync(workspace);

    const result = run(['validate', '--file', 'clean.px.json']);

    expect(result.code).toBe(0);
    expect(result.envelope).toMatchObject({
      v: 1,
      ok: true,
      command: 'validate',
      file: 'clean.px.json',
      canvas: { width: 8, height: 8 },
      bounds: { x: 1, y: 1, w: 4, h: 4 },
      pixel_count: 16,
      findings: [],
      warnings: [],
    });
    expect(readdirSync(workspace)).toEqual(before);
  });

  it('returns the clipping warning and its finding', () => {
    write('clip.px.json', [['rect', -2, -2, 4, 4, 'main.0']]);
    const result = run(['validate', '--file', 'clip.px.json']);

    // The OUT_OF_BOUNDS finding is severity error, so the unconditional lint
    // gate blocks even without --strict; findings/warnings stay in the payload.
    expect(result.code).toBe(3);
    expect(result.envelope.ok).toBe(false);
    expect(result.envelope.error?.code).toBe('E_LINT_GATE');
    const warnings = result.envelope.warnings as Array<{ code: string }>;
    expect(warnings.map((warning) => warning.code)).toEqual(['W_OUT_OF_BOUNDS']);
    expect(result.envelope.findings).toHaveLength(1);
    expect(result.envelope.findings?.[0]).toMatchObject({
      code: 'OUT_OF_BOUNDS',
      severity: 'error',
    });
  });

  it('reports a null bounds box for an empty recipe', () => {
    write('empty.px.json', []);
    const result = run(['validate', '--file', 'empty.px.json']);

    expect(result.code).toBe(0);
    expect(result.envelope.bounds).toBeNull();
    expect(result.envelope.pixel_count).toBe(0);
  });
});

describe('render findings and the debug sheet', () => {
  it('always reports findings in the render payload', () => {
    write('clean.px.json', [
      ['rect', 0, 0, 8, 8, 'main.0'],
      ['rect', 0, 2, 8, 1, 'main.1'],
      ['rect', 0, 5, 8, 1, 'main.1'],
    ]);
    const result = run(['render', '--file', 'clean.px.json', '--out', 'hero.png']);
    expect(result.code).toBe(0);
    expect(result.envelope.findings).toEqual([]);
  });

  it('writes the debug sheet only when asked and repeats it byte for byte', () => {
    write('clean.px.json', [['rect', 1, 1, 4, 4, 'main.0']]);

    const plain = run(['render', '--file', 'clean.px.json', '--out', 'plain.png']);
    expect(plain.code).toBe(0);
    expect(plain.envelope.debug).toBeUndefined();
    expect(readdirSync(workspace).filter((entry) => entry.endsWith('.debug.png'))).toEqual([]);

    const first = run(['render', '--file', 'clean.px.json', '--out', 'out/hero.png', '--debug']);
    expect(first.code).toBe(0);
    const debug = first.envelope.debug as Record<string, unknown>;
    expect(debug.out).toBe('out/hero.debug.png');
    expect(debug.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(Object.keys(debug)).toEqual(['out', 'width', 'height', 'bytes', 'sha256']);

    const second = run(['render', '--file', 'clean.px.json', '--out', 'out/again.png', '--debug']);
    expect((second.envelope.debug as Record<string, unknown>).sha256).toBe(debug.sha256);
  });

  it('writes a sheet that is a valid PNG next to the render', () => {
    write('clean.px.json', [['rect', 1, 1, 4, 4, 'main.0']]);
    run(['render', '--file', 'clean.px.json', '--out', 'hero.png', '--debug']);
    const sheet = readFileSync(join(workspace, 'hero.debug.png'));
    expect(Array.from(sheet.subarray(0, 8))).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
  });
});

describe('no-op post-pass warnings', () => {
  const NOOP_OPS = [
    { op: 'auto_outline', color: 'main.0' },
    { op: 'auto_shade', light_dir: 'top-left' },
  ];

  it('returns W_PASS_NOOP from every verb that compiles the recipe', () => {
    write('noop.px.json', NOOP_OPS);
    const verbs: string[][] = [
      ['validate', '--file', 'noop.px.json'],
      ['inspect', '--file', 'noop.px.json'],
      ['render', '--file', 'noop.px.json', '--out', 'noop.png'],
    ];

    for (const args of verbs) {
      const result = run(args);
      expect(result.code).toBe(0);
      const warnings = result.envelope.warnings as Array<{ code: string }>;
      expect(warnings.filter((warning) => warning.code === 'W_PASS_NOOP')).toHaveLength(2);
    }
  });

  it('keeps no-op feedback in warnings, not in the four lint codes', () => {
    write('noop-findings.px.json', NOOP_OPS);
    const result = run(['validate', '--file', 'noop-findings.px.json']);
    const findings = (result.envelope.findings ?? []) as Array<{ code: string }>;
    expect(findings.map((finding) => finding.code)).toEqual([]);
  });
});

describe('strict mode', () => {
  it('promotes a warning to exit 3 with the findings intact', () => {
    // Warning-only fixture: an error-severity fixture would block lenient too.
    writeContrast('contrast.px.json');

    const lenient = run(['validate', '--file', 'contrast.px.json']);
    expect(lenient.code).toBe(0);
    expect(lenient.envelope.ok).toBe(true);
    expect(lenient.envelope.findings?.some((finding) => finding.code === 'LOW_CONTRAST')).toBe(
      true,
    );

    const strict = run(['validate', '--file', 'contrast.px.json', '--strict']);
    expect(strict.code).toBe(3);
    expect(strict.envelope.ok).toBe(false);
    expect(strict.envelope.error?.code).toBe('E_LINT_GATE');
    expect(strict.envelope.error?.hint).toContain('--strict');
    expect(strict.envelope.error?.hint).toContain('always block');
    expect(strict.envelope.error?.hint).toContain('px.style.json');
    expect(strict.envelope.error?.message).not.toContain('block under --strict');
    expect(strict.envelope.findings?.some((finding) => finding.code === 'LOW_CONTRAST')).toBe(true);
  });

  it('counts only blocking findings in the gate message under non-strict', () => {
    // One error-tier source (out-of-bounds rect) plus one warning (near-grey
    // block). Non-strict, only the errors block, so the message count must
    // equal the error findings, not every non-info finding.
    write(
      'mixed.px.json',
      [
        ['rect', -2, -2, 4, 4, 'main.0'],
        ['rect', 1, 1, 4, 4, 'main.1'],
      ],
      ['#000000', '#8a8a8a'],
    );
    const result = run(['validate', '--file', 'mixed.px.json']);
    expect(result.code).toBe(3);
    const findings = result.envelope.findings ?? [];
    const errorCount = findings.filter((finding) => finding.severity === 'error').length;
    const warningCount = findings.filter((finding) => finding.severity === 'warning').length;
    expect(errorCount).toBeGreaterThan(0);
    expect(warningCount).toBeGreaterThan(0);
    expect(result.envelope.error?.message).toContain(
      `${errorCount} lint finding${errorCount === 1 ? '' : 's'}`,
    );
  });

  it('fails a render the same way without losing the sha', () => {
    write('clip.px.json', [['rect', -2, -2, 4, 4, 'main.0']]);
    const result = run(['render', '--file', 'clip.px.json', '--out', 'hero.png', '--strict']);

    expect(result.code).toBe(3);
    expect(result.envelope.ok).toBe(false);
    expect(result.envelope.sha256).toMatch(/^[0-9a-f]{64}$/);
  });

  it('never fails on info findings', () => {
    write('jaggy.px.json', [
      [
        'set_pixels',
        [
          [0, 0],
          [1, 0],
          [2, 0],
          [3, 0],
          [4, 0],
          [5, 0],
          [0, 1],
          [1, 1],
          [2, 1],
          [3, 1],
          [4, 1],
          [5, 1],
          [1, 2],
          [2, 2],
          [3, 2],
          [4, 2],
          [5, 2],
          [2, 3],
          [3, 3],
          [4, 3],
          [5, 3],
          [2, 4],
          [3, 4],
          [4, 4],
          [5, 4],
          [2, 5],
          [3, 5],
          [4, 5],
          [5, 5],
        ],
        'main.0',
      ],
    ]);
    const result = run(['validate', '--file', 'jaggy.px.json', '--strict']);

    expect(result.code).toBe(0);
    expect(result.envelope.ok).toBe(true);
    expect(result.envelope.findings?.some((finding) => finding.code === 'JAGGY_LINE')).toBe(true);
    expect(result.envelope.findings?.every((finding) => finding.severity === 'info')).toBe(true);
  });

  it('leaves a clean sprite at exit 0', () => {
    write('clean.px.json', [['rect', 1, 1, 4, 4, 'main.0']]);
    const result = run(['validate', '--file', 'clean.px.json', '--strict']);
    expect(result.code).toBe(0);
    expect(result.envelope.ok).toBe(true);
  });
});

describe('framed strict gating', () => {
  it('reports a frame-1 finding, gates --strict and writes no sheet artifacts', () => {
    writeFramed('anim.px.json', true);
    const result = run([
      'render',
      '--file',
      'anim.px.json',
      '--out',
      'anim.png',
      '--export',
      '--strict',
    ]);

    expect(result.code).toBe(3);
    expect(result.envelope.ok).toBe(false);
    expect(result.envelope.error?.code).toBe('E_LINT_GATE');
    // The frame-1 warning reaches payload.findings, which main.ts gates on.
    expect(result.envelope.findings?.some((finding) => finding.frame === 1)).toBe(true);
    // Frame 0 still renders to a real PNG even though the gate blocks the sheet.
    expect(result.envelope.sha256).toMatch(/^[0-9a-f]{64}$/);
    const files = readdirSync(workspace);
    expect(files.some((file) => file.endsWith('.sheet.png'))).toBe(false);
    expect(files.some((file) => file.endsWith('.sheet.meta.json'))).toBe(false);
  });

  it('writes the sheet when not strict and keeps frame-0 bytes identical to a single-frame render', () => {
    writeFramed('plain.px.json', false);
    // Clean frame 1: the default out-of-bounds frame now blocks non-strict
    // renders because OUT_OF_BOUNDS is error severity (covered below).
    writeFramed('anim.px.json', true, [['rect', 2, 2, 4, 4, 'main.0']]);

    const plain = run(['render', '--file', 'plain.px.json', '--out', 'plain.png']);
    const framed = run(['render', '--file', 'anim.px.json', '--out', 'anim.png', '--export']);

    expect(plain.code).toBe(0);
    expect(framed.code).toBe(0);
    expect(framed.envelope.sha256).toBe(plain.envelope.sha256);
    expect(framed.envelope.sheet).toBeDefined();
    const files = readdirSync(workspace);
    expect(files.some((file) => file.endsWith('.sheet.png'))).toBe(true);
    expect(files.some((file) => file.endsWith('.sheet.meta.json'))).toBe(true);
  });

  it('blocks a non-strict render on an error finding confined to frame 1', () => {
    writeFramed('anim.px.json', true);
    const result = run(['render', '--file', 'anim.px.json', '--out', 'anim.png', '--export']);

    // OUT_OF_BOUNDS is error severity: frame 0 is clean, yet the gate blocks
    // the non-strict render and the sheet is not written.
    expect(result.code).toBe(3);
    expect(result.envelope.ok).toBe(false);
    expect(result.envelope.error?.code).toBe('E_LINT_GATE');
    expect(result.envelope.findings?.some((finding) => finding.frame === 1)).toBe(true);
    expect(result.envelope.sha256).toMatch(/^[0-9a-f]{64}$/);
    const files = readdirSync(workspace);
    expect(files.some((file) => file.endsWith('.sheet.png'))).toBe(false);
    expect(files.some((file) => file.endsWith('.sheet.meta.json'))).toBe(false);
  });
});

describe('profile strict default', () => {
  it('lets a warning through with no style file and no flag', () => {
    writeContrast('contrast.px.json');
    const result = run(['validate', '--file', 'contrast.px.json']);

    expect(result.code).toBe(0);
    expect(result.envelope.ok).toBe(true);
    expect(result.envelope.findings?.some((finding) => finding.code === 'LOW_CONTRAST')).toBe(true);
  });

  it('blocks a warning under --strict and under a style strict: true default alike', () => {
    writeContrast('contrast.px.json');

    const flagged = run(['validate', '--file', 'contrast.px.json', '--strict']);
    expect(flagged.code).toBe(3);
    expect(flagged.envelope.error?.code).toBe('E_LINT_GATE');

    writeStyleFile(true);
    const defaulted = run(['validate', '--file', 'contrast.px.json']);
    expect(defaulted.code).toBe(3);
    expect(defaulted.envelope.ok).toBe(false);
    expect(defaulted.envelope.error?.code).toBe('E_LINT_GATE');
    expect(defaulted.envelope.findings?.some((finding) => finding.code === 'LOW_CONTRAST')).toBe(
      true,
    );
  });

  it('passes a warning when the style default is strict: false', () => {
    writeContrast('contrast.px.json');
    writeStyleFile(false);
    const result = run(['validate', '--file', 'contrast.px.json']);

    expect(result.code).toBe(0);
    expect(result.envelope.ok).toBe(true);
  });
});

describe('error findings always block', () => {
  it('blocks without a flag or a style file', () => {
    write('clip.px.json', [['rect', -2, -2, 4, 4, 'main.0']]);
    const result = run(['validate', '--file', 'clip.px.json']);

    expect(result.code).toBe(3);
    expect(result.envelope.ok).toBe(false);
    expect(result.envelope.error?.code).toBe('E_LINT_GATE');
  });

  it('still blocks when the style default is strict: false', () => {
    write('clip.px.json', [['rect', -2, -2, 4, 4, 'main.0']]);
    writeStyleFile(false);
    const result = run(['validate', '--file', 'clip.px.json']);

    expect(result.code).toBe(3);
    expect(result.envelope.error?.code).toBe('E_LINT_GATE');
  });
});

describe('help surface', () => {
  it('lists validate, --debug, and --strict with the lint gate exit code', () => {
    const result = run(['--help']);
    expect(result.code).toBe(0);
    expect(result.envelope.commands).toContain('validate');
    expect(result.envelope.flags).toContain('--strict');
    expect(result.envelope.flags).toContain('--debug');
    expect(result.envelope.exit_codes).toMatchObject({
      '3': 'lint gate (errors always; warnings at effective strict)',
    });
  });
});
