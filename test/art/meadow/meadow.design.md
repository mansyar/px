# meadow — 64×64 explicit tilemap

**Profile** medium (64 px). **Parts** 5. **Materials** 5 (dirt, flower, grass, stone,
wood). **Light** none declared; flat matte tiles with speckle shading. **Tilemap**
explicit `tiles`, 16×16 tiles, 4×4 grid.

## Silhouette intent

A meadow patch seen from above: mostly grass, a dirt path wandering through it and a
stone cluster in the corner, with one autumn tree and scattered flower patches drawn
above the tile layer. At 1× the diagonal dirt path and the tree canopy are the shapes
that identify it; the repeated grass tile is the ground everything else stands on.

## Materials and gloss

Each palette family is one `{"derive": {"base": ..., "stops": 5}}` base colour.

| part | material | hex base | gloss |
| --- | --- | --- | --- |
| `grass` | `grass` | `#2c5c1a` | matte |
| `dirt` | `dirt` | `#54351e` | matte |
| `stone` | `stone` | `#9aa3ad` | matte |
| `tree` | `wood` | `#54381f` | matte |
| `flowers` | `flower` | `#8e2450` | matte |

Value ladder: stone is the only light tile, grass sits mid-dark, and dirt, wood and
flower are the three dark tones the overlay and path read against.

## Explicit tilemap

Tileset `["grass", "dirt", "stone"]`; indices in the grid name that tileset.

```text
row 0:  grass  dirt   stone  grass
row 1:  grass  grass  dirt   grass
row 2:  grass  dirt   dirt   grass
row 3:  grass  grass  stone  stone
```

Each tileset part owns a tight 16×16 prototype painted in the base layer at its
identity cell in row 0: `grass` at (0, 0), `dirt` at (16, 0), `stone` at (32, 0).
Prototypes are a flat fill with ≥2 px speckle clusters; every other cell is a stamp
of one of the three prototypes. The overlay layer draws the tree and flower clusters
above the stamped tiles and paints nothing inside the three prototype rectangles, so
no cut sprite gains a transparent hole.

## Anchors

- `tree_top` (56, 13) — top of the tree canopy; sway or leaf-fall emitter.
- `path_start` (24, 8) — centre of the dirt cell at (1, 0), where the path enters.
- `flower_patch` (6, 38) — first flower cluster on the grass at (0, 2).

## Findings

`--strict` clean. Info only: 24 `BANDING`, 1 `CLUSTER_THIN` (a grass speckle the
canopy clips to one pixel). The banding is the repeated tile rows, which is the
medium the asset exists to exercise.

## Known weaknesses

The three tiles repeat on a strict 16 px rhythm, so the meadow reads as a patchwork
quilt at a glance. The tree canopy is stacked rectangles with no round silhouette;
it reads as a small brown board on a post more than a tree. Flower clusters are
3 px marks that nearly vanish at 1×.
