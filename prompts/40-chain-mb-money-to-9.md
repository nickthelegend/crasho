# Round 28B: on-chain, MagicBlock use and making money to 9/10

Judges on the live build (HEAD 712d5f8): on-chain **7.8** (qa/round27/judge-2-onchain.md), MagicBlock **8.1**
(qa/round27/judge-3-magicblock.md), money **4.0** (qa/round27/judge-4-money.md). Read all three reports fully.

## Do, in this order
1. **Closing instant** (on-chain #1): one guard - LIVE and `now < ends_at` - on every scoring mutation (Step, Grab,
   Place, Collect, liquidation, callback scoring); pending VRF inventory reconciliation allowed without points. Tests
   for last second, equality, late Bell, host recovery.
2. **Send It active exposure** (on-chain #2): persist remaining seconds at release, resume only on live observation,
   evaluate the boundary price before survival points. Tests.
3. **Versioned replays** (on-chain #3, MB #1): commit a rules version + catalog digest in the transcript; old archives
   pick the decoder from verified deployment slots (upgrade slot 534863762 changed the street; earlier ones too if any);
   unknown ranges = "unsupported", never pick by which output matches. Rooms 91, 109, 110 must verify 216/216 in CI
   with real archives as fixtures.
4. **Settlement authorizes rewards** (on-chain #4, MB #4): at settlement the program writes a program-owned per-room
   entitlement (owner, seat, week, score delta, badge bits, prize units, consumed flag). The WEN payout and SOAR
   submission consume it exactly once; the server can no longer choose winners. Prize rule (MB #8, money #6): a human
   earns a podium prize only with a qualifying settled event (≥ 1 banked delivery or steal); published in the rules.
5. **Weekly ranking correct** (on-chain #5) and **reserve sponsorship before opening** (on-chain #6, money #2): reserve
   the whole room's measured cost (~0.036 SOL Solo, measure PvP) against wallet/IP/day/global float atomically before
   open_room; reconcile after settle. /quota uses the measured figure.
6. **No predictable bot failures** (on-chain #7): bots check level, vault, stun, lock and range before sending Step/Grab.
   Target: < 0.5% failed ER txs per room (rooms 109/110 had 2.8-5.5%).
7. **Market → wave transparency** (MB #3): record the oracle window end, sample, bp change and roll in the transcript;
   replay shows "SOL −0.8% in 30 s → Mega Crash".
8. **Contested drop + base draw in replay** (MB #7) and **fast verification** (MB #9: persisted public index of
   callbacks/bell/settlement per room, /proof/<room> for every closed room, replay verdict < 3 s).
9. **Avatar lifecycle off deprecated instructions** (MB #10): no deprecation warnings in spawn/despawn logs.
10. **Making money - a real devnet slice** (money #1, #3, #4, #5): "Host a heist" sponsored rivalry nights.
    - Server: quote (booking id, sponsor pubkey, fixed treasury, 0.01 devnet SOL, expiry, room cap, banner choice from
      existing art), verify the finalized System transfer + memo on devnet (signer, amount, recipient, memo, window,
      single use; reject wrong/expired/reused), bind the booking to a scheduled PvP room (min 4 registrations, invite
      link, explicit bot count, cancel/refund below minimum), "Sponsored by …" in lobby/recap and a banner on the street,
      attendance = enrolled non-bot owners with a qualifying settled event, a public recap receipt (payment, room,
      settlement, awards). Clearly labelled devnet test, no monetary value.
    - Client: create game/src/online/booking.ts exporting `openBooking(): void` - a sheet with the offer, wallet-signed
      payment, status and the recap link (≤ 25 words default view, icon/number style like round 26 modals). The other
      session adds the title button that imports it.
    - BUSINESS.md: one consistent model (first customer = community/creator buying heist nights; later: battle-pass
      cosmetics, Core skin marketplace fee), unit economics from measured costs, KPIs recorded by the server
      (invite → join → qualified finish → return), mainnet gate. Fix the contradictions between BUSINESS.md,
      EARNING.md and ECONOMY.md (merge into BUSINESS.md).
    - Prove it once locally against a real local validator/ER (no mocks): quote → pay → verify → room → recap.

## Files you own (a parallel session owns the UI)
backend/**, game/src/replay/**, game/src/online/{network,rescue,sponsor,history,magicblock,booking}.ts (+ new files you
create under game/src/online/ for booking), docs (*.md at repo root). Do NOT edit game/src/{ui,render,game,market}/**,
main.ts or other game/src/online files; if the client must change there, write the exact change in your REPORT for
Claude to apply.

## Checks
backend: `cargo test`, `npm test`, `npx tsc --noEmit -p .`; anchor IDL rebuilt and committed JSON matches; game:
`npx tsc --noEmit`, `npm test`, `npm run build`. qa/round28b/REPORT.md: each item → change → test/evidence, the failed-tx
rate method, the booking demo transcript, and Claude's ordered deploy checklist (program upgrade, IDL, server, any
one-time setup). No deploy, no commit, no keys, no devnet transactions. Stop every process you start.
