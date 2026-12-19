# Round 16 · Judge 2 (chain, server, MagicBlock depth)

Reviewed 19 Dec 2026 (12:40–13:15 UTC) against `backend-v2` HEAD `47cc4cb`. The devnet program was last deployed at slot 534,713,008 (07:55 UTC, right after `1e6039a`), so the live code matches this tree. I changed nothing in the repo apart from this file and `qa/round16/judge2/`.

**What I ran**
- `cargo test --lib` in `backend/programs/crasho`: **67 passed**, 1 ignored (it needs a captured Market file).
- `npm test` in `backend`: **23 passed** (`tests/*.test.ts`, which now include `chain.test.ts` and `round14.test.ts`).
- Read-only devnet and TEE reads through a throwaway auth keypair: Config, every room PDA, all 53 human Homes, Keeper and Market, and the room 74–78 transaction history on the rollup (raw JSON-RPC `getTransaction` with `maxSupportedTransactionVersion: 1`). I decoded all 609 RoomSecret transactions of room 78, plus its bell, its Magic Action and its close.
- A `logsSubscribe` probe on `devnet-tee.magicblock.app`: four runs of 15 s each.
- Two guest Solo sessions in headless Chromium on https://crasho.vercel.app. Session 1 opened rooms 79, 80 and 81 (one per client retry), and every one failed. Session 2 opened room 82 (see §3).

Devnet Config: host `BGjD…B1Nx`, `match_secs = 300`, `slot_ms = 10`, validator `MTEW…3xzo` (TEE), `rooms = 84` (another judge opened room 83 after mine).

## Score: 8.0 / 10 (round 13: 7.5)

The structural gap from round 13 is closed on chain:
- A Home now joins a room only with the owner's signature or the owner's session (host co-signs).
- The owner can rescue their Home from the rollup without the host.
- A room can't be closed while a human Home is still bound to it.
- The six stranded Homes are home: 53 human Homes on devnet, 0 bound, 0 delegated.

The other round-13 fixes hold up on chain too:
- Ticks no longer write-lock the global Keeper, Config or Market.
- The bell rang 2 s after `ends_at`, fired by the crank.
- The Magic Action ran `SettleRoom` in the same base transaction as `ProcessUndelegation`.

It isn't higher because the MagicBlock story overclaims in two places, and one of them is silent:
1. **"Every Crash re-rolls the seed with the rollup's VRF" does not happen.** Rooms 78 and 82 played six Crashes each, and each made one `RequestReseed`, the opening one. The cause is below.
2. **The TEE endpoint delivers no program logs.** Every feature driven by an event is dead online, on the server and in the client.

Compute is also tight: one human with seven bots peaked at 325,505 CU per tick, which is 81% of the 400k cap. Finally, the live server lost three room openings in a row today to one unretried RPC fetch.

---

## 1. Round-13 findings: fixed or not

