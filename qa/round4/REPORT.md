# CRASHO · Round 4 playtest

18 December 2026 · Solana devnet · MagicBlock rollup · Solo vs 7 bots · Headless Chromium

**Practice passed the three-floor playthrough. Devnet confirmed ground-floor placement and Crash survival. Online upper floors, arbitrary spot selection and settlement remain unverified.** The new rooms returned the previous account layout and no matchmaker settlement receipt.

## Screenshots

| Feature | Desktop, 1440 × 900 | Phone, 390 × 844 |
| --- | --- | --- |
| Devnet scaffold and price | [View home](final/scaffold.png) · [Shop](final/build-unavailable.png) | [View home](mobile/scaffold.png) |
| Devnet street and placement | [Carrying Octo Leverage](final/epic.png) · [Choose spot 1](final/choose-0.png) | [On the green candle](mobile/green-candle.png) |
| Five-second warning | [From home](final/warning.png) | [Mid-street](mobile/warning.png) |
| Bear candles | [From home](final/wave-3.png) | [Surge](mobile/wave-2.png) · [Peak](mobile/wave-3.png) |
| Results, settlement timed out | [Room 13](final/results.png) | [Room 14](mobile/results.png) |
| Practice home | [Scaffolding](practice/scaffolding.png) · [Construction](practice/pop-2.png) · [Floor 2](practice/floor-2.png) · [Floor 3](practice/floor-3.png) | [Completed home](practice/top-phone.png) |
| Practice top floor | [Pick spot 11](practice/choose-top.png) · [Placed](practice/spot-11.png) · [After climbing](practice/top-pad.png) | [Spot 11 occupied](practice/top-phone.png) |

## What happened on devnet

The supplied server ran on port 8787. The browser signed with a guest and used the matchmaker and sponsored session. A separate Node SDK client read accounts over RPC and queried signature statuses. No balances, oracle values, rooms or receipts were injected.

