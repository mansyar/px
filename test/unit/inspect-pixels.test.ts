import { describe, expect, it } from 'vitest';
import { PxError } from '../../src/core/errors.js';
import {
  diffSurfacesRegion,
  histogramRegion,
  inspectRegion,
  type PixelSurface,
  validateRect,
} from '../../src/core/inspect/pixels.js';

function rgbaOf(pixels: ReadonlyArray<readonly [number, number, number, number]>): Uint8Array {
  const rgba = new Uint8Array(pixels.length * 4);
  pixels.forEach((pixel, index) => {
    rgba.set(pixel, index * 4);
  });
  return rgba;
}

/**
 * A 4x3 recipe-like surface. Slot 0 is #ff0000, slot 1 is #00ff00; transparent
 * pixels carry rgba [0,0,0,0] exactly as rasterizeSlots emits them.
 */
function recipeSurface(): PixelSurface {
  const indices = Int32Array.from([0, 0, -1, 1, 1, -1, 0, -1, -1, -1, -1, -1]);
  const red: readonly [number, number, number, number] = [255, 0, 0, 255];
  const green: readonly [number, number, number, number] = [0, 255, 0, 255];
  const clear: readonly [number, number, number, number] = [0, 0, 0, 0];
  return {
    width: 4,
    height: 3,
    indices,
    rgba: rgbaOf([red, red, clear, green, green, clear, red, clear, clear, clear, clear, clear]),
  };
}

/** A PNG-like surface: no slot table, and one semi-transparent pixel. */
function pngSurface(): PixelSurface {
  return {
    width: 2,
    height: 2,
    indices: null,
    rgba: rgbaOf([
      [16, 32, 48, 255],
      [16, 32, 48, 0],
      [200, 100, 50, 128],
      [0, 0, 0, 0],
    ]),
  };
}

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

describe('inspectRegion', () => {
  it('AC-1: returns the exact pixels of a known rect in row-major canvas coordinates', () => {
    const result = inspectRegion(recipeSurface(), { x: 1, y: 0, w: 2, h: 2 });
    expect(result.pixels).toEqual([
      { x: 1, y: 0, index: 0, hex: '#ff0000', rgba: [255, 0, 0, 255] },
      { x: 2, y: 0, index: -1, hex: null, rgba: [0, 0, 0, 0] },
      { x: 1, y: 1, index: -1, hex: null, rgba: [0, 0, 0, 0] },
      { x: 2, y: 1, index: 0, hex: '#ff0000', rgba: [255, 0, 0, 255] },
    ]);
    expect(result.counts).toEqual({ pixels: 4, transparent: 2, painted: 2 });
  });

  it('reports a null index for PNG surfaces and hex null exactly when alpha is 0', () => {
    const result = inspectRegion(pngSurface(), { x: 0, y: 0, w: 2, h: 2 });
    expect(result.pixels).toEqual([
      { x: 0, y: 0, index: null, hex: '#102030', rgba: [16, 32, 48, 255] },
      { x: 1, y: 0, index: null, hex: null, rgba: [16, 32, 48, 0] },
      { x: 0, y: 1, index: null, hex: '#c86432', rgba: [200, 100, 50, 128] },
      { x: 1, y: 1, index: null, hex: null, rgba: [0, 0, 0, 0] },
    ]);
    expect(result.counts).toEqual({ pixels: 4, transparent: 2, painted: 2 });
  });
});

describe('out-of-bounds policy: ERROR (no clamping)', () => {
  it('rejects every rect that is not fully inside the canvas with E_BAD_PARAM', () => {
    const surface = recipeSurface();
    const bad = [
      { x: -1, y: 0, w: 1, h: 1 },
      { x: 0, y: -1, w: 1, h: 1 },
      { x: 0, y: 0, w: 0, h: 1 },
      { x: 0, y: 0, w: 1, h: 0 },
      { x: 3, y: 0, w: 2, h: 1 },
      { x: 0, y: 2, w: 1, h: 2 },
      { x: 4, y: 0, w: 1, h: 1 },
    ];
    for (const rect of bad) {
      expect(
        codeOf(() => validateRect(surface, rect)),
        JSON.stringify(rect),
      ).toBe('E_BAD_PARAM');
      expect(codeOf(() => inspectRegion(surface, rect))).toBe('E_BAD_PARAM');
      expect(codeOf(() => histogramRegion(surface, rect))).toBe('E_BAD_PARAM');
    }
  });

  it('accepts a rect that exactly touches the canvas edges', () => {
    expect(() => validateRect(recipeSurface(), { x: 0, y: 0, w: 4, h: 3 })).not.toThrow();
    expect(() => validateRect(recipeSurface(), { x: 3, y: 2, w: 1, h: 1 })).not.toThrow();
  });
});

