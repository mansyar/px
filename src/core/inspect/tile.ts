/**
 * Tile-addressed pixel read-back for the inspect-pixels verb: one tilemap
 * cell (optionally a sub-cell rectangle) resolved to its RM-9 identity plus
 * the rendered pixels of that cell in the flattened frame surface.
 *
 * Identity comes only from the recipe tilemap and the shipped resolver
 * (`resolveAutoTiles` for auto indices, `resolveAutoTileCell` for the
 * per-cell terrain/mask); this module never recomputes neighbor masks or
 * invents a fallback tile. Pixels come from the existing `inspectRegion`
 * path, so the never-clamp policy is inherited unchanged.
 *
 * Out-of-grid, non-tilemap-layer, unknown-layer, no-tilemap, and
 * partial-sub-cell failures are structured `E_*` errors naming the valid
 * bounds; nothing is clamped and no identity is fabricated. The tilemap
 * layer is the synthesized id 'tilemap' (see compile); a schema 1.5 recipe
 * declares at most one tilemap, so an omitted layer reference is
 * unambiguous while any other layer id is an error.
 *
 * JSON shape (mirrored by the MCP payload, additive `tile` key):
 *   { tile: TileIdentity, rect: {x,y,w,h} (canvas space),
 *     pixels: [...], counts: {...} }
 */

import { PxError } from '../errors.js';
import type { Recipe } from '../recipe/types.js';
import { resolveAutoTileCell } from '../tilemap.js';
import {
  type InspectRegionResult,
  inspectRegion,
  type PixelRect,
  type PixelSurface,
} from './pixels.js';

/** The synthesized layer id every recipe tilemap compiles to. */
export const TILEMAP_LAYER_ID = 'tilemap';

/** A tile-addressed query: one cell, plus an optional sub-cell rectangle. */
export interface TileCellQuery {
  /** Layer reference; only 'tilemap' (or omitted, for the sole tilemap) is valid. */
  layer?: string;
  /** Zero-based tile column. */
  col: number;
  /** Zero-based tile row. */
  row: number;
  /** Optional rectangle relative to the cell origin (0,0 top-left); default the full cell. */
  subRect?: PixelRect;
}

/** Identity of one explicit-tilemap cell: tileset index (or -1) and its source part. */
export interface ExplicitTileIdentity {
  layer: typeof TILEMAP_LAYER_ID;
  col: number;
  row: number;
  kind: 'explicit';
  /** Tileset index, or -1 for an empty cell. */
  index: number;
  /** Declared part name for `index >= 0`, else null. */
  source: string | null;
}

/** Identity of one auto-tilemap cell: resolved index plus terrain and neighbor mask. */
export interface AutoTileIdentity {
  layer: typeof TILEMAP_LAYER_ID;
  col: number;
  row: number;
  kind: 'auto';
  /** Tileset index, or -1 for an empty cell. */
  index: number;
  /** Declared part name for `index >= 0`, else null. */
  source: string | null;
  /** The cell's terrain, or null for an empty cell. */
  terrain: string | null;
  /** The same-terrain neighbor mask that selected the tile, or null when empty. */
  mask: number | null;
}

/** The RM-9 identity of one tile cell. */
export type TileIdentity = ExplicitTileIdentity | AutoTileIdentity;

/** A tile query result: cell identity, canvas rect, and rendered pixels. */
export interface TileInspectResult extends InspectRegionResult {
  tile: TileIdentity;
  rect: PixelRect;
}

/** Every declared layer id in the recipe (frame 0 plus declared frames). */
function declaredLayerIds(recipe: Recipe): string[] {
  const ids = recipe.layers.map((layer) => layer.id);
  for (const frame of recipe.frames ?? []) {
    for (const layer of frame.layers) {
      ids.push(layer.id);
    }
  }
  return ids;
}

/**
 * Resolve the tilemap layer reference and return the recipe tilemap.
 * Omitted or 'tilemap' addresses the sole tilemap; a declared non-tilemap
 * layer and an unknown layer are distinct structured errors.
 */
function tilemapForLayer(
  recipe: Recipe,
  layer: string | undefined,
): NonNullable<Recipe['tilemap']> {
  if (layer !== undefined && layer !== TILEMAP_LAYER_ID) {
    const declared = declaredLayerIds(recipe);
    if (declared.includes(layer)) {
      throw new PxError(
        'E_BAD_PARAM',
        `Layer "${layer}" is not a tilemap layer; tile addressing requires the "${TILEMAP_LAYER_ID}" layer`,
        `Pass layer "${TILEMAP_LAYER_ID}" (or omit layer) to address a tile cell.`,
      );
    }
    const valid = recipe.tilemap === undefined ? declared : [TILEMAP_LAYER_ID, ...declared];
    throw new PxError(
      'E_NO_SUCH_LAYER',
      `No layer "${layer}"; valid layers are ${valid.length > 0 ? valid.join(', ') : '(none)'}`,
      'Address the tilemap layer as "tilemap" or name one of the valid layers.',
    );
  }
  if (recipe.tilemap === undefined) {
    throw new PxError(
      'E_BAD_PARAM',
      'Recipe has no tilemap layer; tile addressing requires a recipe tilemap',
      'Declare a schema 1.5 "tilemap" on the recipe, or inspect canvas pixels with a region instead.',
    );
  }
  return recipe.tilemap;
}

