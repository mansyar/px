#!/usr/bin/env node
/**
 * Reconcile the authoring/inspection/output split recorded in the art
 * transcripts.
 *
 * Every `<name>.calls.json` transcript under `test/art` records the agent
 * calls made to author an asset. Calibration records judge-call counts, but
 * nothing measured how many of those calls were spent authoring, inspecting,
 * or rendering. This script reads the transcripts back and buckets every
 * verb so the split reconciles exactly with the recorded call totals. It
 * reads the records only: no network call, no credential, no write.
 *
 * Buckets:
 *   authoring   init, draw, edit, fix, frame, anchor
 *   inspection  inspect, validate, brief, critique, diff
 *   output      render
 *
 * Any other verb is a hard error, never silently bucketed.
 *
 * Usage:
 *   node scripts/calls-report.mjs                  # every transcript
 *   node scripts/calls-report.mjs --asset sword    # one asset, every set
 *   node scripts/calls-report.mjs --root test/art  # scan a different root
 *
 * Exit codes: 0 printed, 1 usage or unreadable/invalid transcript.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * @typedef {Object} CallsOptions
 * @property {string | null} asset
 * @property {string | null} root
 */
/**
 * @typedef {'v1' | 'v2' | 'personal'} TranscriptSet
 */
/**
 * @typedef {Object} TranscriptRef
 * @property {TranscriptSet} set
 * @property {string} path
 */
/**
 * @typedef {Object} BucketCounts
 * @property {number} authoring
 * @property {number} inspection
 * @property {number} output
 */
/**
 * @typedef {Object} TranscriptSummary
 * @property {string} asset
 * @property {BucketCounts} counts
 * @property {number} total
 */
/**
 * @typedef {Object} TranscriptRow
 * @property {TranscriptSet} set
 * @property {string} asset
 * @property {BucketCounts} counts
 * @property {number} total
 */
/**
 * @typedef {Object} TranscriptCall
 * @property {string} verb
 */
/**
 * @typedef {Object} TranscriptRecord
 * @property {unknown} [asset]
 * @property {TranscriptCall[]} [calls]
 */

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');
const DEFAULT_ROOT = join(ROOT, 'test/art');

const AUTHORING = new Set(['init', 'draw', 'edit', 'fix', 'frame', 'anchor']);
const INSPECTION = new Set(['inspect', 'validate', 'brief', 'critique', 'diff']);
const OUTPUT = new Set(['render']);

/** @type {Record<TranscriptSet, number>} */
const SET_ORDER = { v1: 0, v2: 1, personal: 2 };

/**
 * @returns {string}
 */
function usageText() {
  return 'usage: node scripts/calls-report.mjs [--asset <name>] [--root <dir>]\n';
}

/**
 * @param {string} message
 * @returns {never}
 */
function usage(message) {
  process.stderr.write(`${message}\n\n`);
  process.stderr.write(usageText());
  process.exit(1);
}

/**
 * @returns {never}
 */
function help() {
  process.stdout.write(usageText());
  process.exit(0);
}

/**
 * @param {string} message
 * @returns {never}
 */
function fail(message) {
  process.stderr.write(`calls-report: ${message}\n`);
  process.exit(1);
}

/**
 * @param {string[]} argv
 * @returns {CallsOptions}
 */
function parseArgs(argv) {
  /** @type {CallsOptions} */
  const options = { asset: null, root: null };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    const value = argv[index + 1];
    if (arg === '--asset') {
      if (value === undefined) {
        usage('--asset needs a name');
      }
      options.asset = value;
      index += 1;
    } else if (arg === '--root') {
      if (value === undefined) {
        usage('--root needs a directory');
      }
      options.root = value;
      index += 1;
    } else if (arg === '--help' || arg === '-h') {
      help();
    } else {
      usage(`unknown argument ${arg}`);
    }
  }
  return options;
}

/**
 * @param {string} name
 * @returns {boolean}
 */
function isCallsFile(name) {
  return name.endsWith('.calls.json');
}

/**
 * @param {string} dir
 * @returns {import('node:fs').Dirent[]}
 */
function readDir(dir) {
  try {
    return readdirSync(dir, { withFileTypes: true });
  } catch (error) {
    // @ts-expect-error checkJs types catch variables as unknown; the read failure is reported verbatim.
    fail(`cannot read ${dir}: ${error.message}`);
  }
}

/**
 * Call transcripts directly inside `dir`, as absolute paths.
 * @param {string} dir
 * @returns {string[]}
 */
function callsFilesIn(dir) {
  return readDir(dir)
    .filter((entry) => entry.isFile() && isCallsFile(entry.name))
    .map((entry) => join(dir, entry.name));
}

/**
 * Call transcripts in asset directories directly inside `dir`.
 * @param {string} dir
 * @returns {string[]}
 */
