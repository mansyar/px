/**
 * Pure pixel read-back for the inspect-pixels and histogram verbs.
 *
 * A PixelSurface is the exact canvas a recipe frame or a PNG decodes to:
 * row-major RGBA bytes plus, for recipe sources, the palette slot index of
 * every pixel (-1 transparent). PNG sources carry no slot table, so their
 * index is null. This module never touches the filesystem or a CLI/MCP layer;
 * callers build the surface and pass rectangles in canvas-pixel coordinates
 * with the origin at the top-left.
 *
 * Out-of-bounds policy: ERROR, never clamping. Any rectangle that is not
 * fully inside the canvas is rejected with E_BAD_PARAM before a single pixel
 * is read, mirroring parseRegionFlag in the CLI. A caller that asks for
 * pixels outside the canvas has made a mistake worth surfacing, not silently
 * rewriting into a smaller rectangle whose coordinates would lie.
 *
 * JSON shapes (documented here because the CLI and MCP payloads mirror them):
 *
 * inspectRegion returns:
 *   {
 *     pixels: [{ x, y, index, hex, rgba: [r, g, b, a] }],   // row-major
 *     counts: { pixels, transparent, painted },
 *   }
 *   index is the palette slot, -1 for transparent recipe pixels, or null for
 *   PNG pixels. hex is lowercase '#rrggbb' from the RGB bytes and is null
 *   exactly when alpha is 0.
 *
 * histogramRegion returns:
 *   {
 *     total, transparent, painted,
 *     colors: [{ index, hex, alpha, count }],   // keyed by full RGBA
 *   }
 *   Ordered by count descending, then hex ascending with the transparent
 *   (null hex) entry last, then index ascending (null last), then RGB
 *   ascending, so the output is fully deterministic. The transparent entry
 *   appears only when its count is greater than 0.
 */

import { PxError } from '../errors.js';

/** An axis-aligned rectangle in canvas-pixel coordinates, origin top-left. */
export interface PixelRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * The exact canvas pixels of one recipe frame or one PNG.
 * `rgba` has width*height*4 bytes in row-major order; `indices` has
 * width*height slot indices for recipe sources and is null for PNG sources.
 */
export interface PixelSurface {
  width: number;
  height: number;
  indices: Int32Array | null;
  rgba: Uint8Array;
}

/** One inspected pixel. `hex` is null exactly when alpha is 0. */
export interface InspectedPixel {
  x: number;
  y: number;
  index: number | null;
  hex: string | null;
  rgba: [number, number, number, number];
}

/** Pixel tallies for one inspected rectangle. */
export interface InspectCounts {
  pixels: number;
  transparent: number;
  painted: number;
}

/** The inspectRegion result: exact pixels plus their tallies. */
export interface InspectRegionResult {
  pixels: InspectedPixel[];
  counts: InspectCounts;
}

/**
 * Tight rectangle around every differing pixel of a diffed pair: `x`/`y` are
 * the top-left canvas coordinates and `width`/`height` are the spans.
 */
export interface SurfaceDiffBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * The diffSurfaces result, surfaced by `px render-diff` / `px_render_diff`
 * as `{ equal, total, mismatched, bounds }`: `bounds` is null exactly when
 * `equal` is true.
 */
export interface SurfaceDiff {
  equal: boolean;
  total: number;
  mismatched: number;
  bounds: SurfaceDiffBounds | null;
}

/**
 * Exact RGBA comparison of two same-sized surfaces, alpha included. Throws
 * E_DIFF_SIZE when the dimensions differ — the same code `px diff` uses.
 * Bounds are the tight rectangle around every differing pixel, or null when
 * the surfaces are identical.
 */
