# Round 19: MagicBlock depth a judge can see (chain 8.0 → 9)

The round-16 chain judge (`qa/round16/judge-2-chain.md`, read all of it) scored 8.0. Its fixes 1–3 are done
(commits 166622c, 63187b3: per-Crash VRF reseed from the room's siren counter, toasts from account diffs, retried
Solana opening). Do its fixes 4–10 and N4–N5, so a MagicBlock judge sees every primitive doing real, checkable work.

You may edit `backend/programs/crasho`, `backend/sdk`, `backend/server`, `game/`. Claude reviews, commits and deploys
the program and server; you never deploy, never send devnet transactions with the host key, and never open or print
anything under `backend/.keys`. Owner rules for the game UI: keep fonts, logo, Mertpooh, title, buttons, modals, lobby,
art and everything earlier rounds added. Program account layouts that already exist on devnet (Home, Profile, Week,
Config) must stay readable: append fields only into reserved padding, or version them with a migration and tests.

## Do

1. **Owned becomes a real asset** (fix 4): a creature that becomes Owned can be claimed by its owner as a **Metaplex
   Core** asset in their wallet (devnet mpl-core `CoREENxT6tW1HoK8ypY1SxRMZTcVPm7R94rH4PZNhX7d`), minted by the program
   through a PDA authority (either in the settle Magic Action or as an owner-signed `claim_owned` on Solana — pick the
   one that works with MagicBlock's undelegation and say why). The asset's name/URI point at the creature (use the
   hosted art under https://crasho.vercel.app). A claimed copy leaves the steal set. Show it in My Base with an
   explorer link. Freeze the catalog (N4): IDs and tiers are versioned so a redeploy can't silently reprice an asset.
2. **Compute headroom** (fix 5): cut the tick (alternate `mature` and listings by `ticks & 1`, avoid re-serialising all
   8 Avatars each tick — zero-copy or touch only changed ones). Measure with the existing tick-cu tooling against the
   program tests / a local validator, and report before/after for a 1-human and a worst-case 8-human, 12-pad,
   Send-It-heavy room. Target: worst case under 75% of the 400k cap.
3. **Provably fair replay** (fix 6): keep the released RoomSecret's final seed and every reseed input checkable (emit it
   in GameOver or keep it in the committed room data), and ship `/replay/<room>` in the game: it fetches the room's
   history from devnet, recomputes every listing / Insider / vault draw from the VRF outputs with the same code as the
   program (port it or compile it), and shows a green "matches" or a red diff per draw. Unit-test the recompute against
   the program's own draw function on fixed seeds.
4. **TEE attestation in the client** (fix 7): call `verifyTeeRpcIntegrity` (in `@magicblock-labs/ephemeral-rollups-sdk`,
   `lib/access-control/verify`) for `devnet-tee` when an online room connects; show "Street sealed in TEE · attested"
   (with what was verified) on the HUD/results, and a visible warning if it fails. No fake badge if verification can't
   run in the browser — then do it on the server and expose the verified result via /health with a timestamp.
5. **Abuse limits** (fixes 8, 9): at most one live or starting room per IP and per owner (others wait in the queue with
   a shown position); insured-loss reciprocity stored on the Home so it spans rooms; copies taken from bot Homes don't
   count toward Owned or the Week (or are capped per wallet per day).
6. **Hydra branch** (fix 10): require the keeper-derived executor in the preceding trigger, or drop the branch if the
   crank runs top-level; add an attack test.
7. **Owner rescue for a base-bound Home** (N5) in the existing Rescue flow.
8. Update README / docs claims to match exactly what is real.

## Proof

- `cargo test` with new tests for every rule above; backend `npm test` and `npx tsc --noEmit -p .`; game
  `npx tsc --noEmit`, `npm test`, `npm run build`.
- `qa/round19/REPORT.md`: CU before/after table, the replay page working against an already-settled devnet room (e.g.
  room 85 or 86; read-only), the attestation result, and a list of exactly what needs Claude's program/server deploy
  to go live and how Claude should verify each item on devnet afterwards.
- Don't commit or deploy. Stop every process you start.
