# Round 8 · Starting-gate performance

Desktop Auto improved **78.8%** in this sample. The phone viewport ran at essentially the same speed and retained its full-size buffer.

| Chromium viewport | Before | After | p95 interval, before → after | Frames / elapsed seconds |
|---|---:|---:|---:|---|
| 1440 × 900 | 19.46 fps | **34.80 fps** | 56.5 → 48.5 ms | 117 / 6.013 → 209 / 6.006 |
| 390 × 844 | 52.64 fps | **53.83 fps** | 23.9 → 23.6 ms | 316 / 6.003 → 324 / 6.019 |

[Before data](before.json) · [After data](after.json) · Desktop [before](before-desktop.png) and [after](after-desktop.png) · Phone [before](before-phone.png) and [after](after-phone.png)

The phone captures retain the same framing, joystick, action button, ticker and navigation. A separate [moving phone check](after-phone-moving.png) used the Auto control for 12.5 seconds. No page or WebGL errors surfaced in that check.

## What changed

- Desktop Auto and Low skip 4× multisampling. Desktop High at startup keeps it. The WebGL context fixes this setting until reload. Fine diagonal edges look more jagged on desktop Auto. The drawing buffer ended at 921 × 576 in both runs. The HUD stays at viewport resolution. Phone stayed at 390 × 844 with zero multisamples.
- Low skips the shadow pass. Desktop contexts created outside High use a 768² shadow map when shadows are active, down from 1024². Both timed runs had already dropped the shadow pass by the time of the GL count.
- Static street sections keep shared vertices and use a merged index range for the visible stretch. Instances skip matrix uploads when visibility is unchanged. The online arena also instances its 94 street bases by tier and 26 refuge decks by side. It culls toys before constructing them.
- Reused vectors, colours, temporary meshes, frustum and sorting storage reduce allocations. Only visible drops enter the practice sort. Desktop world labels update at most 30 times per second in normal play. Phone labels retain their original cadence. Distant boards defer canvas updates. Online labels skip redundant DOM writes.

## How to read the profile

The [runner](../../game/tests/round8-perf.mjs) uses the [round two timing method](../REPORT.md), with a fresh headless Chromium process per viewport, ANGLE/SwiftShader, DPR 1, default Auto quality, seven bots and seed 20261218. It opens practice directly with live feeds, waits 1.8 seconds from the ticker, then counts animation frames for six wall-clock seconds. No simulated clock or scripted movement enters the sample. The earlier 17.91 fps result is historical. This comparison was measured again in the same checkout after the sculpt work, before and after the renderer changes.

The runner takes a screenshot after timing and counts GL work for ten more frames. Desktop averaged **67 → 74 calls** and **93,690 → 97,121 triangles**. Phone averaged **52 → 52 calls** and **76,517 → 67,732 triangles**. Moving bots and visible toys differ at capture time. The desktop gain is consistent with lower raster cost, despite more submitted geometry in that sample. The timings do not isolate each change or measure online frame rate.

From `game/`, serve Vite on 127.0.0.1 port 4185 and run `node tests/round8-perf.mjs check` for a new pair. A short opening sample does not establish sustained 60 fps or performance on physical phones or laptop GPUs.
