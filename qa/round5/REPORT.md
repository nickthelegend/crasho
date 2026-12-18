# CRASHO · Round 5 devnet playtest

18 December 2026 · Solana devnet and MagicBlock · Headless Chromium

**Two five-minute rooms closed with Magic Action settlement.** The solo guest played through the bell and returned to a persistent Home. Two different guests joined one PvP room and saw each other move. The [server's final room records](settlement.json) list both rooms as closed and no reseed errors. No simulated balances, matches or prices were used for these tests.

## Opening

The new [transparent wordmark](../../art/brand/logo-source.png) retains the original CRASHO lettering. The Crash Bear rides in on a red candlestick and reappears as a 3D surfer during the wave. The [icon](../../art/brand/icon-source.png) supplies the favicons. [Prompts and exports](../../art/brand/README.md) are recorded alongside the art.

The loading, landing, title, warning, attract and drain frames below were recaptured for the Crash Bear with the matchmaker offline. The [latest browser checks](bear.json) cover 1440, 390 and reduced-motion 375 px widths. Reproduce them with `node tests/title5.mjs brand` in game/ against the production preview on port 4183. The [siren](bear-siren.png) and [wave-front silhouette](bear-wave.png) were captured in the local Practice replay using movement input and accelerated ticks. The exact call is captioned, with a lower synthesized voice. The prior devnet runs, in-match captures, menu screenshots and performance table below predate this mascot change. No new online match was started for the art pass.

| Frame | 1440 × 900 | 390 × 844 |
|---|---|---|
| Lava fill | [Loading](loading-1440.png) | [Loading](loading-390.png) |
| Drop and bounce | [Landing](landing-1440.png) | [Landing](landing-390.png) |
| Idle | [Title](title-1440.png) | [Title](title-390.png) |
| Crash Bear calls the wave | [Warning](warning-1440.png) | [Warning](warning-390.png) |
| Attract wave | [Surge](attract-1440.png) | [Surge](attract-390.png) |
| Retreat | [Drain](drain-1440.png) | [Drain](drain-390.png) |
| Menu | [Leaderboard](leaders-1440.png) | [Settings](settings-390.png) |
| Offline mode | [Practice](practice-1440.png) | [Practice](practice-390.png) |

The [375 px reduced-motion title](title-375.png) stays still. Document widths matched each viewport in [the layout measurements](bear.json). The last production smoke test opened the leaderboard, did the [dive](dive.png) to the PvP wallet picker, cancelled, launched Practice and ran forward.

## Solo · room 37

- Room [GvdjQPJuKKqygcMPKSEmLZLrT3VT9hLKTRQSrkVTgwrs](https://explorer.solana.com/address/GvdjQPJuKKqygcMPKSEmLZLrT3VT9hLKTRQSrkVTgwrs?cluster=devnet) ran 14:29:04–14:34:04 UTC. VRF seeding took 14.952 s. [Queue](queue-bots.png) · [Start](live-bots0.png)
- Seat 0 was [FnKeLnsgk5bYnvnoWcphYXkq64zZFB2bJjTZukZAmsxD](https://explorer.solana.com/address/FnKeLnsgk5bYnvnoWcphYXkq64zZFB2bJjTZukZAmsxD?cluster=devnet) with a [sponsored session](https://explorer.solana.com/tx/5QWAyN8o4iN929XQ3YGxjiWFrT2MiZef7Knec4vd46xtHXdsVJ5BCYNKdVh58gwfDpum3XiX62eewLqSpA5jednT?cluster=devnet). Home [hnNZaBx42JBJJ34dzJZfqCaRPe41wzJbipB8m6aqsVW](https://explorer.solana.com/address/hnNZaBx42JBJJ34dzJZfqCaRPe41wzJbipB8m6aqsVW?cluster=devnet).
- The guest claimed the VRF Airdrop, grabbed creature 9 and explicitly picked floor 1, spot 4. A separate Node SDK client read the delegated Home and confirmed zero-based pad **3** held creature **9**, placed at Unix second **1797604169**. See the full pad in [the browser and account evidence](bots-evidence.json). After settlement a second SDK read on Solana confirmed the same pad, 458 Wen banked and 3,927 Wen in the pile. [My Base after returning to the title](persistent-home.png) shows the saved inventory.
- The raid reached carried loot. The avatar read showed creature 8 with carryFrom 2, which encodes rival seat 1. The HUD showed −25% speed. Bots tagged the guest and reclaimed loot. A banked theft was not established. The guest collected 210 then 732 Wen and bought the 60 s lock. The account showed lock expiry 1797604279 and availability 1797604399, a 120 s cooldown after expiry.
- Medium and Slow sirens appeared. 100x Larry won with 3,925 points. The guest scored 400. The matchmaker sent `over` with `settledBy = magic action` before the green settlement text appeared.

| Step | Desktop | Phone |
|---|---|---|
| Home | [Scaffolds](home.png) | [Scaffolds](home-phone.png) |
| Pickup and placement | [Grab](grab.png) · [Pick a spot](choose.png) · [Placed](placed.png) | [Pick a spot](choose-phone.png) · [Placed](placed-phone.png) |
| Yoink | [Hold](hold.png) · [Carrying loot](loot.png) | [Carrying loot](loot-phone.png) |
| Diamond Lock | [Lock](lock.png) · [Base panel](shop.png) | [Lock](lock-phone.png) |
| Wave | [Siren](siren.png) · [Wave](wave.png) · [Green candle](green.png) | [Wave](wave-phone.png) · [Green candle](green-phone.png) |
| Settlement | [Results](results.png) | [Results](results-phone.png) |

The solo run resized one browser for paired captures. Results screenshots preserve the live run's net-worth ordering. After capture the standings were changed to points, deliveries, then seat, so the first row agrees with the winner. The season table now sorts by points too. The revised ranking has a unit test. The full live match was not rerun after those presentation changes.

## PvP · room 39

Room [9JufCJ83sqskSbBdFruiZVGm8aPj8TzsmiXTnRA5BQBU](https://explorer.solana.com/address/9JufCJ83sqskSbBdFruiZVGm8aPj8TzsmiXTnRA5BQBU?cluster=devnet) ran 14:30:01–14:35:01 UTC. VRF seeding took 13.785 s. Two independent browser profiles joined [the same queue](queue-pvp.png). Both sent signed steps. The positions below are the other runner as seen by each client, in decimetres. The clients left after verifying movement. The server later reported Magic Action settlement for the room.

| Guest | Remote position 1 | Remote position 2 | Remote position 3 |
|---|---|---|---|
| Desktop · seat 0 | [9, 677](pvp-0-0.png) | [18, 677](pvp-0-1.png) | [10, 677](pvp-0-2.png) |
| Phone · seat 1 | [0, 581](pvp-1-0.png) | [−10, 581](pvp-1-1.png) | [1, 581](pvp-1-2.png) |

- Seat 0 · [4kbn3tpQXwzxB9p5bwavY68DCwH6yGwZHRQkto2CSQjJ](https://explorer.solana.com/address/4kbn3tpQXwzxB9p5bwavY68DCwH6yGwZHRQkto2CSQjJ?cluster=devnet) · [sponsored session](https://explorer.solana.com/tx/5tjRaAJHEjakJeiFBRkfHj8SeHe8HwQZf6QDkFDoJVmZaLBK3fq7qQtcuitkRFrm1k4XHLbF6DAqKiF17TeQXGYX?cluster=devnet)
- Seat 1 · [AKy25jmmYvWsVi9fP2ZdT2q4qtzUvBYeXV3fjty27jmY](https://explorer.solana.com/address/AKy25jmmYvWsVi9fP2ZdT2q4qtzUvBYeXV3fjty27jmY?cluster=devnet) · [sponsored session](https://explorer.solana.com/tx/2SuVDYF3ae5viXZH6su1ZnEqqW8cAhkRXKMaoGthoyhBD28onWNhKWtBLah9dGURSbGdq18RQ6XCM7nAxA5zbzki?cluster=devnet)

## Transaction evidence

The linked sponsored sessions above are Solana devnet transactions. The following are **MagicBlock rollup transactions**. Base-chain Explorer may not index individual rollup signatures. [Solo evidence](bots-evidence.json) and [PvP evidence](pvp-evidence.json) include the recorded step samples, owners and room IDs.

| Room | Instruction | Signature |
|---|---|---|
| 37 | airdrop | `3X6Q6LHbD6Btdc4ZaE7v3RCGKJrqfTB9vHeCpaFHC9VqbW7g6HP1C6wzMUJmubEKDMDd7hhmTP9tQTiMYky7opGo` |
| 37 | grab | `iFx7yXQWo8yxmgZFfJUhBD7yY75qf4PjnmsQ3PGFBUsreSMewQPWAc2duJW58TCFXVosoAHpCHqfRHUjGMPcGHv` |
| 37 | place | `VzE6BPYMv3D6npfEBCWUhq7PaQxEMj3kEveViehYcCTeGkDbrdrkg6h6k7Z8fNKfLgen15qgrC9CEurZvzXiiAB` |
| 37 | collect | `3Z7RnyxtS3aDrQijzapbZseaX1AtMv7uvjmS19vQVXnoshxBWuR3hcenneouyKpcds87eRo8z6ZBVvjAnYrNcerF` |
| 37 | yoink | `5Dh2zKLeg5PTJUh1R8ZBq2JqWHwrdjSK6SJyhYcMDJjVXxvX5MifMcRAbDuVG5MxwtbW52Uueo5avGt9gc8DG1i1` |
| 37 | finish | `5pHQeAhiEQKiqabeYohYPawBttMAqq4spek9bqXHUC3CMQXuJ9VEVTqr57g3ProLt9AiCyycjmEGKkidFCbyPJHS` |
| 37 | yoink | `4J8tt1FJVhxN9GzyuDoVwrDaPwugUoxd2p7niEjNAZB3haCcEgmFRf8rMmUuMxEhS2yQdtwXqBtw7ardQQgTytq4` |
| 37 | finish | `4yiQHfjEUR8V1b87rwMCsEj73fDzXF1boshb26osFq59wEKuJYSdsCBt4zYkT15L3n8pVcqc1UFmo53KLkFw7J2V` |
| 37 | yoink | `4qmtSbN98N4SvXfbC5S4pPefRNvaDVcGzqwXwAkwRdxY3Kp26aCi1ZEAJt5HkQtFSy1znqmFi9nVxiN5aCLPnHYx` |
| 37 | finish | `2qzQWgsNRvQxia2baNYLavZJgHKmKagkqj8x7epPUnJYJQNzk85TpaYKvYCAxPpPtZWnKNKMzLVCukww1VZQTdeK` |
| 37 | collect | `3a4MRnzaheonYDtCj4S8xBFiwYt91jP89WKeWyeeqdbuQyyh8K1BqZQKidf1Vn6MfVXLKzHSwGUuLjjKHuA9D8Xy` |
| 37 | lock | `3QkrGRatuZU4YoDDBgx4hPq7AwSczkiB6xqJsAx7eF6sFdEmMjwQ2tRtUbC9zT2kCHcrKxd5cE4BjcW3rWTWnHJT` |
| 39 | Step · seat 0 | `2GVQn4eY8NoKGHE3aCryGBKr5ZNkjwubiAQp1BisLpvn2k1WQ8C7bgcArMtFSU5xkPdzCxSXKwv6ES4RgzCdykLK` |
| 39 | Step · seat 1 | `3hFfL8Py5Xs9UmdFRWWRPUrUgnR1EBpMrRmVJn5egZJnR7tJP95fy7f1AqsnYiomxLKMQ7sJZGwfr4tahpK2QQAQ` |

## Performance and limitations

Measured browser animation callbacks per second with Playwright and SwiftShader software WebGL. The gameplay samples include screenshot overhead and concurrent browsers. The solo sample covers the active portion before waiting for settlement. These figures do not establish physical MacBook or phone performance.

| Scene | Desktop | Phone |
|---|---:|---:|
| Animated title | 11.77 | 29.38 |
| Solo, both viewport sizes in one session | 17.89 combined | — |
| Two-client PvP | 10.41 | 16.73 |

- Software WebGL missed the frame-rate targets. Vite also warns about the roughly 1.17 MB shared minified graphics bundle.
- Room starts were intermittent. [34](pvp-34.json), [36](bots-36.json) and [38](pvp-38.json) hit an immutable-account rejection after delegation. [The other solo retry](bots-35.json) timed out. [Room 32](bots-32.json) was interrupted. These attempts are excluded from the successes. No program or server changes were made.
- Only guest signing was exercised. Phantom and Solflare, upper-floor purchases, Fast/Mega, rain, liquidation, runaway pickup, insurance, cold storage, trading and cycling still need live coverage. The test verified the stolen-loot flag and HUD, without a timed speed comparison.
- The SDK and deployed program specify **60 s + 30 s per extra floor + 15 s per Lock rank**. Both game modes use that rule. The prose brief gave 30 s per rank.
- A Home can be inspected from the title. Changing it requires an active delegated seat. The matchmaker groups several provisioning steps, so a very short step may be skipped between account reads.

## Checks

- Game production build passed. All 35 game tests passed.
- Backend TypeScript check passed. All 5 SDK tests passed.
- No console errors or uncaught page errors were recorded in the successful browser runs or final production smoke test.
- The server, preview servers and test browsers were stopped. No deployment or commit was made.