export function diffSurfaces(a: PixelSurface, b: PixelSurface): SurfaceDiff {
  if (a.width !== b.width || a.height !== b.height) {
    throw new PxError(
      'E_DIFF_SIZE',
      `Surfaces are ${a.width}x${a.height} and ${b.width}x${b.height}`,
    );
  }
  const total = a.width * a.height;
  let mismatched = 0;
  let minX = a.width;
  let minY = a.height;
  let maxX = -1;
  let maxY = -1;
  for (let index = 0; index < total; index += 1) {
    const at = index * 4;
    if (
      a.rgba[at] !== b.rgba[at] ||
      a.rgba[at + 1] !== b.rgba[at + 1] ||
      a.rgba[at + 2] !== b.rgba[at + 2] ||
      a.rgba[at + 3] !== b.rgba[at + 3]
    ) {
      mismatched += 1;
      const x = index % a.width;
      const y = (index - x) / a.width;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  return {
    equal: mismatched === 0,
    total,
    mismatched,
    bounds:
      mismatched === 0
        ? null
        : { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 },
  };
}

/**
 * Exact RGBA comparison of two same-sized surfaces restricted to `rect`
 * (canvas coordinates): `total` is the rect area and `mismatched`/`bounds`
 * count only pixels inside the rect, in the same SurfaceDiff shape — pixels
 * outside the rect never count. Throws E_DIFF_SIZE when the dimensions
 * differ (checked before scoping), and validates the rect against the
 * canvas with the same never-clamp rules as every other region verb.
 */
export function diffSurfacesRegion(a: PixelSurface, b: PixelSurface, rect: PixelRect): SurfaceDiff {
  if (a.width !== b.width || a.height !== b.height) {
    throw new PxError(
      'E_DIFF_SIZE',
      `Surfaces are ${a.width}x${a.height} and ${b.width}x${b.height}`,
    );
  }
  validateRect(a, rect);
  const total = rect.w * rect.h;
  let mismatched = 0;
  let minX = rect.x + rect.w;
  let minY = rect.y + rect.h;
  let maxX = rect.x - 1;
  let maxY = rect.y - 1;
  for (let y = rect.y; y < rect.y + rect.h; y += 1) {
    for (let x = rect.x; x < rect.x + rect.w; x += 1) {
      const at = (y * a.width + x) * 4;
      if (
        a.rgba[at] !== b.rgba[at] ||
        a.rgba[at + 1] !== b.rgba[at + 1] ||
        a.rgba[at + 2] !== b.rgba[at + 2] ||
        a.rgba[at + 3] !== b.rgba[at + 3]
      ) {
        mismatched += 1;
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }
  return {
    equal: mismatched === 0,
    total,
    mismatched,
    bounds:
      mismatched === 0
        ? null
        : { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 },
  };
}

/**
 * One histogram bucket, keyed by the full RGBA tuple of its pixels. `index`
 * and `hex` are null for PNG sources (which carry no palette slot); `alpha`
 * is the bucket's alpha channel.
 */
export interface HistogramColor {
  index: number | null;
  hex: string | null;
  alpha: number;
  count: number;
}

/** The histogramRegion result: exact buckets plus their tallies. */
export interface HistogramRegionResult {
  total: number;
  transparent: number;
  painted: number;
  colors: HistogramColor[];
}

const HEX_DIGITS = '0123456789abcdef';

/** Lowercase '#rrggbb' for one RGB triple. */
function hexOf(r: number, g: number, b: number): string {
  const pair = (value: number): string => HEX_DIGITS[(value >> 4) & 15] + HEX_DIGITS[value & 15];
  return `#${pair(r)}${pair(g)}${pair(b)}`;
}

/**
 * Validates a rectangle against a surface. Throws E_BAD_PARAM for any rect
 * that is not fully inside the canvas (the ERROR policy above); integrality
 * is already guaranteed by the CLI flag parser, and this checks it again so
 * the pure core is safe for direct callers.
 */
export function validateRect(surface: PixelSurface, rect: PixelRect): void {
  const { x, y, w, h } = rect;
  const inside =
    Number.isInteger(x) &&
    Number.isInteger(y) &&
    Number.isInteger(w) &&
    Number.isInteger(h) &&
    w >= 1 &&
    h >= 1 &&
    x >= 0 &&
    y >= 0 &&
    x + w <= surface.width &&
    y + h <= surface.height;
  if (!inside) {
    throw new PxError(
      'E_BAD_PARAM',
      `Region ${x},${y},${w},${h} is not inside the ${surface.width}x${surface.height} canvas`,
    );
  }
}

/** Reads one pixel at canvas coordinates (x, y); callers have validated the rect. */
function pixelAt(surface: PixelSurface, x: number, y: number): InspectedPixel {
  const at = y * surface.width + x;
  const offset = at * 4;
  const r = surface.rgba[offset] ?? 0;
  const g = surface.rgba[offset + 1] ?? 0;
  const b = surface.rgba[offset + 2] ?? 0;
  const a = surface.rgba[offset + 3] ?? 0;
  return {
    x,
    y,
    index: surface.indices === null ? null : (surface.indices[at] ?? -1),
    hex: a === 0 ? null : hexOf(r, g, b),
    rgba: [r, g, b, a],
  };
}

/**
 * Returns the exact pixels of a validated rectangle in row-major order with
 * canvas coordinates, plus transparent/painted tallies (transparent means
 * alpha 0).
 */
export function inspectRegion(surface: PixelSurface, rect: PixelRect): InspectRegionResult {
  validateRect(surface, rect);
  const pixels: InspectedPixel[] = [];
  let transparent = 0;
  for (let y = rect.y; y < rect.y + rect.h; y += 1) {
    for (let x = rect.x; x < rect.x + rect.w; x += 1) {
      const pixel = pixelAt(surface, x, y);
      if (pixel.rgba[3] === 0) {
        transparent += 1;
      }
      pixels.push(pixel);
    }
  }
  return {
    pixels,
    counts: { pixels: pixels.length, transparent, painted: pixels.length - transparent },
  };
}

interface Bucket extends HistogramColor {
  r: number;
  g: number;
  b: number;
}

/** Deterministic bucket order: count desc, hex asc (null last), index asc (null last), RGB asc, alpha asc. */
function compareBuckets(a: Bucket, b: Bucket): number {
  if (a.count !== b.count) {
    return b.count - a.count;
  }
  if (a.hex !== b.hex) {
    if (a.hex === null) {
      return 1;
    }
    if (b.hex === null) {
      return -1;
    }
    return a.hex < b.hex ? -1 : 1;
  }
  if (a.index !== b.index) {
    if (a.index === null) {
      return 1;
    }
    if (b.index === null) {
      return -1;
    }
    return a.index - b.index;
  }
  if (a.r !== b.r) {
    return a.r - b.r;
  }
  if (a.g !== b.g) {
    return a.g - b.g;
  }
  if (a.b !== b.b) {
    return a.b - b.b;
  }
  return a.alpha - b.alpha;
}

/**
 * Counts the exact colors of a validated rectangle, keyed by the full RGBA
 * tuple (so two same-hex pixels with different alpha stay separate), plus
 * transparent/painted tallies (transparent means alpha 0). Alpha-0 pixels
 * coalesce into a single transparent bucket regardless of stored RGB (a
 * foreign PNG can carry non-zero RGB under alpha 0, which the serialized
 * entry cannot represent).
 */
export function histogramRegion(surface: PixelSurface, rect: PixelRect): HistogramRegionResult {
  validateRect(surface, rect);
  const buckets = new Map<string, Bucket>();
  let transparent = 0;
  for (let y = rect.y; y < rect.y + rect.h; y += 1) {
    for (let x = rect.x; x < rect.x + rect.w; x += 1) {
      const pixel = pixelAt(surface, x, y);
      const [r, g, b, a] = pixel.rgba;
      if (a === 0) {
        transparent += 1;
      }
      const key = a === 0 ? '0,0,0,0' : `${r},${g},${b},${a}`;
      const bucket = buckets.get(key);
      if (bucket === undefined) {
        buckets.set(key, {
          index: pixel.index,
          hex: pixel.hex,
          alpha: a,
          count: 1,
          r: a === 0 ? 0 : r,
          g: a === 0 ? 0 : g,
          b: a === 0 ? 0 : b,
        });
      } else {
        bucket.count += 1;
      }
    }
  }
  // A transparent bucket exists only when at least one transparent pixel was
  // seen, so the "include transparent only if count > 0" rule holds by
  // construction rather than by filtering here.
  const colors: HistogramColor[] = [...buckets.values()]
    .sort(compareBuckets)
    .map(({ index, hex, alpha, count }) => ({ index, hex, alpha, count }));
  const total = rect.w * rect.h;
  return { total, transparent, painted: total - transparent, colors };
}