function callsFilesInSubdirs(dir) {
  /** @type {string[]} */
  const files = [];
  for (const entry of readDir(dir)) {
    if (entry.isDirectory()) {
      files.push(...callsFilesIn(join(dir, entry.name)));
    }
  }
  return files;
}

/**
 * Every transcript under the art root, tagged with its set: v1 transcripts
 * sit directly under the root or one directory below it, v2 under
 * `<root>/v2/`, and personal under `<root>/personal/`.
 * @param {string} root
 * @returns {TranscriptRef[]}
 */
function collectTranscripts(root) {
  /** @type {TranscriptRef[]} */
  const transcripts = [];
  for (const path of callsFilesIn(root)) {
    transcripts.push({ set: 'v1', path });
  }
  for (const entry of readDir(root)) {
    if (!entry.isDirectory()) {
      continue;
    }
    const dir = join(root, entry.name);
    if (entry.name === 'v2' || entry.name === 'personal') {
      for (const path of callsFilesInSubdirs(dir)) {
        transcripts.push({ set: entry.name, path });
      }
    } else {
      for (const path of callsFilesIn(dir)) {
        transcripts.push({ set: 'v1', path });
      }
    }
  }
  return transcripts;
}

/**
 * @param {string} verb
 * @param {string} path
 * @returns {'authoring' | 'inspection' | 'output'}
 */
function bucketFor(verb, path) {
  if (AUTHORING.has(verb)) {
    return 'authoring';
  }
  if (INSPECTION.has(verb)) {
    return 'inspection';
  }
  if (OUTPUT.has(verb)) {
    return 'output';
  }
  fail(`unknown verb ${verb} in ${path}`);
}

/**
 * @param {string} path
 * @returns {TranscriptSummary}
 */
function readTranscript(path) {
  /** @type {TranscriptRecord} */
  let record;
  try {
    record = JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    // @ts-expect-error checkJs types catch variables as unknown; the read failure is reported verbatim.
    fail(`cannot read ${path}: ${error.message}`);
  }
  if (!Array.isArray(record.calls) || record.calls.length === 0) {
    fail(`${path} has no calls`);
  }
  const asset =
    typeof record.asset === 'string' && record.asset.length > 0
      ? record.asset
      : basename(path, '.calls.json');
  /** @type {BucketCounts} */
  const counts = { authoring: 0, inspection: 0, output: 0 };
  for (const call of record.calls) {
    counts[bucketFor(call?.verb, path)] += 1;
  }
  return { asset, counts, total: record.calls.length };
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  const root = options.root === null ? DEFAULT_ROOT : resolve(options.root);

  const rows = collectTranscripts(root).map(({ set, path }) => ({
    set,
    ...readTranscript(path),
  }));
  rows.sort((a, b) => {
    const bySet = SET_ORDER[a.set] - SET_ORDER[b.set];
    if (bySet !== 0) {
      return bySet;
    }
    if (a.asset < b.asset) return -1;
    if (a.asset > b.asset) return 1;
    return 0;
  });

  const shown = options.asset === null ? rows : rows.filter((row) => row.asset === options.asset);
  if (shown.length === 0) {
    usage(`no asset named ${options.asset}`);
  }

  const totals = { authoring: 0, inspection: 0, output: 0, total: 0 };
  for (const row of shown) {
    totals.authoring += row.counts.authoring;
    totals.inspection += row.counts.inspection;
    totals.output += row.counts.output;
    totals.total += row.total;
  }

  /** @type {(count: number, one: string, many: string) => string} */
  const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;
  /** @type {string[]} */
  const lines = [];
  lines.push(
    `calls report — ${plural(shown.length, 'transcript', 'transcripts')}, ` +
      plural(totals.total, 'call', 'calls') +
      ` in ${shown.length === rows.length ? root : `${root} (asset ${options.asset})`}`,
  );
  lines.push(
    `${'asset'.padEnd(16)} ${'set'.padEnd(10)} ${'authoring'.padStart(9)} ` +
      `${'inspection'.padStart(10)} ${'output'.padStart(6)} ${'total'.padStart(5)}`,
  );
  for (const row of shown) {
    lines.push(
      `${row.asset.padEnd(16)} ${row.set.padEnd(10)} ` +
        `${String(row.counts.authoring).padStart(9)} ` +
        `${String(row.counts.inspection).padStart(10)} ` +
        `${String(row.counts.output).padStart(6)} ${String(row.total).padStart(5)}`,
    );
  }
  lines.push(
    `${'total'.padEnd(16)} ${''.padEnd(10)} ${String(totals.authoring).padStart(9)} ` +
      `${String(totals.inspection).padStart(10)} ${String(totals.output).padStart(6)} ` +
      `${String(totals.total).padStart(5)}`,
  );

  process.stdout.write(`${lines.join('\n')}\n`);
}

main();
