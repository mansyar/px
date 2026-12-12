/**
 * Auto-tiling resolution: a pure function of the terrain grid and the declared
 * neighbor-mask table. The same grid and table always resolve to the same tile
 * grid, and the input is never mutated, so normalize and compile can both run
 * the resolver and arrive at the identical answer (and the identical error).
 *
 * The mask is the 8-neighborhood of same-terrain presence (blob style): a
 * neighbor bit is set iff the in-bounds neighbor's terrain equals the cell's
 * terrain. Out-of-bounds neighbors are absent (bit clear), as are neighbors
 * with a different terrain or no terrain. A `null` cell is empty and resolves
 * to -1 with no mask lookup. A non-null cell whose mask has no table entry is
 * always an error here — this module is the single site that throws it, so
 * normalize-time rejection and compile-time resolution can never disagree
 * and no cell ever silently falls back.
 */

import { PxError } from './errors.js';
import type { AutoTilemap } from './recipe/types.js';

/** Neighbor offsets and their mask bits, in canonical bit order. */
const NEIGHBORS: ReadonlyArray<{ dx: number; dy: number; bit: number }> = [
  { dx: -1, dy: -1, bit: 1 },
  { dx: 0, dy: -1, bit: 2 },
  { dx: 1, dy: -1, bit: 4 },
  { dx: -1, dy: 0, bit: 8 },
  { dx: 1, dy: 0, bit: 16 },
  { dx: -1, dy: 1, bit: 32 },
  { dx: 0, dy: 1, bit: 64 },
  { dx: 1, dy: 1, bit: 128 },
];

/** The 8-neighborhood same-terrain mask of one non-empty cell. */
function neighborMask(
  tilemap: AutoTilemap,
  colIndex: number,
  rowIndex: number,
  cell: string,
): number {
  let mask = 0;
  for (const { dx, dy, bit } of NEIGHBORS) {
    if (tilemap.terrain[rowIndex + dy]?.[colIndex + dx] === cell) {
      mask |= bit;
    }
  }
  return mask;
}

/** The tileset index one non-empty cell resolves to; same unmatched-mask error. */
function tileForCell(
  tilemap: AutoTilemap,
  colIndex: number,
  rowIndex: number,
  cell: string,
): number {
  const mask = neighborMask(tilemap, colIndex, rowIndex, cell);
  const tile = tilemap.auto[cell]?.[String(mask)];
  if (tile === undefined) {
    throw new PxError(
      'E_BAD_PARAM',
      `Tilemap terrain "${cell}" at (${colIndex}, ${rowIndex}) has neighbor mask ${mask}, ` +
        `which has no entry in tilemap.auto["${cell}"]`,
      `Add "${mask}": <tileset index> to tilemap.auto["${cell}"] for every mask the ` +
        `terrain grid produces; an unmatched mask is an error, never a fallback.`,
    );
  }
  return tile;
}

/**
 * Resolve an auto tilemap's terrain grid to explicit tile indices via its
 * `auto` neighbor-mask table. `null` cells become -1. Throws `E_BAD_PARAM`
 * naming the terrain, cell, and mask when a computed mask is unmatched.
 */
export function resolveAutoTiles(tilemap: AutoTilemap): number[][] {
  const { terrain } = tilemap;
  return terrain.map((row, rowIndex) =>
    row.map((cell, colIndex) => {
      if (cell === null) {
        return -1;
      }
      return tileForCell(tilemap, colIndex, rowIndex, cell);
    }),
  );
}

/** One auto cell's resolved identity: tileset index, terrain, and neighbor mask. */
export interface ResolvedAutoTileCell {
  /** Tileset index the cell resolves to, or -1 for an empty (`null`) cell. */
  index: number;
  /** The cell's terrain, or `null` for an empty cell. */
  terrain: string | null;
  /** The same-terrain neighbor mask that selected the tile, or `null` when empty. */
  mask: number | null;
}

/**
 * Resolve a single auto-tilemap cell to its identity, through the same
 * neighbor-mask computation and unmatched-mask error as `resolveAutoTiles`.
 * Additive exposure for tile-addressed inspection: callers that need the
 * per-cell mask reuse this instead of recomputing RM-9 semantics.
 */
export function resolveAutoTileCell(
  tilemap: AutoTilemap,
  col: number,
  row: number,
): ResolvedAutoTileCell {
  const cell = tilemap.terrain[row]?.[col];
  if (cell === undefined) {
    throw new PxError(
      'E_BAD_PARAM',
      `Tilemap cell (${col}, ${row}) is outside the ${tilemap.columns}x${tilemap.rows} terrain grid`,
      'Address a cell with col within the tilemap columns and row within the tilemap rows.',
    );
  }
  if (cell === null) {
    return { index: -1, terrain: null, mask: null };
  }
  return {
    index: tileForCell(tilemap, col, row, cell),
    terrain: cell,
    mask: neighborMask(tilemap, col, row, cell),
  };
}
