## Round 14 complete

The first Practice run now teaches the heist loop through play. The recorded runner earned Wen, stole a creature and escaped the first Crash within 35 seconds.

[Full report](qa/round14/REPORT.md) · [Before/after screenshots](qa/round14/SCREENS.md) · [Two-minute Practice recording](qa/round14/practice/index.html)

| Area | Result | Main files |
|---|---|---|
| First minute | Skippable guidance, scripted Practice Crash, safe reload | `game/guide.ts`, `game/tick.ts`, `save.ts` |
| Camera | Collision-aware spring arm and building cutaways | `render/boom.ts`, `render/view.ts` |
| Bots | Progress-based pacing, fairer targets, home-only locks | `game/bots.ts`, `backend/server/src/bots.ts` |
| HUD | Shared visual language, clearer timers, phone HUD at 12.8% of screen height | `ui/hud.ts`, `online/ui.ts`, `ui/round14.css` |
| Results | Personal result, podium, standings and visible replay buttons | `online/ui.ts` |
| Guidance | Route-aware arrows and better-value pickup selection | `game/guide.ts`, `online/rules.ts` |
| Rewards | Five distinct celebration and audio treatments | `audio.ts`, `ui/moments.ts` |
| Economy | Revised leverage risk, Bench suggestions and purchase explanations | `game/economy.ts`, `online/home.ts` |
| Mobile | Shared Settings, touch instructions and larger targets | `ui/preferences.ts`, `ui/panels.ts` |
| Remaining fixes | Retry, wallet handoff, Collection, leaderboard and market copy | `opening.ts`, `online/index.ts`, `online/network.ts` |

### Live evidence

Hosted **room 76** settled by Magic Action. The guest finished eighth with **570 points, three deliveries and one steal**.

[Desktop HUD](qa/round14/hosted/1440-hud.jpg) · [Phone HUD](qa/round14/hosted/390-hud.jpg) · [Desktop results](qa/round14/hosted/1440-results.jpg) · [Phone results](qa/round14/hosted/390-results.jpg) · [Room receipt](qa/round14/room76.json)

Practice pacing measurements across three seeds showed the following median leading-bot scores after five minutes.

| Player | Before | After |
|---|---:|---:|
| Idle | 3,206 | 1,093 |
| Auto | 3,795 | 2,080 |

### Checks

- Game TypeScript, production build and **46/46 tests passed**.
- Backend TypeScript and **23/23 tests passed**.
- No console or script errors in the completed Practice and hosted runs.
- All started test sessions stopped. Nothing deployed or committed.

### Honest gaps

The hosted server still uses its existing bots. The new server pacing needs your deployment before a live comparison. The online wave schedule remains authoritative.

The Practice recording uses Auto, so human first-time comprehension remains unverified. Several earlier Chromium capture attempts exited unexpectedly before successful reruns. The final minor online refinements passed automated checks but haven't had another hosted match. All limitations are documented in the [report](qa/round14/REPORT.md).