| R13 | Finding | Status | Evidence (today) |
|---|---|---|---|
| S1 | Host can seat anyone's Home with no consent | **Fixed** | `JoinHome` needs `signer` + `host` (lib.rs:1981-1993). `join_home` calls `authorize_owner` (lib.rs:494), which accepts only the owner or an exact unexpired `SessionTokenV2` (safety.rs:4-23). Server: a one-use 20 s challenge, a session-token check, and the seat signature checked against the exact join message (trust.ts:36-93, index.ts:327-368). The client builds the join itself and signs only after checking room, roster and seat (index.ts:419-430). Room IDs can't be reused (lib.rs:293). |
| S2 | Homes stuck delegated; only the host can free them | **Fixed** | `owner_release_home` runs on the rollup and is owner- or session-signed. It commits and undelegates the Home (lib.rs:567-585). It is allowed after ENDED, or 600 s past a dead bell or a never-started room (safety.rs:25-35, game.rs:884). The **Rescue my Home** button falls back to public devnet + TEE when the server is down (network.ts:98-127, rescue.ts). `close_room` refuses while any human Home still points at the room (lib.rs:1625-1630, safety.rs:39-49). Devnet: rooms 32/33/35/38 are gone, all 53 human Homes have `in_room = default`, and no 912-byte account is owned by the delegation program. |
| S3 | `vrf_kind` brick after a lost callback | **Fixed** | `safety::reset` runs in `join_home` and every release path. It refunds the journaled Moonswap fee, lands the floor output, re-arms a missed Airdrop and clears `vrf_kind` (safety.rs:62-86). Callbacks require `in_room == room && vrf_kind == k` (lib.rs:1235, 1286). Test `lost_callbacks_are_compensated_exactly_once` passes. |
| S4 | Two-wallet insurance + revenge pump | **Mostly fixed** | Payout = `min(sell, 4×premium)` = 32r. It is held until the bell, and a counterraid voids it (game.rs:193-206). Revenge needs an uninsured, recent, equal-or-higher-tier loss, and you can't chain it. Remaining: one insured theft between colluders still mints 32r − 8r = **24r** each time, and pair history is per room, so A→B in room N and B→A in room N+1 repeats it. That is about 24 s of a Legendary's income per steal, so it is no longer a pump, but it is not zero. |
| S5 | Sponsored rent and capacity DoS | **Partly** | Rent and sessions are now signed, journaled and capped: 0.05 SOL per IP per day, 0.5 SOL per day overall, one session per wallet per 10 min (trust.ts:107-143). Still open: `MAX_ROOMS = 4` with no per-IP room cap (index.ts:33, 196-213). Four wallets that already have Homes and hold valid 4 h sessions can keep all four room slots busy at no cost. |
| S6 | Global write locks per tick | **Fixed (program side)** | Real tick tx `39KPcLku…` (room 78): `keeper`, `config` and `market` are read-only. Writable: room, secret, 8 avatars, 8 Homes, plus MagicBlock's own crank accounts. The fee vault and magic context moved to the separate bell task (lib.rs:653-695, 1844-1852). The bell tx `3Bi1XQQu…` takes `keeper` writable once per room. |
| S7 | Week skippable (Magic Action not atomic) | **Fixed** | `settle_room` requires the Week PDA for `week_of(ends_at)` and checks the caller: the host at depth 1, or the validator-signed delegation program at depth 2 (lib.rs:1537-1556, safety.rs:156-173). On chain, base tx `5HrJ7gK4…` holds `ProcessUndelegation` and `SettleRoom` in **one transaction**, so the settle is atomic with the undelegation in practice. |
| S8 | Send It stale entry | **Fixed** | Arms at 0 and fills only on the first strictly newer fresh sample, with a 120 s timeout (safety.rs:93-115). |
| S9 | Thin compute headroom | **Not fixed (worse)** | Room 78, measured: **600/600 ticks OK, median 193,609, p99 286,275, max 323,742 CU** (round 12 max was 312,276). Room 82: 600/600, max 325,505. Both rooms were 1 human + 7 bots. A full 8-human room is still unmeasured, and the chain-safety round's own estimate puts +30% over the cap. |
| S10 | No Solana-side abort | **Fixed** | `abort_room_base`, a durable `recovering.json`, and a startup PDA sweep (lib.rs:588, index.ts:89-126). Live: rooms 79–81 failed at opening, and the server aborted and closed all three. Their PDAs are gone, and `recovering` is empty. |
| S11 | Free farm against bots | **Not fixed** | `open_bot_home` still gives each bot 3 copies that can be raided at once (lib.rs:505-527). Points still feed the Week. |
| S12 | Simulation side channel via the Hydra branch | **Partly** | A tick now needs a strictly newer 500 ms slot bucket (safety.rs:142-149). The `[hydraTrigger, tick]` acceptance (lib.rs:1943-1965) still trusts any preceding Hydra ix whose first account is this room's crank PDA. Whether a user can submit such a trigger is unconfirmed with MagicBlock. |
| — | "Owned" is a flag, not an asset | **Not fixed** | `mature_home` / `economy::mature` still flip a flag (lib.rs:1587-1601). No mint, no Metaplex Core, no wallet asset. |
| — | Bell rings on time | **Fixed** | The bell task has 2 iterations: the immediate one is a no-op, the second runs at `duration + 1 s` (lib.rs:676-695, 1736-1748). Room 78: `ends_at` 1797667893, `Bell` tx `3Bi1XQQu…` at 1797667895 (134,275 CU) run by the Hydra crank, release_secret at +6 s, `CloseRoom` at +8 s. Room 74's early-bell bug is gone. |
| GD | Re-hold ban, sweep stun, grab cooldown | **Fixed** | safety.rs:122-140, slot-based. |
| Minor | liquidate expiry, `yoink_cancel` checks, release clock guards | **Fixed** | safety.rs:88-91, 116-118, 25-35. |