The [program account](https://explorer.solana.com/address/CF654PLXwqzcDguVL7gyVe3DzZgssiseyNvqr6KURQeN?cluster=devnet) reported deployment slot 534361803. At slot 534379261, [all five new rooms](deployment.txt) had 4,256 bytes with eight pads per base. All 40 avatars had 115 bytes. The checked-in IDL expects a 5,280-byte room and 119-byte avatars. Room 10 reached seeded state but the original SDK decoder read past the end of the account. See the [first host response](initial.json).

The SDK now selects an eight-pad decoder only for the exact old room size. The 115-byte avatar reader remains in place. The client identifies earlier rooms, limits selection to first free and disables the floor transaction there. A legacy kind-2 purchase would add an individual pad. The current layout uses the SDK floor costs, spot argument, hold lengths and capacity. No server or program files changed.

| Room | Solana devnet account | Verified evidence |
| --- | --- | --- |
| 10 | [FY3eYkycFHe8ggEVVm2eRK2KyCfm6fAgXHEv5iLyZ7Z4](https://explorer.solana.com/address/FY3eYkycFHe8ggEVVm2eRK2KyCfm6fAgXHEv5iLyZ7Z4?cluster=devnet) | [Initial decoder failure](initial/bots-evidence.json) |
| 11 | [5wuofzfJ9zjWAAhwRxSwqoNYWomxbeFCLPQrK6zrArJd](https://explorer.solana.com/address/5wuofzfJ9zjWAAhwRxSwqoNYWomxbeFCLPQrK6zrArJd?cluster=devnet) | [Desktop account reads](desktop/bots-evidence.json) · [Receipts](desktop/receipts.json) |
| 12 | [A13duymcL5XzUf18EJuPmfvSZc3Vrv8vtBC1k4caeeqS](https://explorer.solana.com/address/A13duymcL5XzUf18EJuPmfvSZc3Vrv8vtBC1k4caeeqS?cluster=devnet) | [First mobile run](phone/bots-evidence.json) · [Receipts](phone/receipts.json) |
| 13 | [FLBiE6zaKeQM5WzGcnkXbeT1wMVSCVip16YEjLngnB8t](https://explorer.solana.com/address/FLBiE6zaKeQM5WzGcnkXbeT1wMVSCVip16YEjLngnB8t?cluster=devnet) | [Desktop retest](final/bots-evidence.json) · [Receipts](final/receipts.json) |
| 14 | [6JcEP8zrU4sS1PXCwNYwen9RKkrP8W95LcyMvb5KE3ry](https://explorer.solana.com/address/6JcEP8zrU4sS1PXCwNYwen9RKkrP8W95LcyMvb5KE3ry?cluster=devnet) | [Phone retest](mobile/bots-evidence.json) · [Receipts](mobile/receipts.json) |

- Room 11 had creature 37, Sold The Airdrop Penguin, at seat 0, pad index 0, tick 68. A later rollup read showed 5,200 Wen earned.
- In room 13 I picked spot 1. An independent read at tick 71 found Octo Leverage, creature 28, in seat 0, pad index 0. The later read showed 3,200 Wen earned and 8,320 Wen net worth. Either desktop run earned enough for both floors. Index 0 was also first free, so this does not establish that the deployed program honored the index argument.
- Room 14 reached the center green candle at (0, 41) dm. The avatar reported high before the warning and near the bell, with one Crash and zero respawns. The normal wave peaked in Orange. This candle was above that peak, so this run could not establish survival inside the submerged area. The phone playthrough focused on climbing and viewing the surge. The desktop playthrough covered grab, placement and lock.
- The [matchmaker](matchmaker.json) reported a 90-second timeout waiting for each played room to return to Solana. The host logged an end-room simulation rejection in earlier runs. Subsequent reads still saw live on the rollup and seeded on L1. No `over` arrived. The live test's settlement assertion failed. Results stayed provisional, with no Magic Action claim. No settled screenshot exists.

### Confirmed signatures

The room 13 [sponsored session](https://explorer.solana.com/tx/YcvRsh94wGWNeZR9P59cojq9nedkKiSGskJsAXXTwFjgKtZCoHRjnz5sh4RGmZhY7oAMzL6jSWWyc6g9NUdWmTK?cluster=devnet) finalized on Solana devnet. The following are **MagicBlock rollup transactions**. Each sampled status returned finalized with no transaction error. The receipt files include the remaining sampled signatures and slots.

| Room | Action | Rollup slot | Signature |
| --- | --- | --- | --- |
| 11 | Place | 1082827053 | `5dTjnWn6NEYZK4y9qGYapWy4yfpy1vrNSi89xVjG36YKrgoQFwAYgbEdLKVuoDShcJqY2cU4kPwMBgmjWS7faFJt` |
| 13 | Grab | 1082858599 | `BTmMjVJpiiBj5x6xEviRnrDquDfkY2jHLQaCqFP58ywAF9gXxa4JTzJg3CNjseYHPzY9Pw6BvW1nL2PEr5fPCQw` |
| 13 | Place | 1082860355 | `rmvAWrUBPm6GWWUPNWv6H9HxC6dy7LF3pyXxGyaVAJ8RDo45QJeGuiMo6B9SiZRZyyhxJB8LJXAoKWxz7tjkNuK` |
| 13 | Diamond Lock | 1082860427 | `evAxba9LkKvkP7v9DRNNA9joZPg2myCRovz6Nh3eQmtKxqgnvrs8cdto15qHAvq8ahrHDdxKsCuozEozk7Zck3G` |
| 14 | Step | 1082872551 | `63zQdJHCJmzPC72fDcmmtLVQSxkimv1Wt5frrMTr1w1a7TdVaCTX9AGxvcAGQk72SxMxuNSsHgvXvRSpUHPehZWn` |

## Practice and prices

[Practice replay evidence](practice/run.json) records keyboard movement, the grab, both purchases and the climb. Playwright advanced real simulation ticks with the existing development replay controls. The starter produced the Wen. The bank held 1,184.53 before the 800 purchase and 1,379.73 before the 1,280 purchase. The picker placed creature 8 on index 10. The runner climbed to 7.4 m and reached Inspect. The phone home capture resized that same Practice session. Tests also cover 90, 135 and 180 consecutive hold ticks, stair entry, capacity, purchase limits and Crash timing.

For room 13 the two independent SOL oracle reads returned 5532855701 and 5532866060 with exponent 8. The room's 5532856311 is 55.32856311 USD, displayed as **$55.33**. Room 14 returned 5525974305 on both reads and in the room, displayed as **$55.26**. Full and Partial tag offsets and sub-dollar precision are covered by tests. The time-controlled Practice replay had no live feed.

## Performance and limits

Measured animation-frame intervals from live HUD to results, including screenshots. Chromium used ANGLE SwiftShader software WebGL on the same host for both viewports. These are browser measurements, not physical phone or MacBook GPU benchmarks.

| Room | Viewport | Average fps | Notes |
| --- | --- | ---: | --- |
| 11 | 1440 × 900 | 23.4 | Two resource 404s during a concurrent rebuild. The precise resources were not captured. |
| 12 | 390 × 844 | 47.1 | Stopped near the rim. The runner left the high circle before the bell. |
| 13 | 1440 × 900 | 19.0 | 1,152 frames over 60.66 seconds. Clearer horizon. No console or page errors. |
| 14 | 390 × 844 | 54.5 | 3,316 frames over 60.83 seconds. Centered on the candle. No console or page errors. |

Desktop software rendering is below the 60 fps target. No live Mega Crash occurred. The current client's upper-floor instructions, increased online hold times and the two avatar release groups still need a room on the upgraded deployment. The final Practice replay reported no console or page errors. The final price, construction and Practice timing edits were checked locally after the online sessions.

The game build passed with Vite's large-chunk warning. All 31 game tests passed. Backend TypeScript passed. The backend npm test command discovered zero tests. The matchmaker, Vite servers and test browsers were stopped.
