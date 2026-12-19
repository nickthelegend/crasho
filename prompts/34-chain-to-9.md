# Round 23: chain to a 9

Read `qa/round20/judge-2-chain.md` (chain judge, 8.5/10) and do its top 10, in this order. HEAD is deployed
(program, server, game). **Another build session is running in this worktree at the same time** (round 22, UI,
`prompts/33-ui-polish-2.md`): it owns `game/src/ui/*`, `game/src/render/*`, `game/src/game/*`, `game/src/main.ts`,
`game/src/opening.*` and `game/src/online/{ui,match,index,home,arena}.ts`. You own `backend/**` and, in `game/`, only
`src/replay/*`, `src/online/{attest,rescue,network,history}.ts` and new files you add (e.g. `src/online/proof.ts`).
If you truly need a change in one of its files, keep it to the smallest call-site edit and list it in your report.
Run the full checks at the end; if a failure is in the other session's files, say so instead of "fixing" it.

1. **Sponsored Core claim (fix 1b).** `ClaimOwned` gets a `payer` separate from `owner` (the host pays fees and rent;
   the owner still signs and must be the Home's owner). The server builds the claim tx with the host as fee payer,
   the owner signs (reuse `Offers` and `Budget`), the server co-signs. My Base gets a "Claim as a Solana asset" button
   with the Core explorer link afterwards. Claude will do one real devnet claim after deploy (fix 1a) — write
   `backend/scripts/claim-once.ts` that Claude can run with a fresh test wallet (pass a key path; never print keys).
2. **Tick replay guard (fix 2).** Minimum-gap test (`slot >= last + period - period/5`) instead of absolute buckets,
   a test with a crank phase of 49 slots, and failed-tick counts next to CU in `scripts/tick-cu.ts`.
3. **Replay checked against the oracle (fix 3).** The v1 path also reads RoomSecret's TEE signatures, keeps the
   oracle-signed `reseed_callback` txs and requires them to equal the transcript's seed records in order; a
   "VRF outputs signed by <oracle> ✓" row with links. Keep `/replay/85` and `/replay/91` working.
4. **Verifiable build + IDL (fix 4).** Make the build reproducible for `solana-verify` (Docker, `--arch v3`) and
   write the exact commands Claude runs to upload the IDL and the verify record; README states plainly that the
   program stays upgradeable by one key during the hackathon. No multisig, no freeze.
5. **Crank-driven reseed (fix 5).** At the siren the program sets `reseed_due`; the keeper-signed one-shot crank
   calls `request_reseed` when `reseed_due && vrf_pending == 0`; the host path stays as fallback. Layouts readable
   (spare bytes only, offset test).
6. **Core collection + on-chain traits (fix 6).** A CRASHO Core Collection under a `["collection"]` PDA, passed in
   CreateV1, plus an `Attributes` plugin (catalog v1, id, tier, coin, rate). Include the one-time collection-create
   instruction and the command Claude runs.
7. **Import Owned back (fix 7).** `import_owned`: owner signs, Core transfer into a program vault PDA (prefer
   transfer over burn so it can go back out), the copy lands in Bench or Cold with `OWNED_BIT`. Tests both ways.
8. **Attestation bound to the room (fix 8).** After attestation, read the room's and secret's delegation records
   and require `validator == config.er_validator ==` the attested identity; show validator and measurement in Proof
   (put the Proof content in `src/online/proof.ts`); warn on mismatch.
9. **Hydra branch (fix 9).** Require the Hydra executor (or a keeper-derived signer) in `prev.accounts`; add a
   negative test that a user-built `[trigger, tick]` fails (local, and a devnet-tee simulation if it needs no host
   key).
10. **8-human devnet measurement (fix 10).** Write the script that opens one PvP room with 8 guest clients, full pads
    and one Send It each, and prints `tick-cu.ts` output with failed ticks. Claude runs it.
Also the notes: label net worth vs Wen on results (smallest edit), and say "devnet price feeds" where prices show.

Rules: never deploy, never send devnet transactions with the host key, never open `backend/.keys`, don't commit.
All checks pass (`cargo test`, backend `npm test` + `npx tsc --noEmit -p .`, game `npx tsc --noEmit`, `npm test`,
`npm run build`). `qa/round23/REPORT.md`: fix → change → evidence, plus the exact ordered deploy/verify list for
Claude (program upgrade, one-time collection create, IDL upload, verify, server, game, claim-once, 8-human run).
Stop every process you start, and kill only those.
