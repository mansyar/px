# Ember Slime — Design Note

## Subject

A small teal slime sprite carrying a bright ember flame: a flame crest on its
head and a glowing ember core in its belly. Three frames loop a squash-and-
stretch bob (neutral, squash, stretch) driven by the crest and core.

**Hero part:** `flame`

## Light

Top-left, matching the project style (`default_light: top-left`). The bevel
light pass puts the highlight on the top and left edges and the shadow on the
bottom and right; the crest tip and core stay the brightest accents.

## Value plan

- `flame` (hero, value 4): the brightest shape on the sprite — pale yellow
  t0 core inside orange t2, so the eye lands on the crest and belly ember
  first.
- `body` (value 3): deep teal t2 mass supporting the flame, with a bright
  t0/t1 sheen on the upper left and t3 shading along the base.

## Edge treatment

Silhouette edges get a dark outline (`outline`) around the whole sprite;
material and detail edges stay `none` so the small frame-0 shapes read
cleanly at 24×24.

## Facing

Front-facing, symmetric apart from the upper-left sheen. Anchors:
`base_pivot` at the bottom centre for squash placement, `core_pivot` in the
belly ember, `crest_top` at the flame tip.

## Self-assessment

Silhouette reads as a slime at thumbnail size; the flame crest plus core
carries the "ember" idea without extra props. The squash frame widens the
base and drops the crest, the stretch frame narrows the body and raises it,
so the loop reads as a bounce. Main risk: at 24×24 the face (t4 eyes and
mouth) is subtle against the dark body tones.
