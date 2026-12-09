/**
 * Structural tests for the animated HTML preview builder (FR-3..FR-7).
 *
 * There is no browser harness in this repo, so the player is verified on the
 * emitted document: the machine-readable timing array, the embedded frame
 * bytes in order, the control elements and playback logic, the checkerboard
 * and pixelated CSS, and the absence of external references, timestamps and
 * paths. The golden rerun asserts byte-identical output for identical input.
 */

import { Buffer } from 'node:buffer';
import { describe, expect, it } from 'vitest';
import type { PxError } from '../../src/core/errors.js';
import { encodePng } from '../../src/render/png.js';
import {
  buildPreviewHtml,
  PREVIEW_DEFAULT_DURATION_MS,
  type PreviewFrame,
} from '../../src/render/preview.js';

function pngBytes(red: number, green: number, blue: number): Uint8Array {
  const rgba = new Uint8Array([red, green, blue, 255, red, green, blue, 255]);
  return encodePng(2, 1, rgba);
}

function codeOf(error: unknown): string | undefined {
  return (error as PxError).code;
}

function thrownCode(run: () => unknown): string | undefined {
  let caught: unknown;
  try {
    run();
  } catch (error) {
    caught = error;
  }
  return codeOf(caught);
}

/** The emitted JSON array literal named `name`, parsed back to plain values. */
function emittedArray<T>(html: string, name: string): T[] {
  const match = new RegExp(`const ${name} = (\\[[^\\]]*\\]);`).exec(html);
  if (match?.[1] === undefined) {
    throw new Error(`expected an emitted ${name} array in the preview HTML`);
  }
  return JSON.parse(match[1]) as T[];
}

const threeFrames: PreviewFrame[] = [
  { png: pngBytes(255, 0, 0) },
  { png: pngBytes(0, 255, 0), duration: 250 },
  { png: pngBytes(0, 0, 255), duration: 1 },
];

