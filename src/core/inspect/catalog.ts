import { PxError } from '../errors.js';
import { buildSlotRoles, type SlotTable } from '../palette.js';
import { partNames } from '../parts.js';
import type { Part, Recipe } from '../recipe/types.js';
import { RAMP_ROLES } from '../recipe/types.js';

/**
 * Recipe-scoped declaration catalog (`px_catalog`, CLI `catalog`).
 *
 * This module enumerates what a recipe *declares* — part names with their
 * declared fields, palette family names with their slots and ramp-role
 * availability, and one entry per tileset member of the recipe's tilemap —
 * without compiling anything. It complements `px_inspect` (`pixels.ts`),
 * which reports render-derived measurements (painted pixels, bounds, region
 * tones); catalog entries therefore carry declared fields only and never
 * painted/bounds/values. Semantics are pinned in
 * `conductor/tracks/20261212-agent-discovery-verbs/verification/phase-1.md`.
 *
 * Ordering: entries are sorted by name in code-unit order; ties (tileset
 * members sharing a name) fall back to tilemap index, then tileset index —
 * the tile index a member occupies in `tiles` grids. A `filter`, when
 * present, keeps entries whose `name` contains it as a case-sensitive
 * substring; absent/`''` lists everything, and no match is a valid empty
 * list. Kinds the recipe does not declare (no parts, no tilemap) likewise
 * return an empty list. An unknown kind is `E_BAD_PARAM`.
 *
 * Entry shapes, by `kind`:
 * - `parts`: `{ name, material, gloss, z, facing? }` — the normalized
 *   `Part` fields; `facing` is omitted when the part declares none.
 * - `materials`: `{ name, kind: 'ramp' | 'flat', slots, roles }` — palette
 *   family name, normalized family kind, the slot ids it defines, and the
 *   `RAMP_ROLES` it makes available (`[]` for flat families).
 * - `tilesets`: `{ name, tilemap, index, tile_width, tile_height, columns,
 *   rows }` — one entry per member of the recipe's single tilemap
 *   (`tilemap` is therefore always `0`), with `index` the member's position
 *   in the declared `tileset` array.
 */
export const CATALOG_KINDS = ['parts', 'materials', 'tilesets'] as const;

export type CatalogKind = (typeof CATALOG_KINDS)[number];

export interface PartCatalogEntry {
  name: string;
  material: string;
  gloss: Part['gloss'];
  z: number;
  facing?: Part['facing'];
}

export interface MaterialCatalogEntry {
  name: string;
  kind: 'ramp' | 'flat';
  slots: string[];
  roles: string[];
}

export interface TilesetCatalogEntry {
  name: string;
  tilemap: number;
  index: number;
  tile_width: number;
  tile_height: number;
  columns: number;
  rows: number;
}

export type CatalogEntry = PartCatalogEntry | MaterialCatalogEntry | TilesetCatalogEntry;

function partEntry(name: string, part: Part): PartCatalogEntry {
  const entry: PartCatalogEntry = {
    name,
    material: part.material,
    gloss: part.gloss,
    z: part.z,
  };
  if (part.facing !== undefined) {
    entry.facing = Array.isArray(part.facing) ? [...part.facing] : part.facing;
  }
  return entry;
}

function matches(name: string, filter: string | undefined): boolean {
  return filter === undefined || filter === '' || name.includes(filter);
}

export function catalogEntries(
  recipe: Recipe,
  slots: SlotTable,
  kind: string,
  filter?: string,
): CatalogEntry[] {
  if (!CATALOG_KINDS.includes(kind as CatalogKind)) {
    throw new PxError(
      'E_BAD_PARAM',
      `Unknown catalog kind "${kind}".`,
      `Kind is one of ${CATALOG_KINDS.join(', ')}.`,
    );
  }
  const entries: CatalogEntry[] = [];
  if (kind === 'parts') {
    const parts = recipe.parts ?? {};
    for (const name of partNames(parts)) {
      if (matches(name, filter)) {
        entries.push(partEntry(name, parts[name] as Part));
      }
    }
  } else if (kind === 'materials') {
    const { roleSlots } = buildSlotRoles(slots);
    slots.families.forEach((family, familyIndex) => {
      if (!matches(family.name, filter)) {
        return;
      }
      const available = roleSlots[familyIndex] ?? {};
      entries.push({
        name: family.name,
        kind: family.kind,
        slots: [...family.slots],
        roles: RAMP_ROLES.filter((role) => available[role] !== undefined),
      });
    });
  } else {
    const tilemap = recipe.tilemap;
    if (tilemap !== undefined) {
      tilemap.tileset.forEach((name, index) => {
        if (matches(name, filter)) {
          entries.push({
            name,
            tilemap: 0,
            index,
            tile_width: tilemap.tileWidth,
            tile_height: tilemap.tileHeight,
            columns: tilemap.columns,
            rows: tilemap.rows,
          });
        }
      });
    }
  }
  // Code-unit name order for every kind (parts/materials normally arrive
  // sorted from their builders; sorting here keeps the contract true for
  // direct core callers too). The (tilemap, index) tail keeps same-name
  // tileset members in tileset order.
  entries.sort((a, b) => {
    if (a.name !== b.name) {
      return a.name < b.name ? -1 : 1;
    }
    const aTilemap = 'tilemap' in a ? a.tilemap : 0;
    const bTilemap = 'tilemap' in b ? b.tilemap : 0;
    const aIndex = 'index' in a ? a.index : 0;
    const bIndex = 'index' in b ? b.index : 0;
    return aTilemap - bTilemap || aIndex - bIndex;
  });
  return entries;
}
