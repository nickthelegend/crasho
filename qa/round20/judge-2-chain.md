# Round 20 · Judge 2 (Solana + MagicBlock technical depth)

Reviewed 19 Dec 2026, 15:20–15:45 UTC. I judged committed HEAD `30a38d9` (the program, SDK and server are unchanged since `e1fb147`, apart from a one-line `server/src/index.ts` sponsorship cap in `dd5939a`) and the live deployment. I ignored the uncommitted round-21 files in the worktree. I sent no transactions of my own: I played one guest "Solo vs 7 bots" room (room 92), which the game sponsored, and did read-only RPC as a throwaway wallet. I didn't touch `backend/.keys`.

**What I ran**
- **Deployed binary = this tree.** `solana program dump CF654PLX…` gives sha256 `f2c3e25236dda3c0…`. That is the same hash as `backend/target/deploy/crasho.so`, which was built at 19:07 +04, the commit time of `e1fb147`. HEAD's program sources are identical to `e1fb147`. The 64 `Instruction: …` names in the binary match the 64 instructions in `sdk/src/idl/crasho.json`, including `ClaimOwned`, and the binary contains `owned-v1`, `https://crasho.vercel.app/owned/v` and `crasho-v1`. Last deploy slot: 534,821,625.
- **`cargo test`** on a clean `git archive HEAD` copy: **82 passed, 1 ignored**, the same as `qa/round19/REPORT.md`.
- **Devnet Config:** admin `4H2h…` (also the upgrade authority), host `BGjD…`, validator `MTEW…3xzo`, `match_secs` 300, `slot_ms` 10, `rooms` 92 → 93 after my room.
- **Live room 92**, played in hosted Chromium at https://crasho.vercel.app/?online=bots. While it ran I probed the TEE every 25 s as an unrelated random wallet (`judge2/room92-live-probe.json`).
- **After the match:** I read the full TEE history of the room 91 and room 92 RoomSecrets (615 and 3,606 txs), plus the base-layer txs of room 91 and the `/replay/91`, `/replay/92` and `/replay/85` pages.

## Score: 8.5 / 10 (round 16: 8.0)

This is the deepest honest MagicBlock integration I have seen in this event, and nearly every round-16 gap closed on devnet. It is not a 9 for three reasons:
- One headline feature has never happened on devnet. **Zero Core assets have ever been claimed.**
- The tick crank wasted **83% of its executions** in my room.
- The fairness chain still ends in a hot-key-upgradeable, unverified binary. The replay page checks the program against itself rather than against the VRF oracle's own transactions.

## What's genuinely strong (keep)

