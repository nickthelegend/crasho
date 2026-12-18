Round 8 complete. [Full QA report](qa/round8/REPORT.md). Everything is uncommitted, and all servers and browsers have been stopped.

## Part A — 3D QA

Reviewed all 64 portrait/model pairs. Improved **#08, #15, #42, #45, #49, #54, #55, #57 and #64**. All models passed the triangle budgets and frontal badge checks.

[Contact sheet 1](judge/r8-3d-sheet-1.jpg) · [2](judge/r8-3d-sheet-2.jpg) · [3](judge/r8-3d-sheet-3.jpg) · [4](judge/r8-3d-sheet-4.jpg) · [Per-model fixes](judge/round8-3d.md)

**Files for commit A**
- `game/src/render/toys.ts`
- `game/scripts/roster-sheets.mjs`
- `judge/turntables/{08,15,42,45,49,54,55,57,64}.png`
- `judge/r8-3d-sheet-*.jpg`, `judge/r8-lod.json`, `judge/round8-3d.md`

## Part B — Online robustness

Implemented bounded matchmaking retries, verified progress steps, attempt counters, readable errors, Retry and seat-preserving reconnects.

**Both live devnet matches settled by Magic Action.**

- [Room 41](qa/round8/solo-results.png) recovered automatically from an earlier failed opening.
- [Room 43](qa/round8/drop-results.png) survived a 5.01-second outage, restored all 17 subscriptions and resumed signed movement in the same seat without requeueing.

**Gap:** Room 42 failed before play and required the existing host recovery command after automatic recovery failed. The subsequent mid-match reconnect was fully automatic. PvP and wallet extensions remain untested.

**Files for commit B**
- `backend/sdk/src/index.ts`
- `game/src/online/{index,match,network,retry,snapshot,ui}.ts`
- `game/src/online/online.css`
- `game/tests/{retry.test.ts,round8-online.mjs}`
- `qa/round8/{solo*,drop*,offline*}`

## Part C — Desktop performance

| Viewport | Before | After |
|---|---:|---:|
| Desktop 1440×900 | 19.46 fps | **34.80 fps** |
| Phone 390×844 | 52.64 fps | **53.83 fps** |

Desktop improved **78.8%** against the freshly measured baseline. Phone layout and controls remained intact.

Desktop Auto has rougher diagonal edges with multisampling disabled. Software rendering remains below 60 fps, and physical-device performance is unverified.

[Performance report and screenshots](qa/round8/perf.md)

**Files for commit C**
- `game/src/render/{district,kit,town,view}.ts`
- `game/src/online/arena.ts`
- `game/tests/{street.test.ts,round8-perf.mjs}`
- `qa/round8/{before*,after*,perf.md,REPORT.md}`

## Final verification

- Game build passed. **40/40 tests passed.**
- Backend TypeScript passed. **5/5 tests passed.**
- No deployment or commits. Protected source and artwork files were untouched.