describe('preview HTML builder', () => {
  it('emits declared durations exactly and 100ms where none is declared, frame 0 included (AC-3)', () => {
    expect(PREVIEW_DEFAULT_DURATION_MS).toBe(100);
    const html = buildPreviewHtml(threeFrames);
    expect(emittedArray<number>(html, 'DURATIONS')).toEqual([100, 250, 1]);
  });

  it('holds every frame at the default when no duration is declared (AC-3)', () => {
    const html = buildPreviewHtml([{ png: pngBytes(1, 2, 3) }, { png: pngBytes(4, 5, 6) }]);
    expect(emittedArray<number>(html, 'DURATIONS')).toEqual([100, 100]);
  });

  it('honours an extreme declared duration as authored (AC-3)', () => {
    const html = buildPreviewHtml([{ png: pngBytes(9, 9, 9), duration: 60000 }]);
    expect(emittedArray<number>(html, 'DURATIONS')).toEqual([60000]);
  });

  it('embeds the frame PNGs in order as base64 data URIs (FR-3, FR-6)', () => {
    const html = buildPreviewHtml(threeFrames);
    const frames = emittedArray<string>(html, 'FRAMES');
    expect(frames).toHaveLength(3);
    frames.forEach((uri, index) => {
      expect(uri.startsWith('data:image/png;base64,')).toBe(true);
      const decoded = Buffer.from(uri.slice('data:image/png;base64,'.length), 'base64');
      expect(new Uint8Array(decoded)).toEqual(threeFrames[index]?.png);
    });
  });

  it('embeds only the bytes of a PNG view, not its backing buffer (FR-6)', () => {
    const png = pngBytes(7, 8, 9);
    const padded = new Uint8Array(png.length + 4);
    padded.set([0xaa, 0xbb, 0xcc, 0xdd], 0);
    padded.set(png, 4);
    const view = padded.subarray(4);
    const html = buildPreviewHtml([{ png: view }]);
    const frames = emittedArray<string>(html, 'FRAMES');
    const decoded = Buffer.from((frames[0] ?? '').slice('data:image/png;base64,'.length), 'base64');
    expect(new Uint8Array(decoded)).toEqual(png);
  });

  it('rejects an empty frame list instead of emitting an empty player (FR-3)', () => {
    expect(thrownCode(() => buildPreviewHtml([]))).toBe('E_BAD_PARAM');
  });

  it('rejects a declared duration that is not a positive integer (FR-3)', () => {
    for (const duration of [0, -5, 1.5, Number.NaN]) {
      expect(thrownCode(() => buildPreviewHtml([{ png: pngBytes(1, 1, 1), duration }]))).toBe(
        'E_BAD_PARAM',
      );
    }
  });

  it('rejects a frame with no PNG bytes (FR-6)', () => {
    expect(thrownCode(() => buildPreviewHtml([{ png: new Uint8Array(0) }]))).toBe('E_BAD_PARAM');
  });

  it('contains the play/pause, loop and step controls and their playback logic (AC-4)', () => {
    const html = buildPreviewHtml(threeFrames);
    // Control elements.
    expect(html).toContain('id="prevBtn"');
    expect(html).toContain('id="playBtn"');
    expect(html).toContain('id="nextBtn"');
    expect(html).toContain('id="loopToggle"');
    expect(html).toContain('type="checkbox"');
    expect(html).toContain('checked');
    expect(html).toContain('>Play<');
    expect(html).toContain('>Prev<');
    expect(html).toContain('>Next<');
    expect(html).toContain('Loop');
    // Playback logic: a timer driven by the per-frame durations, play/pause
    // toggling, stepping, and stopping on the last frame when loop is off.
    expect(html).toContain('setTimeout');
    expect(html).toContain('DURATIONS[index]');
    expect(html).toContain('playing = !playing');
    expect(html).toContain('index - 1');
    expect(html).toContain('index + 1');
    expect(html).toContain('loopToggle.checked');
    expect(html).toContain('playing = false');
    // Play pressed on the last frame with loop off restarts at frame 0
    // rather than holding the last frame and stopping (review F1).
    expect(html).toContain('index === FRAMES.length - 1 && !loopToggle.checked');
  });

  it('provides the checkerboard backdrop and pixelated integer scaling (AC-5)', () => {
    const html = buildPreviewHtml(threeFrames);
    expect(html).toContain('image-rendering: pixelated');
    expect(html).toContain('conic-gradient');
    expect(html).toContain('background-size');
    // Integer factor fitted to the window, minimum 1.
    expect(html).toContain('Math.floor');
    expect(html).toContain('Math.max(1');
    expect(html).toContain('naturalWidth');
    expect(html).toContain('naturalHeight');
    expect(html).toContain('resize');
  });

  it('is a single self-contained document with no external references (AC-6)', () => {
    const html = buildPreviewHtml(threeFrames);
    expect(html.startsWith('<!DOCTYPE html>')).toBe(true);
    expect(html).toContain('<style>');
    expect(html).toContain('<script>');
    expect(html).not.toMatch(/https?:\/\//);
    expect(html).not.toContain('<link');
    expect(html).not.toContain('//cdn');
    expect(html).not.toMatch(/src="(?!data:)/);
    expect(html).not.toContain('href=');
  });

  it('carries no timestamps, generated markers or absolute paths (AC-6, FR-7)', () => {
    const html = buildPreviewHtml(threeFrames);
    expect(html).not.toContain('Date.now');
    expect(html).not.toContain('new Date');
    expect(html).not.toMatch(/generated/i);
    expect(html).not.toMatch(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/);
    expect(html).not.toMatch(/[A-Za-z]:\\/);
  });

  it('builds a valid one-frame player for a single frame (FR-3)', () => {
    const html = buildPreviewHtml([{ png: pngBytes(3, 3, 3) }]);
    expect(emittedArray<string>(html, 'FRAMES')).toHaveLength(1);
    expect(emittedArray<number>(html, 'DURATIONS')).toEqual([100]);
    expect(html).toContain('id="playBtn"');
  });

  it('produces byte-identical HTML for identical inputs (AC-7 golden rerun)', () => {
    const first = buildPreviewHtml(threeFrames);
    const second = buildPreviewHtml(threeFrames);
    expect(second).toBe(first);
    expect(Buffer.from(second, 'utf8').equals(Buffer.from(first, 'utf8'))).toBe(true);

    // Freshly encoded but identical PNG bytes build the identical document.
    const rebuilt: PreviewFrame[] = [
      { png: pngBytes(255, 0, 0) },
      { png: pngBytes(0, 255, 0), duration: 250 },
      { png: pngBytes(0, 0, 255), duration: 1 },
    ];
    expect(buildPreviewHtml(rebuilt)).toBe(first);
  });
});