| Claim | Verified today | Evidence |
|---|---|---|
| **The private TEE street is really private during play** | 12 probes across all of room 92, as a random authenticated wallet: `getAccountInfo(RoomSecret)` = `null`, and `getSignaturesForAddress(RoomSecret)` = **0**. In a mid-match sample, 466 room txs were visible and **none** of them carried the secret's key, so ticks and VRF callbacks are hidden too. One second after the bell the history opens (1,000+ signatures) for audit. | `judge2/room92-live-probe.json` |
| VRF reseed at every Crash | Room 92: **5 `ReseedCallback`s** (opening + 4 Crashes, 80 s apart: 15:29:24, 15:30:05, 15:31:25, 15:32:45, 15:34:05). Every one was signed by the VRF oracle `vrfkf…`, ran through the top-level `Vrf1RNUj…` program, and cost 6,517 CU. Room 91 had the same 5. | `cu.mts` output, `room92-ticks.json` |
| **The replay is consistent with the VRF oracle (checked independently)** | I chained the 5 oracle-signed callback outputs from the TEE history myself (`sha256(seed‖out)` from 32 zero bytes). The result is `5039aa4f…aced36`, which equals the "Final seed" `/replay/92` reads from the program's `crasho-v1` close log. The page reports 216 matches and 0 differences for room 92 (and for 91). | `judge2/replay-92-1280.jpg`, `replay-91-1280.jpg` |
| Magic Action settlement | Room 91, base tx `52DcHuSs…`: signed by validator `MTEW…` (= `config.er_validator`). In one transaction, the delegation program runs `ProcessUndelegation` and then CPIs `SettleRoom` (16,452 CU). `settle_room` accepts only this path or the host at depth 1 (`safety.rs` `settlement`). Room 92's results screen says "Settled on Solana by a MagicBlock Magic Action". | `judge2/live-results.jpg` |
| Crank ticks + bell | Room 92: 600/600 successful `Tick`s, p50 86,925, max **118,248 CU**. Room 91: 600/600, max **112,549 CU**, which matches the round-19 claim exactly. That is down from 325,505 in round 16 (−64%). | `room92-ticks.json` |
| TEE attestation in the client | The HUD shows "Street sealed in TEE · attested" and the results show "Intel TDX quote and challenge verified". `attest.ts` pins the endpoint origin and times out to a visible warning. | `judge2/live-play-2.jpg` |
| Authority model | I found no unsafe path in the program: <br>• `join_home` needs owner or session plus host.<br>• `owner_release_home` and `unjoin_home` work only past a provable room clock, or on a closed system-owned PDA.<br>• `close_room` refuses while a bound Home still points at the room.<br>• `claim_owned` is owner-signed, uses Home seeds from the signer, requires `in_room` to be clear, and increments a seq inside the Home.<br>• VRF callbacks are gated on `VRF_IDENTITY`.<br>• Ticks and the bell are gated through the instructions sysvar. | lib.rs:483-599, 1622-1640, 1670-1713, 2006-2024 |
| Opening resilience | Room 91 retried `base-delegate-1` after `fetch failed`. Room 92 retried an `Account is immutable` reseed. Both rooms opened (29 s for 92). | `/rooms` |

## Round-16 fixes → status

| # | Round-16 fix | Status | Evidence |
|---|---|---|---|
| 1 | Crash reseed must actually happen | **Partly** | It happens now: 4/4 Crashes in rooms 91 and 92. But it is still **server-driven** (account subscription plus a 2 s poll, `rooms.ts:136-168`), not a crank or program trigger. If the server dies mid-match, the reseeds stop silently. |
| 2 | Stop relying on TEE `logsSubscribe` | **Fixed** (by code) | Toasts are derived from account diffs (`63187b3`). I did not re-verify the toasts in my idle run. |
| 3 | Retry the Solana half of opening | **Fixed** | Retries are visible in the `/rooms` entries for 91 and 92. |
| 4 | Owned → real asset | **Partly** | `claim_owned` makes a Metaplex Core CreateV1 call. It is in the deployed binary, and the local-validator simulation passes. **Devnet: 0 claims ever.** All 62 human Homes have claim seq 0. It is owner-paid, so guests can't claim. It is not tied to a Magic Action. |
| 5 | Compute for a full room | **Mostly** | 1 human + 7 bots, live: max 118k CU. 8 humans: local simulation only (214k). |
| 6 | Provably fair replay page | **Fixed, with a caveat** | `/replay/85`, `/91` and `/92` all work. The v1 check compares the program's logged transcript against a TypeScript port of the same draw code (`history.ts:153-195`, `draw.ts:138-193`). It does not compare against the oracle-signed callback txs or the public street history. My independent oracle check (above) passed. |
| 7 | TEE attestation | **Fixed (soft)** | `verifyTeeRpcIntegrity` runs on connect. The game measurement isn't pinned, and nothing binds the attested endpoint to the delegation record's validator (`MTEW…`). |
| 8 | Per-IP room cap | **Fixed** | `capacity.ts`. Reservations are in memory only. |
| 9 | Cross-room insurance + bot farm | **Fixed** | Home journal (`ownership.rs` `reverse`, `record_loss`) and 3 bot thefts per UTC day (`bank_bot`, `check_bot_quota`). The 32-bit tag-collision caveat is documented. |
| 10 | Hydra branch in `scheduled_by_keeper` | **Not fixed** | `lib.rs:2016-2023` is unchanged. Both rooms' ticks run through `eHyd5…` (Hydra), so this branch is the live path. |

