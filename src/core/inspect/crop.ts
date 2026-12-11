/**
 * Exact RGBA sub-rectangle extraction from a pixel surface. Uses the shared
 * `validateRect` gate from pixels.ts, so an out-of-bounds rect is an
 * E_BAD_PARAM error and is never clamped to the canvas edge.
 */

import { type PixelRect, type PixelSurface, validateRect } from './pixels.js';

export interface CroppedRgba {
  width: number;
  height: number;
  rgba: Uint8Array;
}

export function cropSurfaceRgba(surface: PixelSurface, rect: PixelRect): CroppedRgba {
  validateRect(surface, rect);
  const rgba = new Uint8Array(rect.w * rect.h * 4);
  for (let row = 0; row < rect.h; row += 1) {
    const sourceAt = ((rect.y + row) * surface.width + rect.x) * 4;
    rgba.set(surface.rgba.subarray(sourceAt, sourceAt + rect.w * 4), row * rect.w * 4);
  }
  return { width: rect.w, height: rect.h, rgba };
}
