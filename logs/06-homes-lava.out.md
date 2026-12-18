Implemented Round 4, including three-floor homes, construction animations, selectable spots, slower upstairs Yoinks, bear-candle lava waves, green-candle shelters and corrected oracle price formatting.

**One devnet blocker remains.** All five newly opened rooms used the previous account layout. Real placement and Crash survival succeeded, but online floor purchases and settlement could not be verified. Practice passed the complete three-floor playthrough.

### Screenshots

- [Scaffolding and price](qa/round4/final/scaffold.png)
- [Completed three-floor home](qa/round4/practice/spot-11.png)
- [Top-floor placement](qa/round4/practice/choose-top.png)
- [Lava approaching from home](qa/round4/final/wave-3.png)
- [Green-candle survival on mobile](qa/round4/mobile/wave-3.png)
- [Actual results screen](qa/round4/final/results.png)

### Verification

| Check | Result |
|---|---|
| Production build | Passed |
| Game tests | 31/31 passed |
| Backend type-check | Passed |
| Final browser runs | Zero console errors |
| Desktop / mobile FPS | 19.0 / 54.5 with software WebGL |

All started processes were stopped.

**[Full QA report, real room IDs and verified transaction signatures](qa/round4/REPORT.md)**