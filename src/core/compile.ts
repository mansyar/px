/**
 * Recipe compilation: every layer's ops into its own slot buffer, then a single
 * flattened buffer for export and inspection. Warnings are collected per op, so
 * one clipped op reports once regardless of how many pixels fell outside.
 *
 * Layers are compiled in recipe order. A post-pass reads `target_layer` — by
 * default its own layer — as that layer stands when the op runs, which is why
 * the ordinary direction is a post-pass in a higher layer reading a lower one.
 *
 * Part ownership rides along in a parallel buffer. It changes no colour and no
 * byte of output; it only answers "which part owns this pixel" after the fact.
 */

import { SlotCanvas, UNOWNED } from './canvas.js';
import { PxError, type PxWarning } from './errors.js';
import { applyOp, type CleanupReport } from './ops/index.js';
import { buildSlotRoles, buildSlotTable, type SlotTable, TRANSPARENT_SLOT } from './palette.js';
import {
  type CompiledPart,
  flattenOwners,
  partHint,
  partIndex,
  partNames,
  partStats,
} from './parts.js';
import { profileFor, profileNumbers, type ScaleProfile } from './profile.js';
import { type Layer, type Recipe, recipeParts, type TilemapSpec } from './recipe/types.js';
import { resolveOpCoords } from './refs.js';

export interface CompiledLayer {
  id: string;
  canvas: SlotCanvas;
}

/**
 * One explicit op flag that overrode a value the design would have supplied.
 * `declared` is the design default, `actual` the flag the recipe wrote.
 */
export interface Deviation {
  op_index: number;
  field: string;
  declared: string | number;
  actual: string | number;
}

export interface CompiledRecipe {
  width: number;
  height: number;
  slots: SlotTable;
  layers: CompiledLayer[];
  flattened: Int16Array;
  /** One entry per declared part, in canonical name order; empty without parts. */
  parts: CompiledPart[];
  /** Part index per pixel, `UNOWNED` where nothing declared owns the pixel. */
  owners: Int16Array;
  /** The regime every size-sensitive number is read from: override, else canvas. */
  profile: ScaleProfile;
  /** One entry per cleanup pass that ran, in recipe order; absent when none ran. */
  cleanup?: CleanupReport[];
  /** Explicit flags that overrode a design default; absent when none did. */
  deviations?: Deviation[];
  warnings: PxWarning[];
}

export function flattenLayers(
  layers: readonly CompiledLayer[],
  width: number,
  height: number,
): Int16Array {
  const flattened = new Int16Array(width * height).fill(TRANSPARENT_SLOT);
  for (const layer of layers) {
    const source = layer.canvas.slots;
    for (let index = 0; index < source.length; index += 1) {
      if (source[index] !== TRANSPARENT_SLOT) {
        flattened[index] = source[index];
      }
    }
  }
  return flattened;
}

/** Mirrors MAX_FINDINGS_PER_CODE so a warm-up flood cannot bloat the envelope. */
const MAX_PART_WARNINGS = 50;

/** Why a cleanup pass had nothing to do, one hint per op. */
const CLEANUP_NOOP_HINTS: Record<CleanupReport['op'], string> = {
  seal: 'Enclose a gap first: only transparent holes of 2x2 pixels or smaller are sealed.',
  strays: 'Nothing in that layer is smaller than the cluster minimum for this profile.',
  deband:
    'Equal-width runs need three rows, and the darkest tone of a family has nowhere darker to go.',
  texture:
    'The part is smaller than one mark at this profile: raise density, or texture a larger part.',
};

function nameList(names: readonly string[]): string {
  if (names.length === 1) {
    return `part "${names[0]}"`;
  }
  const quoted = names.map((name) => `"${name}"`);
  const last = quoted.pop();
  return `parts ${quoted.join(', ')} and ${last}`;
}

interface CompileLayersOptions {
  /** Bake the tilemap layer; internal recursion for frame bases turns this off. */
  includeTilemap?: boolean;
  /** Run the declared-part empty check; internal base extraction turns this off. */
  checkEmptyParts?: boolean;
}

/**
 * The explicit cell grid of a tilemap. Auto tilemaps resolve through the
 * auto-tiling resolver (a later phase); until it lands they fail here, at the
 * one site the resolver will extend.
 */
function explicitTiles(tilemap: TilemapSpec): number[][] {
  if ('tiles' in tilemap) {
    return tilemap.tiles;
  }
  throw new PxError(
    'E_BAD_PARAM',
    'Auto tilemaps need the auto-tiling resolver, which is not available yet',
    'Declare an explicit "tiles" grid, or compile the auto tilemap once the resolver lands.',
  );
}

