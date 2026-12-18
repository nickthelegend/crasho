# CRASHO roster v8 · visual review

| IDs | Final portraits | Portrait and Collection render |
|---|---|---|
| 01–16 | [Sheet 1](v8-sheet-1.jpg) | [Pairs 1](v8-3d-1.jpg) |
| 17–32 | [Sheet 2](v8-sheet-2.jpg) | [Pairs 2](v8-3d-2.jpg) |
| 33–48 | [Sheet 3](v8-sheet-3.jpg) | [Pairs 3](v8-3d-3.jpg) |
| 49–64 | [Sheet 4](v8-sheet-4.jpg) | [Pairs 4](v8-3d-4.jpg) |

[Collection screen](v8-collection.png) · [64 turntable stills](turntables/) · [Generation prompts](../art/logo/prompts.md) · [Measured medallions](../art/logo/README.md)

## What changed

The [final roster](FINAL-ROSTER.md) supplied the 64 IDs, names, visual directions and lines. The 47 replacements include the two art changes for Count Ethcula and XRP Case-Closed Kraken. All 17 retained portrait sources match the prior files byte for byte, including #26. Each ID has a transparent 1024 × 1024 source, a composited PNG and a game WebP. The disc positions use circular edge measurements on the full canvas. Transparent coin glyphs with low contrast get a light or dark backing inside the rim.

The game and SDK retain their respective rate schedules. Checked the pre-change practice rates, SDK rates, coin indices, symbols, tier assignments and feeds. Stripping line comments from the Rust catalog gives byte-identical program content.

The [cast table](../CHARACTERS.md) records the movement choices. The verdict did not specify separate pump and dump choreography, so these interpretations follow the gags and the examples in the brief. Each sculpt bakes the parts, pivots and local movement vectors into one geometry. The instance carries the ID, time offset and price mood. The turntable uses denser curves and clearcoat. The playfield protects the coin face during simplification and limits each standard toy to 2,600 / 1,100 / 240 triangles.

## 64-toy performance

Headless Chromium, Playwright, SwiftShader WebGL, 1024 × 1024 canvas. The same orthographic grid shows one animated instance of every ID. Each detail level gets nine warm-up frames and 48 measured frames. The reported rate is measured wall-clock throughput. Screenshots and mood checks run outside the timed loop. Both runs used the same practice replay harness with automatic title flythrough disabled. The baseline used the six renderer modules from revision 4828421. The old distance pass submitted almost the entire near mesh at both lower detail settings.

| Distance | Before fps | After fps | Before triangles | After triangles | Draws before / after |
|---|---:|---:|---:|---:|---:|
| [Near](v8-lod-0.png) | 10.64 | 11.78 | 212,806 | 159,303 | 64 / 64 |
| [Medium](v8-lod-1.png) | 10.86 | 17.53 | 212,803 | 70,092 | 64 / 64 |
| [Far](v8-lod-2.png) | 10.74 | 33.25 | 212,803 | 15,184 | 64 / 64 |

[Before measurements](v8-before.json) · [After measurements](v8-after.json)

These are single-run software-renderer measurements. Hardware frame rates, whole-match load and sustained mobile performance remain unmeasured.

## QA and limitations

- The browser test opened the actual practice Collection and stepped through all 64 detail cards. The replay session marked every ID discovered to expose the four Insider models and exercised a carry pose. The captures use the turntable's own renderer. All 64 PNGs have transparent margins on every edge.
- Nine front-facing rays per medallion checked the centre and eight points inside the rim on both source and close-up geometry. The review corrected overlaps including the beanie ribs, piggy bank, silver tube and goat skis. It also removed a duplicate face from the lasagna car and adjusted framing on the orbiting pizzas. Ray checks cover resting geometry. Props can still cross a badge during animation or from a side view.
- Both price directions rendered in the browser. No page or console errors in the final runs. No live devnet match was run for this art pass.
- The toys simplify the portrait materials and silhouettes. The rug's embroidery, hamster pump, fryer basket and coat details lose definition at long range. The jar and panda use tinted transparency. The printed sign jokes use symbols to keep the source art text-free.
- Game build passed, 35 game tests passed, backend TypeScript passed and 5 backend tests passed. Vite warned about the shared toys chunk at 1.21 MB minified, 348 KB gzip.
- To repeat the current run, start Vite in game/ with `npm run dev -- --host 127.0.0.1 --port 4185`. In another terminal in game/ run `node tests/roster.mjs after`, `node tests/roster.mjs inspect`, `node scripts/roster-sheets.mjs` and `node scripts/roster-sheets.mjs pairs`. The inspect pass also raycasts the denser turntable sculpts.
