# CRASHO online playtest

18 December 2026 · Solana devnet · MagicBlock TEE · Playwright Chromium with software WebGL

**Guest gameplay and PvP movement passed. Settlement failed in every room.** The matchmaker reported the same 90-second timeout waiting for the room to return to Solana. The program accounts remained live on the rollup and seeded on the base layer in independent reads. The client shows provisional standings at the bell and reports the timeout. No test received an `over` receipt or verified a credited win. See the [matchmaker history](matchmaker.json).

## Solo with seven bots · Room 9

[Title](retest/title.png) · [Guest choice](retest/wallet-bots.png) · [Matchmaking](retest/bots-matched-0.png) · [Start](retest/solo-start.png) · [Grab](retest/solo-grab.png) · [Place](retest/solo-place.png) · [Proof](retest/solo-proof.png) · [Shop](retest/solo-shop.png) · [Siren](retest/solo-siren.png) · [Crash](retest/solo-wave.png) · [Respawn](retest/solo-after-crash.png) · [Upgrade](retest/solo-upgrade.png) · [At the bell](retest/bots-scoreboard-0.png) · [Settlement timeout](retest/bots-results-0.png)

The guest ran downhill, grabbed Sir Bonkalot at (0, 502) dm, returned home and placed it on pad 0. A second SDK client read the carried ID from the avatar and found the same ID on the base at tick 13. Its placement time was six seconds after the room started. The guest locked the base, ran back downhill and was swept home once. All seven bot avatars moved. The 60-second room reached 120 crank ticks. The runner earned 270 Wen, spent 200 on speed and held a toy worth 200. The resulting provisional net worth was 270 Wen.

[Desktop and phone run log](retest/bots-evidence.json) · [Independent account reads and transaction statuses](room-9-accounts.json)

Phone captures at 390 × 844 include the [title](title-phone.png), [wallet](wallet-phone.png), [HUD](retest/solo-phone.png), [shop](retest/solo-shop-phone.png), [scoreboard](retest/solo-scoreboard-phone.png) and [timeout](retest/solo-results-phone.png). The Solo script resized the same guest session from 1440 × 900. The phone PvP guest used a separate touch-enabled browser context from launch. Movement in these checks used keyboard events.

## PvP · Room 7

Two isolated guest browsers queued together, joined the same account and moved toward each other. Each camera turned to face the other runner. The other runner's label and interpolated coordinates changed on each screen. SDK reads of the two avatar accounts matched those coordinates, in decimetres.

| Seat | Start | First sighting | Second sighting | Accepted steps |
| --- | --- | --- | --- | ---: |
| 0 · desktop | (0, 640) | [86, 640](pvp-0-before.png) | [87, 670](pvp-0.png) | 16 |
| 1 · phone | (184, 716) | [88, 716](pvp-1-before.png) | [87, 684](pvp-1.png) | 17 |

[Queue](pvp-queue-0.png) · [Both players found](pvp-matched-1.png) · [Browser captures and remote positions](pvp-evidence.json) · [Independent account reads](room-7-accounts.json)

The six bot seats also recorded movement. The two guests tested movement only. Neither submitted a theft or a tag. This run predates the final wording for ties and settlement timeouts.

## Other runs and limitations

- Room 5 confirmed Not A Security Ant on the base at tick 16, one respawn, seven moving bots and one VRF reseed. After the bell the old HUD stayed at zero. This prompted the provisional results screen. [Run](room-5.json) · [Account reads](room-5-accounts.json) · [Original timeout](room-5-timeout.png)
- Room 6 matched both guests but the current SDK decoder failed on the deployed 115-byte avatar layout. A small SDK compatibility helper now accepts accounts that end before the trailing stride field. A [real account capture](../../game/tests/avatar-devnet.json) covers the older layout. [Join evidence](room-6.json) · [Failure](room-6-legacy.png)
- Room 8 confirmed Transparent Address Panda on the base, a lock, one sweep and the speed upgrade. All bot step counts were zero at the bell. Room 9 was the successful repeat with active bots. [Run](bots-evidence.json) · [Account reads](room-8-accounts.json)
- The host logged an `end_room` rejection with custom error `0xa0000002`. The cause of the settlement failures remains unresolved. The results view fetched profile and leaderboard data. The guest profile still had zero recorded games. No backend program or server files were changed.
- The browser checks covered guest signing. Phantom and Solflare were unavailable in headless Chromium. No qualifying fresh quote appeared during the tested Send It interactions. A live leverage fill, liquidation, sale, Yoink, tag, Mega Crash, Green Candle Rain and successful Magic Action settlement remain unverified.
- The live guest matches and [Practice smoke check](practice.png) had no captured browser console or page errors. With the server intentionally stopped, Chromium reported the expected network error `net::ERR_CONNECTION_REFUSED` for `/health`. The [offline screen](offline-phone.png) offered Retry, which returned to the wallet picker without opening a room.
- After the last match the client gained batched step receipt checks, a tighter cap against the last acknowledged position, protection against stale avatar polls, bot account links and a reduced-motion-aware camera tremor. These changes passed the static build and unit suite. The real-match captures precede those final changes.