---

## 2. MagicBlock features: real vs claimed (verified on devnet today)

| Feature | Claimed | Real? | Proof / gap |
|---|---|---|---|
| Ephemeral Rollup | The match lives on the TEE ER, gasless | **Real** | Room 78: about 5,000 rollup txs, Step 15–17k CU each. |
| Private ER (TEE permission) | Street draws in an account no RPC can read | **Real** | Live room 82: `getAccountInfo(RoomSecret)` on the TEE returns `null`. The base copy is the empty pre-delegation stub. **Gaps:** the client never checks TEE attestation. The "committed back for audit" secret is closed 8 s after the bell (room 78 `CloseRoom` at +8 s), so the audit trail survives only inside the commit tx data, and nothing replays it. |
| Base VRF | Seeds the room | **Real** | `request_seed` + `seed_callback` (lib.rs:334-366). |
| Rollup VRF, opening | Seeds the private stream | **Real** | Room 78: `RequestReseed` failed twice with `Immutable` (a known delegation race, retried), then succeeded, then `ReseedCallback` ran (secret history). |
| Rollup VRF, **every Crash** | lib.rs:7, README:25 "(+ each Crash)", host.ts:5, rooms.ts:122 | **Not happening** | Room 78's full RoomSecret history (609 txs): 600 Ticks, 1 StartRoom, 1 successful RequestReseed and its callback, 1 ReleaseSecret, **zero in-match reseeds across 6 Crashes**. Room 82 matches: 1 opening reseed, 0 in-match. `/rooms` shows `vrf.reseeds: 0, reseedErrors: []`: the handler never fired. The trigger is the server's `crashSiren` **log event** (rooms.ts:86, 122-131), and the TEE delivers no logs (next row). Round 11 already saw "only one counted reseed" (qa/round11/REPORT.md:82). |
| Program events over `logsSubscribe` | Clients and server react to Rugged, Raid, Listed, Siren… | **Broken on TEE today** | `logsSubscribe({mentions:[program]})` and `{mentions:[Market]}` on devnet-tee: **0 notifications** in 4 runs of 15 s while the market crank wrote the Market 43–44 times. `'all'` is rejected: "logsSubscribe 'all' filter is not supported". Account subscriptions work. Online toasts that only come from events (match.ts:726-767): Raid!, YOU GOT RUGGED, Yoink banked, Tagged, Listed, Airdrop/Moonswap landed, Send It armed, GAME OVER. Siren, rain, sweep and liquidation have state fallbacks (match.ts:471-516). Round 11 (18 Dec) did log a "Raid!" toast, so this is a regression on the TEE endpoint or in auth, and the code has no fallback for it. |
| Cranks | Room 2 Hz + bell + market 1 Hz | **Real, deep** | Rooms 78 and 82: 600/600 ticks each, bell at +2 s, Market updated ~3×/s (3 feed parts). Ticks are guarded through the instructions sysvar, for both the 1.x crank and Hydra. |
| Magic Actions | Settle Profiles + Week after undelegation | **Real** | Rooms 78 and 82 both settled by Magic Action. Base tx `5HrJ7gK4…`: `ProcessUndelegation` + `SettleRoom` in one tx. Still only stats; nothing of value moves. |
| Session keys | One signature per match | **Real** | gpl_session V2 tokens are also accepted for the join consent and the rescue. |
| Oracle | 33 feeds drive the game | **Real** | Market on ER: SOL age 0 s, 28/33 feeds fresh (the rest are equities and metals with closed markets). |

---

## 3. Live service check (guest Solo)

