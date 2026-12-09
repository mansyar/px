# Forest Shrine — Design Note

## Subject

A small stone shrine in a forest clearing: a stepped slate roof over a stone
back wall with a dark doorway, flanked by pale wooden posts and a beam, a
rope with tassels hung on the wall, and a stone lantern glowing in the left
foreground. Tree canopies frame both top corners; a grass band and pale
earth with stepping stones fill the foreground.

**Hero part:** `stone`

## Light

Top-left, matching the project style (`default_light: top-left`). The bevel
light pass shades the lower and right edges of each part and lifts the top
and left edges, so the pale left roof slope reads as the lit side and the
right slope falls darker.

## Value plan

- `stone` (hero, value 4): mid-dark grey mass of the wall, platform, and
  lantern — the largest single shape after the ground, anchoring the shrine.
- `roof_left` / `roof_right` (value 3): pale slate, lighter on the lit left
  half, darker on the right, forming the brightest band in the scene.
- `beam` / `post` (value 3): warm dark beam against pale weathered posts,
  supporting the roof visibly.
- `grass` / `ground` / `rope` / `flame` (value 2): dark grass band and
  canopies, pale earth foreground, tan rope detail, and the small bright
  lantern flame as a single accent.

## Edge treatment

Silhouette edges get a dark outline (`outline`) around the whole landscape;
material and detail edges stay `none`, letting the bevel light pass separate
the parts by value instead.

## Facing

Front-facing elevation, slightly theatrical: the shrine is centred and
viewed straight on, with the lantern and trees as foreground framing.
Anchors: `shrine_door` in the dark doorway, `lantern_core` in the flame
window, `ridge_top` at the roof ridge.

## Self-assessment

The shrine reads clearly at a glance: stepped roof, dark doorway, and the
glowing lantern carry the subject. The grass band separates the pale ground
from the stone platform, and the stepping stones lead the eye in. Main risk:
the flat rectilinear shapes are simple — the bevel shading and outline do
most of the modelling work.