function tileOwnerBounds(
  width: number,
  height: number,
  owners: Int16Array,
  owner: number,
): { x: number; y: number; w: number; h: number } | null {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if ((owners[y * width + x] ?? UNOWNED) !== owner) {
        continue;
      }
      if (x < minX) {
        minX = x;
      }
      if (y < minY) {
        minY = y;
      }
      if (x > maxX) {
        maxX = x;
      }
      if (y > maxY) {
        maxY = y;
      }
    }
  }
  if (maxX < 0) {
    return null;
  }
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

/**
 * One sprite per tileset part, cut from the base drawn layers' flattened
 * slots and owners. A tile prototype must own a tight rectangle of exactly
 * the tile size: no clipping, no padding, or the recipe is ambiguous.
 */
function extractTileSprites(
  width: number,
  height: number,
  tilemap: TilemapSpec,
  baseFlattened: Int16Array,
  baseOwners: Int16Array,
  indexes: Map<string, number>,
  names: readonly string[],
): Int16Array[] {
  const { tileWidth, tileHeight, tileset } = tilemap;
  return tileset.map((name) => {
    const owner = indexes.get(name);
    if (owner === undefined) {
      throw new PxError(
        'E_PART_UNKNOWN',
        `Tilemap tileset names part "${name}", which is not declared`,
        partHint(names),
      );
    }
    const bounds = tileOwnerBounds(width, height, baseOwners, owner);
    if (bounds === null) {
      throw new PxError(
        'E_BAD_PARAM',
        `Tilemap tile part "${name}" owns no pixels in the base layers; ` +
          `expected a prototype of exactly ${tileWidth}x${tileHeight}`,
        `Paint the "${name}" prototype at exactly ${tileWidth}x${tileHeight} pixels, ` +
          `tagged "part": "${name}", in the base layers.`,
      );
    }
    if (bounds.w !== tileWidth || bounds.h !== tileHeight) {
      throw new PxError(
        'E_BAD_PARAM',
        `Tilemap tile part "${name}" has bounds ${bounds.w}x${bounds.h} at (${bounds.x}, ${bounds.y}), ` +
          `expected exactly ${tileWidth}x${tileHeight}`,
        `Tile prototypes are stamped exactly, with no clipping or padding: repaint "${name}" ` +
          `so its tight bounds are ${tileWidth}x${tileHeight}.`,
      );
    }
    const sprite = new Int16Array(tileWidth * tileHeight).fill(TRANSPARENT_SLOT);
    for (let dy = 0; dy < tileHeight; dy += 1) {
      for (let dx = 0; dx < tileWidth; dx += 1) {
        const baseIndex = (bounds.y + dy) * width + (bounds.x + dx);
        if ((baseOwners[baseIndex] ?? UNOWNED) === owner) {
          sprite[dy * tileWidth + dx] = baseFlattened[baseIndex] ?? TRANSPARENT_SLOT;
        }
      }
    }
    return sprite;
  });
}

/** Stamp every non-empty cell into one canvas at the full meta size. */
function buildTilemapLayer(
  width: number,
  height: number,
  tilemap: TilemapSpec,
  tiles: number[][],
  sprites: readonly Int16Array[],
  indexes: Map<string, number>,
): CompiledLayer {
  const canvas = new SlotCanvas(width, height);
  const { tileWidth, tileHeight, columns, rows, tileset } = tilemap;
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < columns; col += 1) {
      const cell = tiles[row]?.[col] ?? -1;
      if (cell === -1) {
        continue;
      }
      const sprite = sprites[cell];
      const partName = tileset[cell];
      if (sprite === undefined || partName === undefined) {
        throw new PxError(
          'E_BAD_PARAM',
          `Tilemap cell (${col}, ${row}) names tile ${cell}, outside the tileset of ${tileset.length}`,
          'A tile cell is -1 (empty) or an index into tilemap.tileset.',
        );
      }
      const owner = indexes.get(partName) ?? UNOWNED;
      for (let dy = 0; dy < tileHeight; dy += 1) {
        for (let dx = 0; dx < tileWidth; dx += 1) {
          const slot = sprite[dy * tileWidth + dx] ?? TRANSPARENT_SLOT;
          if (slot !== TRANSPARENT_SLOT) {
            canvas.set(col * tileWidth + dx, row * tileHeight + dy, slot, owner);
          }
        }
      }
    }
  }
  return { id: 'tilemap', canvas };
}

/**
 * The op pipeline is stateless: it reads the recipe for palette, parts, anchors
 * and design, and writes only into fresh canvases for the given layers. Called
 * once per frame with the same recipe so every frame shares the base canvas,
 * palette and design while keeping its own pixels.
 */