- **Session 1 (12:52 UTC):** rooms 79, 80 and 81 each failed about 20 s after `matched` with `failed to get recent blockhash: TypeError: fetch failed` (server `/rooms`). The client showed **"The transaction expired before Solana accepted it."** (`judge2/01-room81-cant-join.jpg`). That message is wrong: the real cause was a server-side transport failure.
  - Cause in code: the Solana half of opening (`Host.seat`/`open`, host.ts:190-252) calls `getLatestBlockhash`, `sendBase` and `sendSignedBase` **outside `retryPhase`**. A single dropped fetch from the VPS kills the room. Only the rollup phases retry (`retries: []` on all three rooms).
  - Recovery itself worked: all three rooms were aborted and closed, and nothing was left delegated.
- **Session 2 (13:01 UTC):** room 82 opened in 15 s and went live; see §3a.

### 3a. Room 82

The guest stood idle and the room settled by itself.

| Check | Result |
|---|---|
| Opening | Room 82 went live in 15 s. One retried `Immutable` reseed preflight. |
| Ticks | **600/600 OK**: median 192,472, p99 270,504, max **325,505** CU. |
| Bell | `Bell` tx `2ALKhU8h…` (134,276 CU) at `ends_at` + 2 s, run by the Hydra crank. |
| Settlement | The results screen shows **"Settled on Solana by a MagicBlock Magic Action"** (`judge2/03-settled.jpg`). Server: `settledBy: magic action`, `release: released`. |
| VRF reseeds | RoomSecret history: 1 opening reseed, **0 in-match reseeds**. The client showed at least three Crash sirens (111 s, 254 s, 302 s). Server: `vrf.reseeds: 0, reseedErrors: []`. |
| Event-only toasts | Over 5 minutes the client never showed **Listed!**, even though the street refills every minute. The only toasts were Crash sirens, which come from room state. That matches the dead log subscription. |

Watch logs: `judge2/room82-watch.jsonl` and `judge2/rooms79-81-watch.jsonl`. Live HUD: `judge2/02-live.jpg`.

---

## 4. New safety findings (rounds 14–15 and the chain-safety round)

No new critical or high bug in the program. New or remaining:

- **N1 (High, product): the in-match VRF reseed depends on a log subscription the TEE doesn't serve.** Above. The fix belongs on chain (fix 1).
- **N2 (Medium): one failed RPC call during opening loses the room.** Above. Three in a row today, so a judge's first click can fail several times.
- **N3 (Medium): compute.** 81% peak with one human. Bots don't Send It at scale, and 8 humans × 12 pads are unmeasured.
- **N4 (Low): catalog edits reprice persistent stock.** `1e6039a` moved #15 Mertpooh from Rare (rate 25) to Legendary (rate 600) in `catalog.rs`, and the base rates of ten other Rare and Legendary IDs changed too. Existing Homes hold creature IDs, not rates, so a redeploy silently re-values everyone's base. Today no Home held #15 (checked: 0 of 53). But once "Owned" is meant to be an asset, this is the operator editing asset value. Version the catalog, or freeze IDs and append new ones.
- **N5 (Low): no owner UI for a base-bound, undelegated Home.** `unjoin_home` supports the owner (lib.rs:555-565), but the rescue flow only handles delegated Homes (network.ts:117-126).
- **N6 (Low): `/rooms/:id` exposes the live bot squad's `summary()`** (index.ts:290). Check it doesn't reveal bot targets to a human opponent.

What's solid and should stay:
- Consent is built twice and compared byte for byte. Only signatures cross the socket.
- Release guards refuse a missing room clock.
- Week PDA plus caller-depth check on settle.
- Tick replay bucket.
- Split tick/bell write sets.
- Recovery journal plus startup sweep.
- The Rescue fallback works without the server.
- `overflow-checks = true`.

---

## 5. Top 10 fixes, ranked by impact

