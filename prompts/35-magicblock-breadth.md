# Round 24: every MagicBlock product that fits, used for real

CRASHO is entered in MagicBlock Solana Blitz v11 ("Play the Market"); the rubric rewards technical depth and how
compellingly it shows what's possible on Solana with MagicBlock. Already live and verified on devnet: Private
Ephemeral Rollup (TEE, permission program, auth tokens, `verifyTeeRpcIntegrity`), VRF on base and on the rollup
(a reseed per Crash), Hydra cranks, session keys, Magic Actions (settlement via `MagicIntentBundleBuilder`), the
MagicBlock Pricing Oracle (Pyth Lazer `PriceUpdateV2` feeds read on the rollup), and (round 23) Core claims. Read
`backend/README.md`, `qa/round20/judge-2-chain.md` and `qa/round23/REPORT.md` first. Docs: https://docs.magicblock.gg
(`/llms.txt` lists every page; read the quickstart of each product below before coding; SDK 0.18.x matches the
public validators).

Add the four MagicBlock products that are documented but unused, each doing real work in the game, never a
decorative call:

1. **Ephemeral SPL tokens** (program `SPLxh1LVZzEkX99H6rqYizhytLWPZVV296zyYDPagv2`, SDK `delegateSpl`, `transferSpl`,
   `withdrawSpl`). A devnet "WEN" SPL mint (no money, devnet only, mint authority = a program PDA or the host). At
   settlement each room's podium prize (from the match's own points, fixed small amounts) is paid as ephemeral SPL on
   the rollup — private transfers inside the TEE — and withdrawn to the player's Solana token account. Guests get
   theirs to the guest wallet; My Base shows the WEN balance with explorer links. Fail loudly if the program or API
   is unavailable; never fake a balance.
2. **Ephemeral Accounts** (`#[ephemeral_accounts]`, sponsor/eph, `create_ephemeral_*`/`close_ephemeral_*`). Move a
   per-room account that never needs to exist on Solana (e.g. per-seat Avatars or a per-room scratch/event account)
   to ephemeral accounts so a room costs the host less base rent. Measure the host's lamports per room before vs after
   on a local validator + ER if possible, and state the saving honestly.
3. **SOAR** (`@magicblock-labs/soar-sdk`): a CRASHO game with a leaderboard for the Week and achievements earned from
   real on-chain match results (first banked steal, rode a Crash, defended a raid, an Owned copy, a Core claim). The
   server submits scores after settlement; the leaderboard panel reads SOAR and links each entry.
4. **Magic Router** (`https://devnet-router.magicblock.app`, `ConnectionMagicRouter`): use it in the client and SDK
   wherever a transaction or read can go either to Solana or the rollup and the router supports it (check whether it
   serves the TEE validator with auth tokens; if it doesn't, use it only for the public paths and say so in the README).

Then a **"Built on MagicBlock" proof sheet** — inside the existing Proof panel and on the `/replay/<room>` page —
listing every MagicBlock product this room used with a live link from THIS room (delegation tx, VRF requests and
callbacks, crank, oracle feed accounts, TEE attestation result, Magic Action settlement, eSPL payout txs, SOAR
entry, Core asset). Update `backend/README.md` and the root README with a feature table: product → what CRASHO does
with it → where in code → a devnet proof link.

Rules: account layouts stay readable by the deployed SDK (spare bytes or new accounts only, offset tests). Keep
fonts, logo, Mertpooh, title, buttons, modals, lobby and art; any new UI uses the existing components. Never deploy,
never send devnet transactions with the host key, never open `backend/.keys`, don't commit. For one-time setup
(WEN mint, SOAR game, leaderboard, achievements) write scripts Claude runs, taking key paths only and never printing
keys. All checks pass (`cargo test`, backend `npm test` + `npx tsc --noEmit -p .`, game `npx tsc --noEmit`, `npm test`,
`npm run build`). `qa/round24/REPORT.md`: product → change → evidence, plus the ordered deploy/setup/verify list
for Claude. Stop every process you start, and kill only those.
