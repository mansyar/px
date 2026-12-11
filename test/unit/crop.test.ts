import { describe, expect, it } from 'vitest';
import { PxError } from '../../src/core/errors.js';
import { cropSurfaceRgba } from '../../src/core/inspect/crop.js';
import { diffSurfaces, type PixelSurface } from '../../src/core/inspect/pixels.js';

function rgbaOf(pixels: ReadonlyArray<readonly [number, number, number, number]>): Uint8Array {
  const rgba = new Uint8Array(pixels.length * 4);
  pixels.forEach((pixel, index) => {
    rgba.set(pixel, index * 4);
  });
  return rgba;
}

/** 4x3 surface; pixel (x,y) is [x*40, y*40, 7, 255] unless overridden. */
function surface(width = 4, height = 3): PixelSurface {
  const pixels: Array<readonly [number, number, number, number]> = [];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      pixels.push([x * 40, y * 40, 7, 255]);
    }
  }
  return { width, height, indices: null, rgba: rgbaOf(pixels) };
}

function withPixel(
  base: PixelSurface,
  x: number,
  y: number,
  rgba: readonly [number, number, number, number],
): PixelSurface {
  const next = new Uint8Array(base.rgba);
  next.set(rgba, (y * base.width + x) * 4);
  return { ...base, rgba: next };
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

describe('cropSurfaceRgba', () => {
  it('returns the exact sub-rectangle rgba in row-major order', () => {
    const cropped = cropSurfaceRgba(surface(), { x: 1, y: 1, w: 2, h: 2 });
    expect(cropped.width).toBe(2);
    expect(cropped.height).toBe(2);
    expect(Array.from(cropped.rgba)).toEqual([
      40, 40, 7, 255, 80, 40, 7, 255, 40, 80, 7, 255, 80, 80, 7, 255,
    ]);
  });

  it('crops a full-canvas rect without altering bytes', () => {
    const source = surface();
    const cropped = cropSurfaceRgba(source, { x: 0, y: 0, w: 4, h: 3 });
    expect(cropped.rgba).toEqual(source.rgba);
  });

  it('AC-2: rejects an out-of-bounds rect with E_BAD_PARAM and never clamps', () => {
    const source = surface();
    expect(codeOf(() => cropSurfaceRgba(source, { x: 3, y: 0, w: 2, h: 1 }))).toBe('E_BAD_PARAM');
    expect(codeOf(() => cropSurfaceRgba(source, { x: 0, y: 2, w: 1, h: 2 }))).toBe('E_BAD_PARAM');
    expect(codeOf(() => cropSurfaceRgba(source, { x: -1, y: 0, w: 1, h: 1 }))).toBe('E_BAD_PARAM');
    expect(codeOf(() => cropSurfaceRgba(source, { x: 0, y: 0, w: 0, h: 1 }))).toBe('E_BAD_PARAM');
  });

  it('preserves alpha bytes exactly, including transparent and semi-transparent pixels', () => {
    const source: PixelSurface = {
      width: 2,
      height: 1,
      indices: null,
      rgba: rgbaOf([
        [9, 8, 7, 0],
        [1, 2, 3, 128],
      ]),
    };
    const cropped = cropSurfaceRgba(source, { x: 0, y: 0, w: 2, h: 1 });
    expect(Array.from(cropped.rgba)).toEqual([9, 8, 7, 0, 1, 2, 3, 128]);
  });
});

describe('diffSurfaces', () => {
  it('AC-3: reports equal surfaces with null bounds', () => {
    expect(diffSurfaces(surface(), surface())).toEqual({
      equal: true,
      total: 12,
      mismatched: 0,
      bounds: null,
    });
  });

  it('AC-3: counts mismatches and returns tight bounds', () => {
    const a = surface();
    const b = withPixel(withPixel(a, 1, 0, [0, 0, 0, 255]), 3, 2, [1, 1, 1, 255]);
    expect(diffSurfaces(a, b)).toEqual({
      equal: false,
      total: 12,
      mismatched: 2,
      bounds: { x: 1, y: 0, width: 3, height: 3 },
    });
  });

  it('counts an alpha-only difference as a mismatch', () => {
    const a = surface();
    const b = withPixel(a, 2, 1, [80, 40, 7, 254]);
    const result = diffSurfaces(a, b);
    expect(result.mismatched).toBe(1);
    expect(result.bounds).toEqual({ x: 2, y: 1, width: 1, height: 1 });
  });

  it('AC-3: throws E_DIFF_SIZE when dimensions differ', () => {
    expect(codeOf(() => diffSurfaces(surface(4, 3), surface(3, 3)))).toBe('E_DIFF_SIZE');
    expect(codeOf(() => diffSurfaces(surface(4, 3), surface(4, 2)))).toBe('E_DIFF_SIZE');
  });
});