describe('histogramRegion', () => {
  it('AC-4: counts match an independent in-test count of the same rect', () => {
    const surface = recipeSurface();
    const rect = { x: 0, y: 0, w: 4, h: 3 };
    const result = histogramRegion(surface, rect);

    // Independent count: walk the surface by hand, keyed by the RGBA tuple.
    const expected = new Map<string, number>();
    for (let y = rect.y; y < rect.y + rect.h; y += 1) {
      for (let x = rect.x; x < rect.x + rect.w; x += 1) {
        const at = (y * surface.width + x) * 4;
        const key = [
          surface.rgba[at],
          surface.rgba[at + 1],
          surface.rgba[at + 2],
          surface.rgba[at + 3],
        ].join(',');
        expected.set(key, (expected.get(key) ?? 0) + 1);
      }
    }
    expect(expected.get('255,0,0,255')).toBe(3);
    expect(expected.get('0,255,0,255')).toBe(2);
    expect(expected.get('0,0,0,0')).toBe(7);

    expect(result.total).toBe(12);
    expect(result.transparent).toBe(7);
    expect(result.painted).toBe(5);
    expect(result.colors).toEqual([
      { index: -1, hex: null, alpha: 0, count: 7 },
      { index: 0, hex: '#ff0000', alpha: 255, count: 3 },
      { index: 1, hex: '#00ff00', alpha: 255, count: 2 },
    ]);
  });

  it('orders ties by hex ascending with the transparent (null hex) entry last', () => {
    // One pixel each of green, red, and transparent: all counts tie at 1.
    const result = histogramRegion(recipeSurface(), { x: 2, y: 0, w: 2, h: 1 });
    expect(result.colors).toEqual([
      { index: 1, hex: '#00ff00', alpha: 255, count: 1 },
      { index: -1, hex: null, alpha: 0, count: 1 },
    ]);
    // The second sub-rect holds red plus two transparent pixels.
    const tied = histogramRegion(recipeSurface(), { x: 0, y: 0, w: 3, h: 1 });
    expect(tied.colors).toEqual([
      { index: 0, hex: '#ff0000', alpha: 255, count: 2 },
      { index: -1, hex: null, alpha: 0, count: 1 },
    ]);
  });

  it('omits the transparent entry when the rect has no transparent pixels', () => {
    const result = histogramRegion(recipeSurface(), { x: 0, y: 0, w: 2, h: 1 });
    expect(result.transparent).toBe(0);
    expect(result.colors).toEqual([{ index: 0, hex: '#ff0000', alpha: 255, count: 2 }]);
  });

  it('keys PNG pixels by full RGBA with a null index, including partial alpha, and coalesces transparent pixels', () => {
    // pngSurface holds two alpha-0 pixels with different stored RGB
    // ([16,32,48,0] and [0,0,0,0]); they merge into one transparent entry.
    const result = histogramRegion(pngSurface(), { x: 0, y: 0, w: 2, h: 2 });
    expect(result).toEqual({
      total: 4,
      transparent: 2,
      painted: 2,
      colors: [
        { index: null, hex: null, alpha: 0, count: 2 },
        { index: null, hex: '#102030', alpha: 255, count: 1 },
        { index: null, hex: '#c86432', alpha: 128, count: 1 },
      ],
    });
  });

  it('orders same-RGB buckets by alpha ascending regardless of scan order', () => {
    const make = (
      pixels: ReadonlyArray<readonly [number, number, number, number]>,
    ): PixelSurface => ({ width: 2, height: 1, indices: null, rgba: rgbaOf(pixels) });
    const expected = [
      { index: null, hex: '#c86432', alpha: 128, count: 1 },
      { index: null, hex: '#c86432', alpha: 255, count: 1 },
    ];
    const rect = { x: 0, y: 0, w: 2, h: 1 };
    expect(
      histogramRegion(
        make([
          [200, 100, 50, 255],
          [200, 100, 50, 128],
        ]),
        rect,
      ).colors,
    ).toEqual(expected);
    expect(
      histogramRegion(
        make([
          [200, 100, 50, 128],
          [200, 100, 50, 255],
        ]),
        rect,
      ).colors,
    ).toEqual(expected);
  });
});

describe('diffSurfacesRegion', () => {
  function changedSurface(
    x: number,
    y: number,
    rgba: readonly [number, number, number, number],
  ): PixelSurface {
    const base = recipeSurface();
    const copy = Uint8Array.from(base.rgba);
    copy.set(rgba, (y * base.width + x) * 4);
    return { ...base, rgba: copy };
  }

  it('scopes the comparison: differences outside the rect are invisible, total is the rect area', () => {
    const rect = { x: 0, y: 0, w: 2, h: 1 };
    // (3, 0) is green in the base surface and outside the rect.
    const other = changedSurface(3, 0, [255, 0, 0, 255]);
    expect(diffSurfacesRegion(recipeSurface(), other, rect)).toEqual({
      equal: true,
      total: 2,
      mismatched: 0,
      bounds: null,
    });
  });

  it('reports mismatches inside the rect with bounds in canvas coordinates', () => {
    const rect = { x: 0, y: 0, w: 4, h: 3 };
    const other = changedSurface(1, 0, [0, 255, 0, 255]);
    expect(diffSurfacesRegion(recipeSurface(), other, rect)).toEqual({
      equal: false,
      total: 12,
      mismatched: 1,
      bounds: { x: 1, y: 0, width: 1, height: 1 },
    });
  });

  it('still refuses surfaces of different dimensions before scoping (E_DIFF_SIZE)', () => {
    expect(
      codeOf(() => diffSurfacesRegion(recipeSurface(), pngSurface(), { x: 0, y: 0, w: 1, h: 1 })),
    ).toBe('E_DIFF_SIZE');
  });

  it('refuses a rect outside the canvas instead of clamping (E_BAD_PARAM)', () => {
    expect(
      codeOf(() =>
        diffSurfacesRegion(recipeSurface(), recipeSurface(), { x: 3, y: 0, w: 2, h: 1 }),
      ),
    ).toBe('E_BAD_PARAM');
  });
});