/** Validate the cell address against the grid, naming the valid bounds. */
function validateCell(col: number, row: number, columns: number, rows: number): void {
  if (!Number.isInteger(col)) {
    throw new PxError(
      'E_BAD_PARAM',
      `Tile col ${String(col)} is not an integer`,
      'Pass tile_col as an integer column.',
    );
  }
  if (!Number.isInteger(row)) {
    throw new PxError(
      'E_BAD_PARAM',
      `Tile row ${String(row)} is not an integer`,
      'Pass tile_row as an integer row.',
    );
  }
  if (col < 0 || row < 0 || col >= columns || row >= rows) {
    const bounds =
      columns === 0 || rows === 0
        ? `the tilemap grid is empty (${columns}x${rows}); no cell is valid`
        : `the ${columns}x${rows} tilemap grid (col 0..${columns - 1}, row 0..${rows - 1})`;
    throw new PxError(
      'E_BAD_PARAM',
      `Tile cell (${col}, ${row}) is outside ${bounds}`,
      'Address a cell with col and row inside the tilemap grid.',
    );
  }
}

/**
 * Validate the optional sub-cell rectangle against the cell size. A rect
 * partially (or wholly) outside the cell is an error, never clamped.
 */
function validateSubRect(
  subRect: PixelRect | undefined,
  col: number,
  row: number,
  tileWidth: number,
  tileHeight: number,
): PixelRect {
  if (subRect === undefined) {
    return { x: 0, y: 0, w: tileWidth, h: tileHeight };
  }
  const { x, y, w, h } = subRect;
  if (
    !Number.isInteger(x) ||
    !Number.isInteger(y) ||
    !Number.isInteger(w) ||
    !Number.isInteger(h) ||
    w < 1 ||
    h < 1 ||
    x < 0 ||
    y < 0 ||
    x + w > tileWidth ||
    y + h > tileHeight
  ) {
    throw new PxError(
      'E_BAD_PARAM',
      `Sub-cell rect ${x},${y},${w},${h} is not inside cell (${col}, ${row}) of size ${tileWidth}x${tileHeight} ` +
        `(x 0..${tileWidth - 1}, y 0..${tileHeight - 1}, x+w <= ${tileWidth}, y+h <= ${tileHeight})`,
      'Keep the sub-cell rect fully inside the addressed cell; rects are never clamped.',
    );
  }
  return { x, y, w, h };
}

/** The resolved scope of one tile cell: RM-9 identity plus its canvas rect. */
export interface TileCellScope {
  tile: TileIdentity;
  rect: PixelRect;
}

/**
 * Resolve one tile cell to its RM-9 identity and canvas-space scope rect
 * (full cell by default, or the validated sub-cell rect). This is the single
 * scope-resolution path shared by tile-addressed inspect, crop, histogram,
 * and render-diff: layer/cell/sub-rect validation and error wording are
 * identical for every verb, and rects are never clamped.
 */
export function resolveTileCellScope(recipe: Recipe, query: TileCellQuery): TileCellScope {
  const tilemap = tilemapForLayer(recipe, query.layer);
  const { col, row } = query;
  validateCell(col, row, tilemap.columns, tilemap.rows);
  const subRect = validateSubRect(query.subRect, col, row, tilemap.tileWidth, tilemap.tileHeight);

  const source = (index: number): string | null =>
    index >= 0 ? (tilemap.tileset[index] ?? null) : null;
  let tile: TileIdentity;
  if ('tiles' in tilemap) {
    const index = tilemap.tiles[row]?.[col] ?? -1;
    tile = { layer: TILEMAP_LAYER_ID, col, row, kind: 'explicit', index, source: source(index) };
  } else {
    const resolved = resolveAutoTileCell(tilemap, col, row);
    tile = {
      layer: TILEMAP_LAYER_ID,
      col,
      row,
      kind: 'auto',
      index: resolved.index,
      source: source(resolved.index),
      terrain: resolved.terrain,
      mask: resolved.mask,
    };
  }

  const rect: PixelRect = {
    x: col * tilemap.tileWidth + subRect.x,
    y: row * tilemap.tileHeight + subRect.y,
    w: subRect.w,
    h: subRect.h,
  };
  return { tile, rect };
}

/**
 * Inspect one tile cell of a recipe frame surface: RM-9 identity plus the
 * rendered pixels (full cell by default, or the validated sub-cell rect).
 * `surface` is the flattened frame the recipe compiled to, in canvas pixels.
 */
export function inspectTileCell(
  recipe: Recipe,
  surface: PixelSurface,
  query: TileCellQuery,
): TileInspectResult {
  const { tile, rect } = resolveTileCellScope(recipe, query);
  const { pixels, counts } = inspectRegion(surface, rect);
  return { tile, rect, pixels, counts };
}