## Top 10 fixes, ranked by impact

| # | Fix | Evidence | Exact change | Effort |
|---|---|---|---|---|
| 1 | **Do one real devnet Core claim, and let guests claim** | `homes.mjs` scan: 67 program-owned 912-byte Homes, **claim seq 0 on all 62 human Homes**. 97 occupied pads have held their copy up to 104,072 s (29 h), long past `own_after` (1–24 h, `economy.rs:58-65`), so eligible copies exist. `rescue.ts:80-97` charges the owner. The README says "Never fund a disposable guest". So no judge can see a CRASHO Core asset on devnet today. | (a) Run round-19 checklist item 6 with a funded test wallet. Put the asset address, the Core explorer link and a screenshot in the README. (b) Make the claim sponsored: the server builds `claim_owned` with the host as fee payer, the owner signs (reuse `Offers.approve` and `Budget`), and the host pays rent through a `payer` account separate from `owner` in `ClaimOwned`. Then a guest who holds a copy for an hour can claim in-game. | M |
| 2 | **Fix the tick crank's phase bug: 2,990 failed ticks in one room** | Room 92 RoomSecret history: **600 OK `Tick`s and 2,990 `ReplayedTick` (6054) failures**, 10 failures per second for the whole match. Room 91 had 0. The pattern repeats every 50 slots: fails at +34, +35, +36, +38, +42, then succeeds at +50, which is Hydra's retry backoff (1, 1, 2, 4, 8 slots). Example failed tx `2keFHfs9…` (33,905 CU burned). Cause: `safety.rs:150-156` compares absolute buckets (`slot / 50`). When the crank's schedule phase sits a few slots before a bucket boundary, every scheduled run lands in the previous tick's bucket. Each real tick then arrives about 160 ms late, after five rejected executions. | Replace the bucket test with a minimum gap: `require!(slot >= last + period - period / 5)`. That gives an 80% gap, which still blocks a replay inside the same 500 ms but accepts a crank that is a little early. Store `last` as today. Add a test with a crank phase of 49 slots, and report failed ticks next to CU in `tick-cu.ts`. | S |
| 3 | **Make the replay check against the oracle, not against itself** | `history.ts:166-182`: the v1 path trusts the `crasho-v1` log and recomputes from the outputs that same log contains. The legacy path (lines 69-150) already reads the VRF callback inner instructions from the TEE. | In the v1 path, also fetch the RoomSecret's TEE signatures. Keep the txs whose top-level signer is the VRF oracle and whose inner CRASHO ix is `reseed_callback`. Require them to equal the transcript's `seed` records in order. Add a "VRF outputs signed by `vrfkf…` ✓" row with links. I did this by hand for room 92 (`5039aa4f…` matched), so it works. | S |
| 4 | **Verifiable binary + hardened upgrade key** | `solana program show`: the upgrade authority is `4H2h…`, the same hot key as `config.admin`. No on-chain IDL (`anchor idl fetch` → AccountNotFound). No verified build. Every fairness and "frozen v1 catalog" claim rests on this key (README:76 admits it). | Publish a `solana-verify` build of the tagged commit (Docker `--arch v3` reproducible build), upload the IDL (`anchor idl init`), and put the hash next to the replay page's receipt. Move the upgrade authority to a Squads multisig, or state a freeze date in the README. | M |
| 5 | **Reseed from the crank, not the server** | `rooms.ts:136-168`: the host calls `request_reseed` when it sees `crashes` increase. If the server dies, the reseeds stop and the program accepts it. | In `game::run_tick`, at the siren, set `r.reseed_due`. Have the bell-style one-shot crank (keeper-signed, the keeper as VRF payer) call `request_reseed`, gated on `reseed_due && vrf_pending == 0`. Keep the host path as a fallback. Then the program enforces "a VRF reseed per Crash", and a judge sees VRF + crank with no server in the loop. | M |
| 6 | **Give the Core asset a collection and on-chain traits** | `ownership.rs:100-125`: CreateV1 with no collection and no plugins. The update authority is the asset PDA itself. Anyone can mint a Core asset called "Mertpooh" with the same URI, and a wallet or marketplace can't tell it apart. | Create a CRASHO Core Collection once (update authority = a `["collection"]` PDA). Pass it in CreateV1, signed by that PDA. Add an `Attributes` plugin (catalog v1, id, tier, coin, rate) so the traits are on chain rather than only at the Vercel URI. | M |
| 7 | **Make Owned a two-way bridge** | Export only: there is no instruction that takes an asset back into a Home. | Add `import_owned`: the owner signs, Core `BurnV1` (or `TransferV1` into a program vault PDA) runs, and the copy lands in Bench or Cold with `OWNED_BIT`. A wallet asset that you can play with again is what turns "Steal it, hold it, own it" into on-chain value. | M |
| 8 | **Bind attestation to the validator that holds the room** | `attest.ts` verifies the endpoint's quote only. `ui.ts:59-63` prints "attested" without checking that the room, avatars and secret are delegated to `MTEW…`. The admin could re-point `er_validator` through `update_config` (lib.rs:172-191). | After attestation, read the room's and secret's delegation records on base and require `validator == config.er_validator == the identity the attested TEE reports`. Show the validator and measurement in Proof. Warn if they differ. | S–M |
| 9 | **Close or prove the Hydra branch** | `lib.rs:2016-2023` accepts `[Hydra trigger(crank PDA of keeper and room), crasho::tick]` from any transaction. Both live rooms tick through Hydra (`eHyd5…`, signer `EMArt…`). | Ask MagicBlock whether a user tx can carry the trigger. If it can, also require `prev.accounts` to include the Hydra executor as signer, or a keeper-derived signer. Add a negative test that a user-built `[trigger, tick]` simulation fails on devnet-tee. | S |
| 10 | **Measure an 8-human room on devnet** | The 214k CU peak is a local simulation (`qa/round19/REPORT.md`). The live data is 1 human + 7 bots only (max 112–118k). | Run 8 guest tabs (or the e2e script) in one PvP room with full pads and one Send It each. Publish `tick-cu.ts` output with the failed-tick count (see fix 2). | S |