## Public devnet evidence

[Program](https://explorer.solana.com/address/CF654PLXwqzcDguVL7gyVe3DzZgssiseyNvqr6KURQeN?cluster=devnet) · [Session confirmations](sessions.json)

The session transactions below finalized on Solana devnet. Gameplay signatures refer to MagicBlock rollup transactions. The first and last observed steps and all listed actions were checked with `getSignatureStatuses`. The linked browser JSON files include the full captured step lists. The TEE endpoint requires authentication, so a public explorer may not resolve a rollup signature.

### Room 9 · Solo

[2M57iUYvHQvTMnSUJ5YvVhQ2BpjgTqgwPXtP75DPTKoN](https://explorer.solana.com/address/2M57iUYvHQvTMnSUJ5YvVhQ2BpjgTqgwPXtP75DPTKoN?cluster=devnet)

Seat 0 · [GL9wGfEJKs6H3uWsq1QCnsyfe6fv3RJGgZtvDfP3ntWP](https://explorer.solana.com/address/GL9wGfEJKs6H3uWsq1QCnsyfe6fv3RJGgZtvDfP3ntWP?cluster=devnet)

- [Sponsored session](https://explorer.solana.com/tx/3hm7pwRoDNHLHASY9VUCiNDWvKddY5hgccmVeZgQMpTJaxN4wZbhbkrJcP3cGC5pDDXBQqTDqZL5o7voyCuW37yT?cluster=devnet) · slot 534364792 · `3hm7pwRoDNHLHASY9VUCiNDWvKddY5hgccmVeZgQMpTJaxN4wZbhbkrJcP3cGC5pDDXBQqTDqZL5o7voyCuW37yT`
- First step · rollup slot 1082548530 · `2NPG5NyzkbgMX7HGKyKdpD9K7Wfky6jxfXPruY8Wwf9VtEw2gcQpQHu4EADeyDcweJ3Ki7xanGWUrMBn3L6cPF3W`
- Last step · rollup slot 1082551453 · `5W9o8fBexY32NtyAFzDzDXdyJJoCdtAeeVbw8SaKdj4YXGFZUat8KFmJvo1VYfBD49vRcQDzaJDm3wfMFxJqM7fT`
- Grab · rollup slot 1082548694 · `3DP8MshzsgD8ZExEjMKJVi4BaHTH3mGze3PZujrRLHhdUu8KiCjUFju1xAXfcb9FhRbU6yjoB3CPzYgVvrCtSj2k`
- Place · rollup slot 1082548905 · `2R5JNK42qRSRgB71MeXbmyTxYPbMZSzBQzUodH81Ka9HBpwyGKGHYLAprUX4dqZqQNxu1Mpgz1fBBNeJADXSEEs3`
- Lock · rollup slot 1082549961 · `3VJw5Tjif41YFX5M93ACzKXV8PxFh5m6PDYxtxkL14RF4NU9hGnuQs3YemsVD9BmRf2uMeQ5P4SymLoT3zeqKRVa`
- Upgrade · rollup slot 1082553963 · `4tUCjrZcVURNZkLLUAAimaCsyouSt97pRrogBevhWpdemvSXby8nJbstmS7mAMZiifKyfZjh8yTVy8tBiXGk1LFX`

### Room 8 · Solo

[A9ETgHHxgvxBxTD26eFaCmBcDh8CaDN3RQBcj7cVH8JS](https://explorer.solana.com/address/A9ETgHHxgvxBxTD26eFaCmBcDh8CaDN3RQBcj7cVH8JS?cluster=devnet)

Seat 0 · [AKeB1vgmrR2mPNrXNKDdZTwmCw1opFhz7Pv5mNR5qUH8](https://explorer.solana.com/address/AKeB1vgmrR2mPNrXNKDdZTwmCw1opFhz7Pv5mNR5qUH8?cluster=devnet)

- [Sponsored session](https://explorer.solana.com/tx/48gGEjCdoaa4L5ne4Vtf7z4KtRB8EjQ3GXtYpg8hqonzooSoKUDFG5zApuJLXz9cT1tNkrHxp9oNyxUa2ZBAaGLe?cluster=devnet) · slot 534364102 · `48gGEjCdoaa4L5ne4Vtf7z4KtRB8EjQ3GXtYpg8hqonzooSoKUDFG5zApuJLXz9cT1tNkrHxp9oNyxUa2ZBAaGLe`
- First step · rollup slot 1082534044 · `3R1212xRmD8qFK2H6yqHnqzzhePMiBFSbWaTGHYu345dk2H1nDfcsRNgNGTG1czsM2dSqMxNHBkmKMPUybRRL77`
- Last step · rollup slot 1082536691 · `516o1Cvrc3YRHxZmac7jhuJXTi3WHpwaie4DhyXxAd9cX96dBXSXociYCczKZ5RbgupAHGdxxGMgs72n5sgBA3J5`
- Grab · rollup slot 1082534222 · `274FZuLWkLmSo2L22cwzDUi28pVTanDC8f2n1v6Cu9FJWv22fHcpK1g1wU8znsbRccsRk9LoSgPPSfkJczPTKgWH`
- Place · rollup slot 1082534416 · `2jri9MtKrKQyEDjdfKtU6awFiRqA4HzGQQVWGcuMGdtto9wq6dhpsZrb1aZ3UQkuGqq1sJcCsLsc8wQKaDG6WfqS`
- Lock · rollup slot 1082534886 · `3MJ4ENcx3xLyTbjXoUEU6VTstpXWu5L1Tfh8eRo7buq3X1khzWNTsHWNbU6VFtANtRNAFVEFLyN55nCUMLohDFn4`
- Upgrade · rollup slot 1082539487 · `5rsdV6WdXocm26aAMFBbREyxJK1g3jDugyEvEEveALH75ecqUS1DVWD3StnM7uXdDQqZLLSi4bYR3sey7n6CyqZx`

### Room 7 · PvP

[3ZiiPkiDcyV9AbrzojVG3E2qdGraL5sXaa1vyrobFHnQ](https://explorer.solana.com/address/3ZiiPkiDcyV9AbrzojVG3E2qdGraL5sXaa1vyrobFHnQ?cluster=devnet)

Seat 0 · [FEKEC3mF72eQ8YhJV3x9LL7DY6PANKH4ggN1ht2fCTx8](https://explorer.solana.com/address/FEKEC3mF72eQ8YhJV3x9LL7DY6PANKH4ggN1ht2fCTx8?cluster=devnet)

- [Sponsored session](https://explorer.solana.com/tx/1pMfSavUmTdYSyL5HszfdkEsGAL2vPEuystagzGfVmRHp19KW7Y8v6FQDFhaULcwE7fA7C3J1GFqUGmmfrufTmV?cluster=devnet) · slot 534363605 · `1pMfSavUmTdYSyL5HszfdkEsGAL2vPEuystagzGfVmRHp19KW7Y8v6FQDFhaULcwE7fA7C3J1GFqUGmmfrufTmV`
- First step · rollup slot 1082527093 · `4skcgBCpppUwTLVnCqDAtnD6Tv7mt89JNf1ZgPwQsrc13XybnGahfWNJogbkVAYU64tYjYm5Yd5cYo4fzX97r3y2`
- Last step · rollup slot 1082527584 · `4mcRXqZCdnsKa92AowY73txQWtgBzntonvubR9JkRbGV5i7DiAMySjjbLXEp75Q6Uw1iDt6fegg416WSRa1coaWo`

Seat 1 · [HZUq9gdSyLTCBD2nQcF7uuuud9pBVFV5QovC3VnRXniF](https://explorer.solana.com/address/HZUq9gdSyLTCBD2nQcF7uuuud9pBVFV5QovC3VnRXniF?cluster=devnet)

- [Sponsored session](https://explorer.solana.com/tx/2uHiTc92wy1RBLY8H9bTZr8pk3bpj7yjRDtQy59N68SbyujEhtsH13L9j4kWTE8K3xe4jAB6zStqTJWhXcvbMN5H?cluster=devnet) · slot 534363605 · `2uHiTc92wy1RBLY8H9bTZr8pk3bpj7yjRDtQy59N68SbyujEhtsH13L9j4kWTE8K3xe4jAB6zStqTJWhXcvbMN5H`
- First step · rollup slot 1082527093 · `2Ms8Cv7zektgc1zrmPeXt9q4dWrvTCN1dRm77zXhfSJRRp4g13f1BhJrDriyTfWCNGTD6E2MBDmkRTDNbGdTRfEb`
- Last step · rollup slot 1082527560 · `65vWvLLXXtfLEAgorN7ibUnoft7HeWD3UzcWV9W6N4U992G549ZzstGwex1PyNj1E8ooirdRvmNFXEbEmQut5GJ8`

### Room 6 · PvP

[91rBRnbFLVPuVTJNc8dyjigY9VfZBoK6AV7JsXsG5dJE](https://explorer.solana.com/address/91rBRnbFLVPuVTJNc8dyjigY9VfZBoK6AV7JsXsG5dJE?cluster=devnet)

The clients reached matchmaking only. No gameplay signature was captured.

### Room 5 · Solo

[62vNLjFdpGbaAxmrrmFxRm3aYcwGN9YTTZrBq78a4KYY](https://explorer.solana.com/address/62vNLjFdpGbaAxmrrmFxRm3aYcwGN9YTTZrBq78a4KYY?cluster=devnet)

Seat 0 · [GoDLtupkaSuJMBrimUexkvC5iYzX4TsrkeotsHZJJbz8](https://explorer.solana.com/address/GoDLtupkaSuJMBrimUexkvC5iYzX4TsrkeotsHZJJbz8?cluster=devnet)

- [Sponsored session](https://explorer.solana.com/tx/5xWL8X8RRwZ5AKcRopdNuQo7ggvEsidRDi6WbQsQFusV9MRmZY4DbiqRtZEPhmFQkSVJ54bgroabSQvcZ6xeDA5D?cluster=devnet) · slot 534361952 · `5xWL8X8RRwZ5AKcRopdNuQo7ggvEsidRDi6WbQsQFusV9MRmZY4DbiqRtZEPhmFQkSVJ54bgroabSQvcZ6xeDA5D`
- First step · rollup slot 1082480522 · `3YEtJZqw8kEJcMTrB5styLN7KxVNxgCLjHgxueKWAikg3eNXQYCLEzHcoE3daveQPPoaPTmLUoV987uZZU4LL86c`
- Last step · rollup slot 1082483656 · `5mdnS7Y7K85dpDVhgzGdkA6qevAWgBCvKngUdFBu72gq4th2ERrcx5f38ykRRoeW7v7uoHcZz472MqfSEoHYM6Kp`
- Grab · rollup slot 1082480745 · `56Gti66UyBT4nZG1qRMcytrWT2fVyY3LJxrpB9j53FPzvCMy3mVtYrN9WVfT7uqaa6DgMn3KBUNJmqwSmvnM7WVB`
- Place · rollup slot 1082481023 · `4NnsMWrLTGWFmRrfSpsZ78jsgy2YASLUVVAM5VEVTpWAo8d6Dv4NhiCQWa8oXFebHjeSG7JC8HztL9jf4naEtAxa`
- Lock · rollup slot 1082481617 · `4UqAhsFJFp2dBA9fwiax54hgZCyQEoitRpG4n1C7UJv7nFAM1fBQvXnB1ycYz8RK4rtwzSKSiMKr8yBv4zf6W9CJ`

## Reproduce

Follow the [run instructions](../../game/README.md#play-online). Use a new output directory for subsequent runs. The Playwright test opens the real title screen, signs through the guest flow, listens to the matchmaker and independently reads the rollup. No server or chain responses are substituted.

The game production build and all 24 game tests passed. The backend TypeScript check passed. Its npm test command discovered zero tests. All browsers and the three local servers were stopped after testing.