| # | Fix | Evidence | Exact change | Effort |
|---|---|---|---|---|
| 1 | **Make the Crash reseed program-driven, not log-driven** | §2: room 78 had 6 Crashes and 0 reseeds; rooms.ts:86,122; lib.rs:7 | In `game::run_tick`, at the siren, set `r.reseed_due = 1`. Then either (a) schedule a one-shot crank task at the siren that runs `request_reseed` signed by a per-room payer PDA, or (b) have the server watch `room.crash_at` through its **account** subscription (it already receives room updates, rooms.ts:79-81) and call `reseed` when `crashAt` changes. Show `reseeds` in the results screen. If you skip this, delete "each Crash" from lib.rs:7, README:25 and host.ts:5. | S (b) / M (a) |
| 2 | **Stop relying on `logsSubscribe` on the TEE** | §2: 0 notifications in 60 s; match.ts:726-767 | Derive Raid, Rugged, Tagged, Listed, Airdrop and Moonswap toasts from Home/Avatar/Room diffs, as siren and rain already are (match.ts:471-516). Examples: a victim pad's `lifted` set → Raid; a pad cleared with `robbed_by` → Rugged; `airdrops` +1 → Airdrop. Keep the log path as a bonus. Raise the logs gap with MagicBlock and cite the probe. | M |
| 3 | **Retry the Solana half of opening** | §3: rooms 79–81, `retries: []`; host.ts:190-252 | Wrap `open`, the `getLatestBlockhash` + joins, profiles/Homes, `openBotHome`/`openSecret` and each delegate batch in `retryPhase(id, 'base-…')` with `transientOpening`. Each step must re-read state first (room exists, Home joined, account owner already the delegation program). Map `fetch failed` in the client to "Network hiccup on the server, retrying" instead of "expired". | S |
| 4 | **Owned → real asset via the settle Magic Action** | Row "Owned" in §1; lib.rs:1587 | At settle, CPI Metaplex Core `create` into the owner's wallet for copies that became Owned this match, and remove them from the steal set. This is EARNING.md's "Steal it. Hold it. Own it." and it makes the Magic Action move value. Pair it with N4: freeze catalog IDs. | L |
| 5 | **Measure and cut compute for a full room** | §1 S9: max 323,742 CU with 1 human | Run one 8-human (8 guest tabs), 12-pad, Send It-heavy devnet room and record `tick-cu` for it. Move `mature` and listings to alternate ticks by `ticks & 1`. Move the 8 Avatar Borsh round trips to zero-copy (Avatar is 362 B × 8 deserialised and reserialised every tick, lib.rs:1760-1785). | M |
| 6 | **Provably fair replay page** | §2 Private ER row: secret closed at +8 s | Keep the released RoomSecret open (or emit its final seed in `GameOver`). Ship `/replay/:room`, which recomputes every listing, Insider and vault draw from the VRF outputs and diffs them against the room's `Listed` history. "Sealed in a TEE, then provably fair" is the strongest Private-ER demo. | M |
| 7 | **TEE attestation in the client** | No attestation check anywhere in `game/src` or `backend/sdk/src` | Fetch and verify the TEE quote for `devnet-tee` at connect time and show "Street sealed in TEE · attested" with the measurement. Fail visibly if it doesn't verify. | M |
| 8 | **Per-IP room cap** | §1 S5; index.ts:196-213 | At most 1 live or starting room per IP and per owner. Queue position is shown, and a fifth player waits instead of failing. | S |
| 9 | **Close the cross-room insurance residue and the bot farm** | §1 S4/S11; game.rs:203; lib.rs:505-527 | Store the last insured-loss counterparty and time on the **Home** (persistent; 4 spare bytes remain in `_pad`), so reciprocity spans rooms. Copies delivered from bot Homes don't count toward Owned or the Week, or cap them per wallet per day. | S |
| 10 | **Pin down the Hydra branch** | §1 S12; lib.rs:1943-1965 | Ask MagicBlock whether a user tx can include the Hydra trigger for another payer's crank. If yes, also require `prev.accounts` to contain the keeper-derived executor as signer, or drop the Hydra branch once the validator runs the crank top-level. | S |

**What would most impress a MagicBlock judge, in order:**
1. A Crash reseed that the crank itself requests: VRF + cranks with no server in the loop.
2. A Magic Action that mints the Owned asset.
3. A fair-replay page for the TEE-sealed street.
4. An attestation badge.
5. A 20-room parallel demo, which the new write sets now make possible.
