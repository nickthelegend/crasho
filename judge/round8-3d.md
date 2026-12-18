# Round 8 · Collection review

All 64 Collection canvases were captured and compared against the shipped WebP portraits selected by cast ID and slug. The 55 unchanged pictures reproduced byte for byte. Each card shows the portrait on the left and its Three.js model on the right.

[01–16](r8-3d-sheet-1.jpg) · [17–32](r8-3d-sheet-2.jpg) · [33–48](r8-3d-sheet-3.jpg) · [49–64](r8-3d-sheet-4.jpg)

| Toy | What changed |
|---|---|
| [08 · Cardano Roadmap Snail](turntables/08.png) | Raised the eyes and narrowed the low spectacles. Separated the smile from the bridge of the glasses. |
| [15 · Mertpooh](turntables/15.png) | Moved the phone into the outside paw, widened the belly, cleared the shirt badge and lifted the clay pot into the crook of the other arm. Added a visible pool and run of mint honey. Rounded the heavy lids and exposed the pupils. |
| [42 · Toly Bot](turntables/42.png) | Moved the beard off the display, exposed the key loops beyond the shoulder and kept the red bulb full size. Lowered the boots toward the cable and shortened the stride so the legs stay below the torso. |
| [45 · Nvidia Chipmunk](turntables/45.png) | Filled the narrow join under the cheeks and brought the forepaws in around the device. |
| [49 · Doge Moon Rover](turntables/49.png) | Added a chassis and axles between the legs and wheels. The raised wheel remains part of the gag. |
| [54 · Gold Goose Reserve](turntables/54.png) | Extended both legs into the body, closing the gap over the left foot. |
| [55 · BTC Halving Hamburger](turntables/55.png) | Replaced two round mouths with a smile that separates at the bun seam. Added brows and highlights. |
| [57 · MagicBlock Poof Cube](turntables/57.png) | Seated the crown and black ribbon on the same tilt as the brim. Ghost pupils now follow the copy cue throughout its orbit and disappearance. |
| [64 · The Tolyscar](turntables/64.png) | Replaced the tiny disconnected head with a larger faceted dome, neck, beard and expression. Split the legs, connected the plinth, separated the chest bars and formed a waving hand, folded feathers and floating crown. |

The [measured grid](r8-lod.json) stayed at 64 draws per level with every model within 2,600 / 1,100 / 240 triangles. Protecting only the small playfield pupils on 15 and 42 preserves the body at distance. Tiny props and thin limbs still simplify heavily at the far level. The nine-point decal rays passed on all 64 source meshes and again on the detailed Collection sculpts. These rays test a frontal view, not every animated angle.

From game/ run the dev server on 127.0.0.1 port 4185, then run `GAME_URL=http://127.0.0.1:4185/ node tests/roster.mjs` and `node scripts/roster-sheets.mjs pairs`. The existing harness also writes historical v8 filenames. The new measurement was saved separately and those historical outputs were preserved.
