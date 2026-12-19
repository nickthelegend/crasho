## Round 15 complete

The live market is back on screen in Practice and online, with the Round 14 guide and HUD layout preserved.

- **Desktop** — clickable live ticker, pad coins first, real logos, coloured one-minute moves and market-closed labels.
- **Phone** — compact price pill rotating through pad coins every four seconds.
- **Restored controls** — rank, Airdrop, Collection, Pawn Shop or Prices, compass, Auto and sound.
- **Onboarding** — restored controls appear immediately after completion or Skip, and on returning runs.

### Phone HUD measurements

| Mode | Height | Screen usage |
|---|---:|---:|
| Practice | 110 px | 13.03% |
| Online | 110 px | 13.03% |

Both pass the 15% limit at 390 × 844.

### Live proof

Hosted room **78** successfully matched. After placing a creature, ADA moved to the front of the ticker at $0.1354, with a +0.07% one-minute move.

[Before/after comparison](qa/round15/SCREENS.md) · [Practice desktop](qa/round15/after/1440-practice-minute.jpg) · [Practice phone](qa/round15/after/390-skip.jpg) · [Online desktop](qa/round15/after/1440-online-minute.jpg) · [Online phone](qa/round15/after/390-online-pad.jpg)

### Checks

- TypeScript passed.
- **48/48 tests passed**, including ticker priority and rotation.
- Production build passed.
- No console errors in completed captures.

The hosted test ended after placement and HUD verification. Phone measurements used Chromium emulation. Two earlier browser capture attempts exited unexpectedly and were successfully repeated.

All started processes stopped. Nothing committed or deployed.