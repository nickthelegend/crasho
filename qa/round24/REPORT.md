# Round 24 · Built on MagicBlock

**Release status** — Local validator and ER checks passed. Devnet was read-only. No deploy, host transaction, key-directory access or commit. The new mint, game and production receipts await Claude’s release. [Both](../../README.md) [READMEs](../../backend/README.md) link to existing devnet evidence and identify the pending items.

## What changed and how to verify it

| Product | Change | Evidence |
|---|---|---|
| [Ephemeral SPL](https://docs.magicblock.gg/pages/ephemeral-spl-token/quickstart) | A private treasury pays fixed prizes to single-use eATAs, then withdraws and forwards to each player’s canonical SPL account. Guest and wallet players use the same path. My Base reads the confirmed ATA and links the mint and account. | [Local transactions](products-local.txt) include delegation, ER transfer, base withdrawal and a 5 WEN balance after restart and explicit retry. [Devnet reads](devnet-read.txt) confirmed the eSPL executable on both layers. Private visibility still needs a live TEE test. |
| [Ephemeral Accounts](https://docs.magicblock.gg/pages/ephemeral-rollups-ers/introduction/ephemeral-accounts) | The delegated keeper sponsors all eight Avatars at their existing PDAs. The host waits for them before play. The program checks room status at creation and close. Recovery retains the legacy release path. | [Local balances](rent.txt) and [repeat run](products-local.txt). The harness decoded all eight Avatars, checked the human authority, closed the accounts and checked the keeper refund. |
| [SOAR](https://docs.magicblock.gg/pages/tools/open-source-programs/SOAR) | The session quote registers the owner and Week entries. The settlement worker submits cumulative points and unlocks achievements. Leaderboard → This week reads the descending SOAR top 20 and links each player’s score list. All time retains lifetime profiles. | [Local run](products-local.txt) against the devnet SOAR program image created two boards, enrolled a guest, submitted 321, unlocked five achievements and added 123 through the worker for 444. Restart preserved the result. [Tests](../../backend/tests/round24.test.ts) check transaction substitution, rank ties, failed payouts, restarts and claim confirmation. |
| [Magic Router](https://docs.magicblock.gg/pages/ephemeral-rollups-ers/introduction/magic-router) | The browser and SDK route public Home, Week and profile reads with direct fallback. Proof reads the room’s Week through the router and displays its current room count only on a valid response. | [Routes](routes.json) advertised US, Asia and EU, omitting the configured TEE. [Read comparison](devnet-read.txt) is ordered Solana, router, authenticated ER. The keeper failed through the router. [Fresh probe](tee-read.txt) read Week 2971 with 61 rooms and verified a TEE challenge directly. |
| Proof and replay | The shared sheet groups labeled host receipts with successful room-specific instructions and verified callbacks. It distinguishes a Delegation Program settlement CPI from a host fallback. New links come from the room journal and chain history. | [Devnet room 91](replay-read.txt) returned 216 matching checks, zero differences, five signed callbacks and a Magic Action. [Render check](../../game/tests/round24-sheet.mjs) shows all 33 feed links and rejects another room’s saved receipts. |

The router check used a public endpoint with no token. The configured TEE is absent from its routes. Authenticated gameplay, state subscriptions, oracle and private payments stay on the pinned TEE. Transactions with base-only signatures, blockhashes, accounts or delegation semantics stay on Solana. Explorer links omit credentials. TEE history may require authenticated access. A successful endpoint challenge today cannot retrospectively attest room 91.

## Settlement and trust boundaries

- **Prize policy** — Positive human scores earn 5, 3 and 1 WEN in descending order of settled match points, then deliveries, then ascending seat. Bots and zero scores receive no tokens. The human podium can differ from the eight-seat game ranking. WEN is a devnet-only SPL mint with zero decimals, host authority and an initial 1,000,000 tokens. In-game Wen is separate.
- **Custody** — The host controls the treasury and relay through domain-separated keys derived from the persistent host key. SDK 0.18.0 requires the withdrawing owner’s signature. The host and relay sign the private transfer and undelegation together. After commit, withdrawal, forwarding to the player, closure of the relay ATA and a room/seat memo share one base transaction. A spent relay requires the confirmed host receipt on retry. The public withdrawal reveals recipient and amount. No player secret is sent to the server.
- **Evidence** — Room stays 2,160 bytes and Avatar stays 362. The first spare byte of each Runaway is at account offset `8 + 856 + 24 × seat + 22`. The bits record a cleared ride (1), defensive tag (2), new Owned copy (4) and permanent banked theft (8). Replacing a Runaway preserves them. Rust tests exercise the four events and pin offsets. The SDK reads old zeroed padding. No layout migration is needed.
- **Achievements** — The server uses the settled Room on Solana. A confirmed sponsored Core claim proves ownership even if the hold matured between rooms. The worker checks signature status and Core program ownership before awarding credit. It associates the claim with that owner’s latest recorded settled room and labels it as a subsequent claim. This does not establish where that particular copy originated. Historical claims and direct claims outside the sponsor are not indexed.
- **Recovery** — One server writes `magicblock.json` on the durable volume. It saves the settled input before closure, fixes each cumulative SOAR target before submission, checks current chain state and retries unfinished work every 15 seconds. Repeated worker failures appear in logs, `/health` and `/proof/:id`. My Base distinguishes an absent ATA from an RPC failure. Preserve the volume and host key. SOAR and WEN trust this host to issue the corresponding rewards. A lost acknowledgement can leave an intermediate signature absent from the journal.
- **Privacy check still required** — The local ER exercised actual eSPL and permission instructions. Its runtime cannot establish TEE confidentiality or prove that authenticated relay access works on the public validator. Verify both before announcing the feature.

## Host lamports

The repeatable comparison used two fresh Agave 4.5.0-rc.1 ledgers and the same standalone `open_room` instruction, with the old account list on the older build. The fee payer debit equals the sum of other account credits plus the fee in each transaction.

| Scope | Before | After | Reduction |
|---|---:|---:|---:|
| Solana rent funded at open | 43,207,680 | 15,924,480 | 27,283,200 |
| Transaction fee | 5,000 | 5,000 | 0 |
| Host debit at open | 43,212,680 | 15,929,480 | 27,283,200 |

**0.0272832 SOL less refundable capital per open room** equals eight times 3,410,400 lamports. Previously that rent came back at close. The ER keeper balance went from 201,064,880 to 200,956,848 and back to 201,064,880. Its temporary deposit was 108,032 lamports. This comparison excludes VRF, delegation, Homes, the street archive, cranks and rewards. It does not establish a net full-match saving.

Separate local host debits were 6,543,480 for a session plus new SOAR player and entry, 7,333,000 for five unlocks and 11,344,160 for a score submission plus first WEN payout. Some accounts persist. The previous ELF hash matched Round 23. The tested SBPF v3 ELF was 1,078,368 bytes with SHA-256 `c88f882a6c8df4a3223a766be4c2d7db003abf0d01dae8aa764a5924e3fcc796`. Concurrent gameplay changes were present in this checkout. Rebuild the reviewed revision for release.

To reproduce from `backend`, point `VALIDATOR` to solana-test-validator, `ER_BINARY` to the native ephemeral-validator binary (tested 1.1.1), `MB_DUMPS` to its local dumps and `SOAR_SO` to the devnet program dump. Use the prior Round 23 ELF as `BEFORE_SO`. The script generates disposable wallets and stops its own children.

```bash
scripts/build-v3.sh
TEST_WEN=1 RUST_LOG=warn node --import tsx scripts/rent-local.ts "$BEFORE_SO" target/deploy/crasho.so
```

The ER part delegates a seeded fixture, creates and closes the runners via an abort, then exercises the reward worker with a separate synthetic settled snapshot. The scores, unlocks, balances and transfers are actual local program results. A full live match with the new programs remains a release check.

## Checks

| Directory | Command | Result |
|---|---|---|
| backend | `cargo test` | 93 passed, one snapshot workload ignored by default. It also passed separately using a fresh authenticated Market read. |
| backend | `npm test` | 49 passed |
| backend | `npx tsc --noEmit -p .` | Passed |
| game | `npx tsc --noEmit` | Passed |
| game | `npm test` | 107 passed |
| game | `npm run build` | Passed, 2,121 modules |
| game | `node tests/round24-sheet.mjs` | Passed under Vite SSR. A browser screenshot check was unavailable because headless Chrome could not start. |

The rebuilt Anchor IDL compared byte-for-byte with the checked-in SDK JSON. `git diff --check` passed. The managed validators and preview were stopped.

## Claude’s ordered release checklist

1. **Prepare the matching artifacts.** Use a clean, reviewed, published revision containing the new files. Follow [Round 23’s release preparation](../round23/REPORT.md#claudes-ordered-release-checklist) from `backend` to set `REV`, `ADMIN` (path), `PID`, `RPC`, `REPO`, `SOLANA_CLI`, `OUT`, `VPS` and `CRASHO_SERVER`. Confirm devnet, upgrade authority, existing Config host, Core collection and escrow funding. Re-run the checks above, compare the IDL and make the verified build with `scripts/verified-v3.sh "$REV"`. Preserve the current image and back up the data volume. Keep the existing host wallet on the VPS.
2. **Drain and upgrade.** Pause matchmaking at the proxy, let all live and recovering rooms close and stop the old server. Use the admin to upgrade the existing program with the verified ELF. Run `npx tsx scripts/dev/program-check.ts` until base bytes match and the ER recognizes `SpawnRunners`. Follow [Round 23 steps 3 and 4](../round23/REPORT.md#3-upload-and-fetch-the-idl) using `anchor idl upgrade`, fetch and compare the IDL, compare program hashes and verify the published revision. Do not reinitialize Config or the collection.
3. **Stage the server and run setup once.** From `backend`, include the setup script in the archive. Keep the existing proxy configuration, key mount and Docker volume. The one-time command accepts a keypair path only and reports public addresses and signatures. Save those public receipts. Run it a second time to check idempotence. Stop if the mint, treasury permissions, TEE quote, SOAR authority or board checks fail.

```bash
git -C .. archive "$REV" backend/deploy backend/server backend/sdk backend/scripts/setup-products.ts backend/package.json backend/package-lock.json backend/tsconfig.json backend/.dockerignore | ssh "$VPS" 'cd /opt/hk/crasho && tar xf -'
ssh "$VPS" 'cd /opt/hk/crasho && docker compose -f backend/deploy/docker-compose.yml build crasho'
ssh "$VPS" 'cd /opt/hk/crasho && docker compose -f backend/deploy/docker-compose.yml run --rm --no-deps crasho npx tsx scripts/setup-products.ts /keys/host.json'
```

4. **Bring up one writer and publish the client.** Run the following, verify the mint and game against setup output, then follow [Round 23 step 6](../round23/REPORT.md#6-publish-the-game) with the matching `VITE_CRASHO_SERVER`. Check `/quota` before inviting test wallets. Allow controlled smoke traffic first.

```bash
ssh "$VPS" 'cd /opt/hk/crasho && docker compose -f backend/deploy/docker-compose.yml up -d --wait crasho'
curl -fsS "$CRASHO_SERVER/health"
curl -fsS "$CRASHO_SERVER/rooms"
curl -fsS "$CRASHO_SERVER/week"
curl -fsS "$CRASHO_SERVER/quota"
```

5. **Prove a real match.** Use a fresh guest in Solo and three funded-by-sponsor human seats in PvP. Verify all eight Avatar PDAs exist on the ER only, real movement and the keeper refund. Record session, room, secret delegation, TDX verification, both VRF paths, Hydra, SOL and the settlement CPI. Check the public Week via the router. Compare `/proof/$ROOM` with the live panel and `https://crasho.vercel.app/replay/$ROOM`. Require zero replay differences. A manual settlement must be labeled as such.
6. **Check custody and retries.** For each positive podium score compare the pre/post SPL amount at `/home/$OWNER` with the canonical ATA in Explorer and inspect the eSPL delegation, ER transfer and withdrawal. Verify the unrelated TEE identity cannot read private balances while the correct identity can. Check that guests control their destination wallet. Restart the service once and confirm no duplicate payout or score, no failing rooms and no pending rewards.
7. **Check SOAR and Core.** Compare all linked Week entries to cumulative settled points. Earn a permanent steal, a ride, a tag and an Owned copy. Use [Round 23’s disposable-wallet claim](../round23/REPORT.md#7-run-one-real-sponsored-claim) and confirm the asset, claim and achievement links only appear after confirmation. Record the fresh room links in both READMEs, check the public replay and resume matchmaking.
