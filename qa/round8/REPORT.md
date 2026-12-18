# Round 8 · Collection, online play and rendering

## A · Collection

Reviewed all 64 WebP portraits next to their Collection renders. Nine sculpts changed, including all four new builds. The [per-toy notes and four contact sheets](../../judge/round8-3d.md) link to each revised capture. All three [grid passes](../../judge/r8-lod.json) stayed inside the per-toy budgets of 2,600, 1,100 and 240 triangles, with 64 calls apiece. Frontal decal visibility was checked at nine points on both playfield and detailed sculpts. The final inspection after the renderer changes reproduced all 64 captures byte for byte. A front pass cannot guarantee visibility throughout every animation.

## B · Live Solana devnet and MagicBlock

The browser now reports the current step and attempt. Transient launch failures have up to four attempts with waits of 2, 5 and 10 seconds, followed by a manual Retry. Wallet refusals and incorrect account identities stop immediately. The SDK can resubmit identical signed session bytes after a lost response. A genuinely expired blockhash needs a new request and the host can limit that wallet to one sponsored session per ten minutes.

After an ambiguous opening, the browser looks for the existing ticket's room and checks the Home before requesting another. An interrupted game pauses input, discards prediction and obsolete callbacks, and gets a new rollup connection with the same session. It reads the room, eight avatars and eight Homes in one confirmed RPC, checks account addresses and seat ownership, waits for a newer tick and restores subscriptions. It never queues a new game to reconnect. The server has no subscribe-only matchmaking operation, so the browser can also look for a closed receipt matching room ID, address, owner and seat in `/rooms`.

### Live evidence · December 18, 2026 UTC

- **Room 41** · [Log](solo.json), [opening](solo-queue.png), [movement](solo-live.png), [result](solo-results.png). Room 40 failed during rollup startup with an immutable account. The host recovered it automatically. The same wallet and Home joined 41 on attempt three. The host observed seven movement steps. After five minutes the matchmaking socket reported a Magic Action, the room was closed and the guest profile showed one game.
- **Before room 43** · The browser went offline before authentication, exhausted four attempts and used Retry after connectivity returned. [Opening](drop-queue.png) · [log](drop.json). Room 42 then hit the same immutable account error. Its automatic host recovery also failed. At 19:40:21 UTC I used the existing host tool `scripts/dev/recover-room.ts 42` to abort that never-started room and release the Home. The browser waited for release, then joined room 43 on attempt four. This pre-match failure required operator help.
- **Room 43** · [Playing](drop-live.png) · [connection lost](drop-offline.png) · [rollup restored](drop-reconnected.png) · [event log](drop.json). At tick 35 Playwright disabled networking and explicitly closed both browser sockets for a 5,010 ms outage. Chromium can otherwise leave existing sockets connected. The same guest stayed in seat 0. The browser issued 17 new account subscriptions and received 186 more account notifications. At tick 52 the host observed 15 steps, up from 8, and position (26, 608), previously (0, 608). The two total queue requests were for rooms 42 and 43, both before the cut. No manual intervention was needed during play. The first recovered frame still shows the separate game-server warning while HTTP catches up. It cleared by the signed movement check. With the ticket socket gone, the game retrieved [the settlement](drop-results.png) over HTTP. The host closed the room by Magic Action at 19:45:51 UTC and the guest profile showed one game. Ten browser requests failed during the run with the two outages. Neither game logged a page exception.
- **Offline card** · The [original offline desktop capture](drop-error.png) exposed a missing portrait. The card now reuses the wallet portrait when offline and drops the image on load failure. A separate [390 × 844 retest](offline-error.png) and [offline log](offline.json) verified the final message and Retry button with zero queues. The live runs preceded small refinements to the waiting period for Home release, error text, room checks, final ranking fallback and reconnect wording. Room 43 ran with the longer Home wait and read the winner from live room state. The last copy edits and guards were covered by the build and targeted checks, without opening a third game.

The logs use browser Proof values, WebSocket traffic and the host's rollup observations from `/rooms/:id`. They do not independently replay transactions. The closed-room history may omit scores. The results screen uses the final room state if available and labels last-known scores if final rankings are missing. These were guest sessions against seven bots. PvP, wallet extensions, an actual blockhash expiry, indefinite outages and host restarts were not exercised. No chain or price responses were substituted.

For reproduction, use the [documented host setup](../../backend/README.md) on port 8787. Build the game and serve its preview at 127.0.0.1 port 4183. From `game/`, run `node tests/round8-online.mjs solo` and then `node tests/round8-online.mjs drop`. Both consume devnet sponsorship and open real rooms. The `offline` argument stops at the Retry card before submitting a ticket. Set `QA_OUT` to a separate directory ending with a slash to preserve these captures.

## C · Performance

Desktop Auto increased from 19.46 to 34.80 fps in SwiftShader. Phone went from 52.64 to 53.83 fps. Desktop Auto trades some edge smoothing for speed and remains below 60 fps. See [the profile, timing method and screenshots](perf.md).

## Final checks

- `cd game && npm run build && npm test` passed, 40 of 40. Vite warned about the 1,225 kB minified toys chunk.
- `cd backend && npx tsc --noEmit -p . && npm test` passed, 5 of 5. Node emitted a module registration deprecation warning.
- The matchmaker reported zero live rooms before shutdown. The browser, dev server, preview server and host were stopped. No deployment or commit.
