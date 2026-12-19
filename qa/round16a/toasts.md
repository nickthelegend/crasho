# Round 16a · Online toasts

## Hosted solo • 19 December 2026

**Room 86 settled by Magic Action.** Guest seat 0 finished eighth with 240 points and 3,485 Wen. Seat 3 won with 980 points. The account-only final points and winner matched the hosted over frame. [Results](results.jpg) · [Browser timeline and signatures](room.json) · [Independent account timeline](accounts.json)

- Room [7ciHJyCQfKVDuwmmSkXWcbgwrn7yfZqdEp3ds2shQNLE](https://explorer.solana.com/address/7ciHJyCQfKVDuwmmSkXWcbgwrn7yfZqdEp3ds2shQNLE?cluster=devnet) ran on the hosted devnet server. The production build ran locally at 1024 × 768 in headless Chromium.
- The driver waited while health reported one live room. Both live and queue were zero at 13:23:41.447 UTC and again at 13:23:41.839 immediately before joining. The match frame arrived at 13:24:01.951.
- The driver grabbed Useless Chocolate Teapot, placed it on floor 1, spot 1, claimed BONKcussion and stayed at Home. The HUD went from 0 to 6 to 11 Wen/s. No browser console or page errors were recorded.
- **This run did receive raw log frames.** The browser counted 11,580 account notifications and 2,905 logsNotification frames across its sockets. These counts do not establish how many logs decoded into this room's events or which source won any particular race. The earlier zero-log observation was not reproduced here.
- To verify the fallback independently, a [second read-only client](../../game/tests/round16a-watch.mjs) joined the observation at tick 155 using only account subscriptions and no event callback. It saw 7,758 updates through the end of play. It derived three listings and the bell. Each matched one browser toast. The earlier Airdrop was already present in its baseline, so its source in the UI cannot be isolated from this recording.

## Every toast

UTC timestamps are when the browser observed each new toast line. The observer column shows the matching event from the separate account-only connection. The two connections have independent network latency.

| UTC | On screen | Account-only UTC | Screenshot |
| --- | --- | --- | --- |
| 13:24:05.956 | Listed! Fresh bags on the street. |  | [listed](listed.jpg) |
| 13:24:20.270 | Grabbed! Run home. |  |  |
| 13:24:24.678 | Placed · Floor 1 · Spot 1 |  | [placed](placed.jpg) |
| 13:24:30.464 | Airdrop · Waiting for MagicBlock VRF |  |  |
| 13:24:31.019 | Airdrop · BONKcussion |  | [airdrop](airdrop.jpg) |
| 13:24:44.497 | MARGIN CALL! Slow bear wave |  | [wave](wave.jpg) |
| 13:25:06.009 | Listed! Fresh bags on the street. |  |  |
| 13:25:32.548 | MARGIN CALL! Medium bear wave |  |  |
| 13:26:05.976 | Listed! Fresh bags on the street. | 13:26:05.853 |  |
| 13:26:20.489 | MARGIN CALL! Slow bear wave |  |  |
| 13:27:05.916 | Listed! Fresh bags on the street. | 13:27:05.851 |  |
| 13:27:08.509 | MARGIN CALL! Slow bear wave |  |  |
| 13:27:56.471 | MARGIN CALL! Fast bear wave |  |  |
| 13:28:05.920 | Listed! Fresh bags on the street. | 13:28:05.852 |  |
| 13:28:44.460 | MARGIN CALL! Medium bear wave |  |  |
| 13:29:06.277 | GAME OVER | 13:29:06.280 | [bell](bell.jpg) |

**16 toast lines.** There were five listing refreshes, six sirens, one grab, one placement, a draw request and its result, and one GAME OVER. The over frame arrived at 13:29:13.059 UTC. The settlement label appeared after that receipt.

## Not seen in this room

- **Raid!, Catch, YOU GOT RUGGED, Tagged, Yoink banked and Yoink interrupted** did not fire for seat 0. The guest's ten-minute new-player shield still had 301 seconds remaining at the bell. The driver stayed at Home after placing and never initiated a theft. Three bot-on-bot deliveries appear in the final counters, with no local involvement. There was no player raid toast to photograph.
- **Moonswap** was not attempted. Only two pads were filled, below the three-input requirement. **Send It** did not arm. The driver checked for an enabled 2× action between waves but never submitted one. Neither pad had active leverage in either independent snapshot. No liquidation occurred for any seat.
- **Green Candle Rain and Rain coin** had no trigger. The final rainStart was zero. There was no **Swept** or street survival notification for seat 0. All six waves passed while the guest was at Home.
- The [unit tests](../../game/tests/derive.test.ts) cover those new toast transitions and both log/account delivery orders. They are not live proof for actions absent from the room.

## Checks

Game TypeScript passed, all 59 tests passed (11 in derive.test.ts), and the production build passed with Vite's existing large-chunk warning. Both observers, Chromium and the loopback server exited.

## What the client can prove

Each match starts with a baseline. Accepted Room, Home and Avatar updates from subscriptions, polls and reconnects go through the [same differ](../../game/src/online/derive.ts). The [match](../../game/src/online/match.ts) uses the same event handler for account transitions and SDK logs. Neither the clock on the browser nor a timeout determines whether an event is new.

| Toast | Evidence and identity within a room |
| --- | --- |
| Listed | Advancing Room.nextListing. Taking a street bag or restocking the vault alone does not qualify. |
| Raid! | A thief's Avatar targets the local seat with yoinkSeat. The hold slot and thief distinguish two attempts on one pad. |
| Catch | Local Home pad.lifted becomes the thief's one-based seat. Pad number, placement time and thief identify the lift. A return resets placedAt. |
| Tagged | The thief's tagSlots[owner] advances. A removed carried bag can supply the portrait. A pad simply becoming available again cannot prove a tag. |
| YOU GOT RUGGED / Yoink banked | Victim Home.robbedAt advances with robbedBy. A unique timesYoinked increment identifies the creature. Only quote an account-derived bonus with the original bag, bounty, insurance and loss history. |
| Yoink interrupted | An active hold disappears on a gate ejection without a new sweep slot. A disappearing hold alone also matches voluntary cancellation. Ambiguous interruptions need a log. |
| Airdrop | Home.airdrops advances. |
| Moonswap | Home.vrfKind changes from swap pending to idle while still bound to this live room. The output's placement time or active play counter, destination and species identify it. A missed pending state needs a log. |
| Both draws | Name the reward only with one newly occupied pad or Bench slot. Cash from a full inventory cannot identify a species. |
| Rain coin | New bits in the two exact u64 words, keyed by rainStart and coin index. Every coin adds a point. If several seats gained points the bitmap cannot attribute the recipient, so the client waits for a log. |
| Send It | A pad gains leverage, keyed by pad and contract deadline. Filling the entry or extending an existing active contract does not fire it again. |
| GAME OVER | First live → ended or settled transition, with the server's over receipt as a fallback. A local countdown is insufficient. The results screen preserves this toast. |

The pre-existing wave, rain start, sweep and liquidation paths retain their launch time, rain start, respawn count and runaway ID. The SDK log callback does not supply a slot or signature for these new toast pairs. The ledger rejects repeated account identities and pairs opposite sources by common fields and occurrence order. If multiple identical events are missed on opposite streams, no shared identifier exists to reconstruct their exact order. A poll cannot reconstruct every intermediate action between snapshots.

## Reproduction

From game/ run `VITE_CRASHO_SERVER=https://crasho.201-18-198-162.sslip.io npm run build`, then `node tests/round16a.mjs`. The [driver](../../game/tests/round16a.mjs) serves dist on loopback, checks health before opening and again before queueing, and uses the real guest lobby and keyboard controls. It observes added lines in the toast container and counts received WebSocket notifications. Re-running opens another hosted room and replaces the captured evidence.

Run `node --import tsx tests/round16a-watch.mjs` from game/ after the driver records its match to observe the same room without logs. This observer needs no funded wallet and submits no transactions.
