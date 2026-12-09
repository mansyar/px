import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

/**
 * Fixture tests for the read-only calls report (`scripts/calls-report.mjs`).
 *
 * Each fixture is a temp transcript tree mirroring the real layout:
 * v1 transcripts under the root (directly or in an asset directory), v2
 * under `v2/<asset>/`, and personal under `personal/<asset>/`. The script is
 * invoked through `--root`, so the committed corpus is never read here.
 */

const SCRIPT = join(process.cwd(), 'scripts/calls-report.mjs');

const workspaces: string[] = [];

function workspace(): string {
  const dir = mkdtempSync(join(tmpdir(), 'px-calls-report-'));
  workspaces.push(dir);
  return dir;
}

afterAll(() => {
  for (const dir of workspaces) {
    rmSync(dir, { recursive: true, force: true });
  }
});

function transcript(root: string, relative: string, asset: string, verbs: string[]): string {
  const path = join(root, relative);
  mkdirSync(join(path, '..'), { recursive: true });
  writeFileSync(
    path,
    `${JSON.stringify(
      {
        asset,
        v: 1,
        calls: verbs.map((verb) => ({ verb, argv: [] })),
      },
      null,
      2,
    )}\n`,
  );
  return path;
}

/** A valid tree covering all three buckets across all three sets. */
function validTree(): string {
  const root = workspace();
  // v1 in an asset directory: 2 authoring, 1 inspection, 1 output.
  transcript(root, 'alpha/alpha.calls.json', 'alpha', ['draw', 'edit', 'inspect', 'render']);
  // v1 directly under the root: 1 inspection, 1 output.
  transcript(root, 'delta.calls.json', 'delta', ['brief', 'render']);
  // v2: 2 authoring, 1 inspection, 1 output.
  transcript(root, 'v2/beta/beta.calls.json', 'beta', ['init', 'anchor', 'diff', 'render']);
  // personal: 2 authoring, 3 inspection, 1 output.
  transcript(root, 'personal/gamma/gamma.calls.json', 'gamma', [
    'frame',
    'fix',
    'validate',
    'critique',
    'inspect',
    'render',
  ]);
  return root;
}

function run(args: string[]) {
  return spawnSync(process.execPath, [SCRIPT, ...args], {
    cwd: process.cwd(),
    encoding: 'utf8',
  });
}

function row(stdout: string, name: string): string[] {
  const line = stdout
    .split('\n')
    .find((entry) => entry.startsWith(`${name} `) || entry.startsWith(name));
  if (line === undefined) {
    throw new Error(`no row named "${name}" in:\n${stdout}`);
  }
  return line.trim().split(/\s+/);
}

describe('calls report', () => {
  it('buckets every verb and reconciles per-asset and total counts', () => {
    const result = run(['--root', validTree()]);
    expect(result.status).toBe(0);
    expect(result.stderr).toBe('');

    // Per-asset rows: asset, set, authoring, inspection, output, total.
    expect(row(result.stdout, 'alpha')).toEqual(['alpha', 'v1', '2', '1', '1', '4']);
    expect(row(result.stdout, 'delta')).toEqual(['delta', 'v1', '0', '1', '1', '2']);
    expect(row(result.stdout, 'beta')).toEqual(['beta', 'v2', '2', '1', '1', '4']);
    expect(row(result.stdout, 'gamma')).toEqual(['gamma', 'personal', '2', '3', '1', '6']);

    // Stable order: sets in v1, v2, personal order, assets sorted within.
    const dataLines = result.stdout
      .split('\n')
      .filter((line) => /^(alpha|beta|delta|gamma) /.test(line));
    expect(dataLines.map((line) => line.split(' ')[0])).toEqual([
      'alpha',
      'delta',
      'beta',
      'gamma',
    ]);

    // Totals reconcile with the fixture: 6 + 6 + 4 = 16 calls.
    expect(row(result.stdout, 'total')).toEqual(['total', '6', '6', '4', '16']);
  });

  it('filters to one asset and totals only that asset', () => {
    const result = run(['--root', validTree(), '--asset', 'beta']);
    expect(result.status).toBe(0);
    expect(row(result.stdout, 'beta')).toEqual(['beta', 'v2', '2', '1', '1', '4']);
    expect(result.stdout).not.toContain('alpha');
    expect(result.stdout).not.toContain('gamma');
    expect(result.stdout).not.toContain('delta');
    expect(row(result.stdout, 'total')).toEqual(['total', '2', '1', '1', '4']);
  });

  it('exits non-zero naming an unknown verb and its transcript', () => {
    const root = workspace();
    const path = transcript(root, 'bad.calls.json', 'bad', ['draw', 'synthesize', 'render']);
    const result = run(['--root', root]);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('synthesize');
    expect(result.stderr).toContain(path);
    expect(result.stdout).toBe('');
  });

  it('exits 1 naming the path when a transcript has no calls', () => {
    const root = workspace();
    const path = transcript(root, 'empty.calls.json', 'empty', []);
    const result = run(['--root', root]);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(path);
    expect(result.stdout).toBe('');
  });

  it('errors when --asset matches no transcript', () => {
    const result = run(['--root', validTree(), '--asset', 'nope']);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('no asset named nope');
  });

  it('prints usage and exits 0 for --help', () => {
    const result = run(['--help']);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('usage:');
  });
});
