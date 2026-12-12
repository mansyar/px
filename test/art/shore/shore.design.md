# shore — 96×80 auto-terrain tilemap

**Profile** medium (96 px). **Parts** 6. **Materials** 4 (grass, sand, stone, wood).
**Light** none declared; flat matte tiles with speckle shading. **Tilemap** auto
(`terrain` + neighbor-mask `auto`), 16×16 tiles, 6×5 grid.

## Silhouette intent

A grass bank with a rectangular sand patch — the beach in one 3×3 block: one sand
interior tile, four sand edge tiles and four sand corner tiles resolved by the
neighbor-mask table. Tufts on the grass and shells near the sand are drawn above the
tile layer, so the auto-resolved seams are judged with detail composited over them.

## Materials and gloss

Each palette family is one `{"derive": {"base": ..., "stops": 5}}` base colour.

| part | material | hex base | gloss |
| --- | --- | --- | --- |
| `grass` | `grass` | `#1f4710` | matte |
| `sand` | `sand` | `#c9a86a` | matte |
| `sand_edge` | `sand` | `#c9a86a` | matte |
| `sand_corner` | `sand` | `#c9a86a` | matte |
| `tufts` | `grass` | `#1f4710` | matte |
| `shells` | `stone` | `#9aa3ad` | matte |

The `wood` family is in the palette for parity with the other assets; no shore part
uses it yet. `sand_edge` is filled one tone darker (`sand.t3`) and `tufts` is painted
mostly in `grass.t1`, so the three sand variants and the tufts separate from their
neighbours in value as well as in pattern.

## Terrain and mask table

```text
row 0:  grass  grass  grass  grass  grass  grass
row 1:  grass  grass  sand   sand   sand   grass
row 2:  grass  grass  sand   sand   sand   grass
row 3:  grass  grass  sand   sand   sand   grass
row 4:  grass  grass  grass  grass  grass  grass
```

Masks are the 8-neighbourhood same-terrain blob (NW=1, N=2, NE=4, W=8, E=16,
SW=32, S=64, SE=128). The sand block produces exactly nine masks:

- interior (popcount 8): `255` → 1 (`sand`)
- edges (popcount 5): `248`, `214`, `107`, `31` → 2 (`sand_edge`)
- corners (popcount 3): `208`, `104`, `22`, `11` → 3 (`sand_corner`)

Grass produces 18 distinct masks (`10, 22, 24, 25, 27, 28, 56, 66, 67, 72, 98, 107,
111, 120, 152, 208, 214, 235`); every one maps to 0 (`grass`), the tileset's single
grass variant. The table lists only masks the grid produces; an unmatched mask is
an `E_BAD_PARAM` error, never a fallback.

Each tileset part owns a tight 16×16 prototype in the base layer at a real cell:
`grass` at (0, 0), `sand_corner` at (32, 16), `sand_edge` at (48, 16), `sand` at
(48, 32). The overlay layer (tufts, shells) avoids all four prototype rectangles.

## Anchors

- `sand_center` (56, 40) — centre of the sand interior tile at (3, 2).
- `grass_origin` (8, 8) — centre of the grass prototype cell at (0, 0).

## Findings

`--strict` clean. Info only: 43 `BANDING` — the equal tile rows the asset exists to
exercise.

## Known weaknesses

Edge and corner variants are orientation-generic: one prototype serves all four
edges and all four corners, so the sand patch's outline is a uniform darker frame
rather than a shore that knows which way is out to sea. Every grass mask resolves
to the same tile, so the grass shows no shoreline-aware variation.
