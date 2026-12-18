# Round 7 review

Slots 15, 42 and 57 replace three SOL entries. All 64 IDs, tiers, feed assignments and payout rates are unchanged. Comparing the generated Rust catalog with HEAD after stripping line comments yielded identical bytes.

| Slot | Composited portrait | Collection | Review |
|---|---|---|---|
| 13 | [Litecoin Diet Soda](../art/logo-composited/creature-13-litecoin-diet-soda.png) | [Toy](turntables/13.png) | The sad silver can takes the foreground. The rival is cropped in the portrait and fully modelled behind the 3D can. |
| 15 | [Mertpoh](../art/logo-composited/creature-15-mertpoh.png) | [Toy](turntables/15.png) | The reply bot taps four phones while two buzz in its clamps. Reply bubbles alternate above the server rack. |
| 39 | [Solana Lasagna Lambo](../art/logo-composited/creature-39-solana-lasagna-lambo.png) | [Toy](turntables/39.png) | The new body has five ruffled sheets, red filling, a noodle spoiler and a basil garnish. The cheese stretches over spinning wheels. The original portrait stays. |
| 42 | [Anatoly Toyakovenko](../art/logo-composited/creature-42-anatoly-toyakovenko.png) | [Toy](turntables/42.png) | The relay bot runs on a fibre cable. The Collection watch reads 400 ms. The portrait and playfield use an analogue dial. |
| 57 | [MagicBlock Poof Cube](../art/logo-composited/creature-57-magicblock-poof-cube.png) | [Toy](turntables/57.png) | Two translucent miniatures emerge, orbit and collapse into the wizard. The still captures the widest point. |
| 64 | [SOL Number Go Up God](../art/logo-composited/creature-64-sol-number-go-up-god.png) | [Toy](turntables/64.png) | The sweating calf has a spotted coat, cream horns and pink muzzle. Its hooves follow the pump handle. |

Both founder caricatures generated successfully. Slots 15 and 42 use original robots for animation because no source images of the public figures were supplied for animation.

## Checks

All 64 Collection stills came from headless Chromium. The six changed rows were inspected side by side. All 64 badges passed the nine-point visibility check on the source playfield geometry and the Collection sculpts. The separate [playfield comparison](round7-lod.png) shows near, medium and distant meshes enlarged to the same size. Small parts such as the calf, watch and ghost faces lose detail at 240 triangles. The robots and car have protected lenses after the first reduction pass removed the reply bot's eyes.

| 64 toys at 1024 × 1024 | Triangle cap per toy | Draws | FPS |
|---|---:|---:|---:|
| Near | 2,600 | 64 | 11.15 |
| Medium | 1,100 | 64 | 17.61 |
| Far | 240 | 64 | 33.20 |

[Raw benchmark](v8-round7.json) from headless Chromium with SwiftShader software rendering. The harness timed 48 frames after nine warmup frames per level, then exercised both mood branches. These measurements describe an isolated 64-toy grid. Device performance during a match was not measured. No browser console or page errors were recorded.

The production game build, 35 game tests, backend TypeScript check and five backend tests passed. No deployment or commit was made.