function compileLayers(
  recipe: Recipe,
  sourceLayers: readonly Layer[],
  options: CompileLayersOptions = {},
): CompiledRecipe {
  const includeTilemap = options.includeTilemap ?? true;
  const checkEmptyParts = options.checkEmptyParts ?? true;
  const { width, height } = recipe.meta;
  const slots = buildSlotTable(recipe.palette);
  const roles = buildSlotRoles(slots);
  const warnings: PxWarning[] = [];
  const declared = recipeParts(recipe);
  const names = partNames(declared);
  const indexes = partIndex(declared);
  const profile = recipe.meta.profile ?? profileFor(width, height);
  const numbers = profileNumbers(profile);
  const cleanup: CleanupReport[] = [];
  const deviations: Deviation[] = [];
  let cleanupNoops = 0;
  let partOverwrites = 0;

  const layers: CompiledLayer[] = sourceLayers.map((layer) => ({
    id: layer.id,
    canvas: new SlotCanvas(width, height),
  }));
  const byId = new Map(layers.map((layer) => [layer.id, layer.canvas]));
  const canvases = layers.map((layer) => layer.canvas);

  sourceLayers.forEach((layer, layerIndex) => {
    const target = layers[layerIndex];
    if (target === undefined) {
      return;
    }
    layer.ops.forEach((op, opIndex) => {
      target.canvas.clearClipped();
      if (op.part !== undefined && indexes.get(op.part) === undefined) {
        throw new PxError(
          'E_PART_UNKNOWN',
          `Op ${opIndex} (${op.op}) in layer "${layer.id}" names part "${op.part}", which is not declared`,
          partHint(names),
          { layer: layer.id, op_index: opIndex },
        );
      }
      if (op.op === 'light' && op.cast !== null && indexes.get(op.cast) === undefined) {
        throw new PxError(
          'E_PART_UNKNOWN',
          `Op ${opIndex} (light) in layer "${layer.id}" names caster part "${op.cast}", which is not declared`,
          partHint(names),
          { layer: layer.id, op_index: opIndex },
        );
      }
      const owner = op.part === undefined ? UNOWNED : (indexes.get(op.part) ?? UNOWNED);
      // Refs resolve here, before the op writes anything: the entry snapshot is
      // the layer state the op found, never geometry it is about to draw (FR-22).
      const resolved = resolveOpCoords(op, {
        layers: canvases,
        width,
        height,
        parts: declared,
        partIndexes: indexes,
        anchors: recipe.anchors,
        site: { layer: layer.id, opIndex, opName: op.op },
      });
      const outcome = applyOp(
        {
          canvas: target.canvas,
          layerId: layer.id,
          opIndex,
          slots,
          roles,
          layers: byId,
          owner,
          parts: declared,
          partIndexes: indexes,
          version: recipe.version,
          profile: numbers,
          design: recipe.design,
          deviations,
        },
        resolved,
      );
      if (outcome.clipped) {
        const detail = outcome.clippedDetail;
        const warning: PxWarning = {
          code: 'W_OUT_OF_BOUNDS',
          message:
            detail === undefined
              ? `Op ${opIndex} (${op.op}) of layer "${layer.id}" wrote outside the ${width}x${height} canvas and was clipped`
              : `Op ${opIndex} (${op.op}) of layer "${layer.id}" dropped ${detail.dropped} destination(s) outside the ${width}x${height} canvas`,
          hint: detail?.hint ?? `Keep coordinates within x 0-${width - 1} and y 0-${height - 1}.`,
          layer: layer.id,
          op_index: opIndex,
        };
        if (target.canvas.clippedAt !== null) {
          warning.coord = target.canvas.clippedAt;
        }
        warnings.push(warning);
      }
      if (target.canvas.displaced.length > 0) {
        partOverwrites += 1;
        if (partOverwrites <= MAX_PART_WARNINGS) {
          const displaced = target.canvas.displaced
            .map((index) => names[index])
            .filter((name): name is string => name !== undefined)
            .sort();
          const writer = op.part === undefined ? '' : ` as part "${op.part}"`;
          warnings.push({
            code: 'W_PART_OVERWRITE',
            message: `Op ${opIndex} (${op.op}) of layer "${layer.id}" repainted pixels owned by ${nameList(displaced)}${writer}`,
            hint: 'Order ops so each part finishes before the next one paints, or tag both ops with the same part.',
            layer: layer.id,
            op_index: opIndex,
          });
        }
      }
      if (outcome.cleanup !== undefined) {
        cleanup.push(outcome.cleanup);
        if (outcome.cleanup.changed === 0) {
          cleanupNoops += 1;
          if (cleanupNoops <= MAX_PART_WARNINGS) {
            warnings.push({
              code: 'W_CLEANUP_NOOP',
              message: `Op ${opIndex} (${op.op}) of layer "${layer.id}" changed no pixels`,
              hint: CLEANUP_NOOP_HINTS[outcome.cleanup.op],
              layer: layer.id,
              op_index: opIndex,
            });
          }
        }
      } else if (outcome.noop) {
        const harmonize = op.op === 'harmonize';
        warnings.push({
          code: harmonize ? 'W_HARMONIZE_NOOP' : 'W_PASS_NOOP',
          message: `Op ${opIndex} (${op.op}) of layer "${layer.id}" changed no pixels`,
          hint: harmonize
            ? 'The declared light, edges and values already match this layer; add intent or point target_layer at a layer with different tones.'
            : 'Draw into the layer it reads first, or point target_layer at a layer that has content.',
          layer: layer.id,
          op_index: opIndex,
        });
      }
    });
  });

  if (partOverwrites > MAX_PART_WARNINGS) {
    warnings.push({
      code: 'W_PART_OVERWRITE',
      message: `${partOverwrites} W_PART_OVERWRITE warnings; showing the first ${MAX_PART_WARNINGS}`,
      hint: 'Order ops so each part finishes before the next one paints, or tag both ops with the same part.',
    });
  }
  if (cleanupNoops > MAX_PART_WARNINGS) {
    warnings.push({
      code: 'W_CLEANUP_NOOP',
      message: `${cleanupNoops} cleanup ops changed no pixels; showing the first ${MAX_PART_WARNINGS}`,
      hint: 'A cleanup pass that cannot change anything is usually pointed at the wrong layer.',
    });
  }

  // The tilemap bakes as the bottom layer, under every drawn layer. Sprites
  // are cut once from the base drawn layers compiled without a tilemap, so
  // the stamped layer is identical in every frame. Recipes without a
  // tilemap keep exactly the layer list, owners and flattening as before.
  let finalLayers = layers;
  if (includeTilemap && recipe.tilemap !== undefined) {
    const tilemap = recipe.tilemap;
    const tiles = explicitTiles(tilemap);
    const base =
      sourceLayers === recipe.layers
        ? {
            flattened: flattenLayers(layers, width, height),
            owners: flattenOwners(layers.map((layer) => layer.canvas)),
          }
        : ((): { flattened: Int16Array; owners: Int16Array } => {
            const baseCompiled = compileLayers(recipe, recipe.layers, {
              includeTilemap: false,
              checkEmptyParts: false,
            });
            return { flattened: baseCompiled.flattened, owners: baseCompiled.owners };
          })();
    const sprites = extractTileSprites(
      width,
      height,
      tilemap,
      base.flattened,
      base.owners,
      indexes,
      names,
    );
    const tileLayer = buildTilemapLayer(width, height, tilemap, tiles, sprites, indexes);
    finalLayers = [tileLayer, ...layers];
  }

  const owners = flattenOwners(finalLayers.map((layer) => layer.canvas));
  const parts = partStats(width, height, owners, declared);
  if (checkEmptyParts) {
    const empty = parts.find((part) => part.painted === 0);
    if (empty !== undefined) {
      throw new PxError(
        'E_EMPTY_PART',
        `Part "${empty.name}" is declared but owns no pixels`,
        `Paint at least one pixel with "part": "${empty.name}", or remove the declaration from "parts".`,
      );
    }
  }

  return {
    width,
    height,
    slots,
    layers: finalLayers,
    flattened: flattenLayers(finalLayers, width, height),
    parts,
    owners,
    profile,
    ...(cleanup.length > 0 ? { cleanup } : {}),
    ...(deviations.length > 0 ? { deviations } : {}),
    warnings,
  };
}

/** Compile the recipe the way a single-frame caller always has. */
export function compileRecipe(recipe: Recipe): CompiledRecipe {
  return compileLayers(recipe, recipe.layers);
}

/** One compiled frame. Index 0 is frame 0 (the top-level layers), with no id. */
export interface CompiledFrame {
  index: number;
  id?: string;
  compiled: CompiledRecipe;
}

/**
 * Compile frame 0 and every additional frame through the same pipeline. Frame 0
 * is byte-for-byte the legacy `compileRecipe` result; each declared id is
 * carried alongside its frame for lint findings and sheet metadata.
 */
export function compileRecipeFrames(recipe: Recipe): CompiledFrame[] {
  const frames: CompiledFrame[] = [{ index: 0, compiled: compileLayers(recipe, recipe.layers) }];
  recipe.frames?.forEach((frame, index) => {
    frames.push({
      index: index + 1,
      id: frame.id,
      compiled: compileLayers(recipe, frame.layers),
    });
  });
  return frames;
}
