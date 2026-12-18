## Round 9 complete

Mertpooh is now the face of CRASHO. The Crash Bear, surfer artwork and 3D rider have been removed. The lava wave remains intact.

- [Brand assets](game/public/brand/) — approved logo, wordmark, icon, Apple icon and four favicons.
- [Opening](game/src/opening.ts), [animation](game/src/opening.css) and [logo layers](game/src/brand.ts) — rising green letters, falling red letters, lava splash, Mertpooh’s peek, blink and phone buzz.
- Updated loader, practice HUD, online siren and [title test](game/tests/title5.mjs).

### Screenshots

| Moment | Desktop | Phone |
|---|---|---|
| Slam-in | [1440×900](qa/round9/slam-in-1440.png) | [390×844](qa/round9/slam-in-390.png) |
| Mertpooh peek | [Desktop](qa/round9/peek-1440.png) | [Phone](qa/round9/peek-390.png) |
| Idle | [Desktop](qa/round9/idle-1440.png) | [Phone](qa/round9/idle-390.png) |
| Attract wave | [Desktop](qa/round9/attract-1440.png) | [Phone](qa/round9/attract-390.png) |

[Loading screen](qa/round9/loading-1440.png) · [Blink](qa/round9/blink-1440.png) · [Phone buzz](qa/round9/buzz-1440.png) · [Reduced motion at 375 px](qa/round9/reduced-375.png)

### Verification

- Production build passed. **40/40 tests passed.**
- No browser console errors. Practice transition verified.
- No overflow at 375 px.
- All started processes stopped. No backend or art edits, deployment or commit.

**Honest gap:** Headless Chromium’s software renderer measured 49.6 fps desktop and 57.5 fps mobile during the entrance, falling to 28.1 and 52.9 fps during the animated 3D scene. The 60 fps hardware target remains unverified. [Measurements](qa/round9/brand.json)

The server was offline during screenshots, so the live strip correctly reports that state.