## Notes (lower priority)

- **Room 91 economy:** bot seat 4 finished with 19,009,916 Wen against about 25k–118k for everyone else, presumably from a revealed Insider (60–80k Wen/s). Bots chase only revealed Insiders (`bots.ts:432,499`), so this isn't a leak. But one Insider decides the whole match; that's for the gameplay judge.
- **The results screen** shows each player's net worth, which is a different figure from the server's `wen` for the same seats (72,201 against 60,188 for the winner). Label it.
- **Prices:** the devnet oracle shows BTC $47,342 and ETH $1,564 (`live-play-2.jpg`). Make sure the UI says these are devnet feeds, or judges will question the "live market".
- **README claims I checked and found true:**
  - 1,114-byte secret for a 300 s match.
  - Owned copies can't be stolen.
  - The Insider is in the secret and revealed within 6 m.
  - "No update instruction" for Core assets.
  - Rescue rules.
  - Sponsorship caps.

**Bottom line for a MagicBlock judge.** Every rubric MagicBlock feature is live on devnet, and the privacy story is real: VRF-seeded hidden state, sealed in the TEE, opened afterwards and shown to be consistent with the oracle. Two things block a 9:
- A judge cannot see a single CRASHO Core asset on devnet.
- The crank quietly retries five times per tick in some rooms.

Fixes 1–3 are about a day of work and would take this to 9.
