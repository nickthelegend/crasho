# Round 12 · Devnet follow-up

19 December 2026 UTC · Solana devnet and MagicBlock rollup · [Offline verifier](verify.mjs)

## 1. Bot catch in solo room 68

**Seat 4 caught runaway 1, creature 3, in rollup slot 1089149125.** [Decoded transaction and prediction](catch-68-1.json) · [Host log](solo-host.log) · [Solo room receipt](solo1/room-68.json) · [Solana settlement](https://explorer.solana.com/tx/3J1GxxpMGuTcDrDTEUH2ZHnLpkUj9iiX4HyrMx8CxwVb7RzDqt2PGPBBrShFYBAJ4DRvvfUAznEzfeRmfQ3JCxRT?cluster=devnet)

The confirmed MagicBlock rollup signature was `Vrz9ZiFTfn1gABFrcGSeeC7W6bVXvsH4VSzLz4LSuT3A7r4p4jSdpLoqw1egpXA6Lrkpjjjc9BQms9wdwr22uFy`. The [reader](chain.mjs) checks the host fee payer, the seat's avatar PDA, a successful transaction and the decoded RunawayCaught event. Rollup history requires an authenticated ER connection. The base explorer link above is for settlement.

| Check | Observed value |
|---|---|
| Launch position and time | (119, 781) dm at Unix 1797649547 |
| Bot prediction at submission | (0, 518) dm at 03:05:57.238 UTC |
| Program route at transaction block time | (0, 518) dm at Unix 1797649557 |
| Bot position and range | (0, 516) dm, street level, 2 dm away within 11 dm |
| Error in predicted target | 0 dm |

The event carries the seat and runaway ID. It does not emit coordinates. The program position above is independently reconstructed using the [Rust route](../../backend/programs/crasho/src/logic.rs#L128) at the recorded block time. The 268 dm gate leg left 22 dm of the 290 dm travelled. The program's successful range check is the direct on-chain evidence.

Round 11 found no bot catch after five liquidations. [The old samples](../round11/browser.jsonl) include room 61 at 21:29:52 UTC with the target already at z=241 and the closest bot at z=556, beyond the old 250 dm pursuit cutoff. No failed catch transaction was needed to explain that missed opportunity. [bots.ts](../../backend/server/src/bots.ts) now sends the closest empty-handed, uncommitted bot to the first legal street position during approach. It stays clear of imminent lava and rereads the avatar, slot identity, current position and imminent second boundary before signing. The first solo test produced the catch. The human used the [normal UI](solo1/browser.jsonl). No price, position or liquidation was injected.

**Repeat in room 71.** During the solo timing pass, seat 2 caught runaway 1, creature 4. The [host trace](fps-host.log) and [independent readback](catch-71-1.json) give ER slot 1089243119 and signature `4bZZv9Fevi5VNzMaWS2a7X7LrQjTjcgnBk4dekAgCXDnBMHeZBhKnnTtrhKX4YXJ3qXGm99keQyiFC3THirpFXkE`. Its prediction and reconstructed position again matched at (0, 518) dm. The bot stood at (3, 516) dm, 3.61 dm away. Both observations used the same approach from (119, 781), so this establishes repeatability there, not a catch rate across all launch points.

## 2. Start exhaustion, escalation and release

[Outage instructions](DRILL.md) · [Port refusal](closed-port.log) · [Host trace](drill-host.log) · [Raw API and WebSocket timeline](wallet/events.jsonl) · [Escalation snapshot](escalated.json) · [Transaction readbacks](wallet/proofs.json)

Room 69 was a real delegated, seeded PvP room. The off-by-default devnet switch in [host.ts](../../backend/server/src/host.ts) sent the prerequisite SDK status reads for start and abort to a closed loopback port for 45 seconds. The reads failed at the transport layer before a write. No on-chain rejection or signature is claimed for those failed reads. [reliability.ts](../../backend/server/src/reliability.ts) classifies these transient errors. [index.ts](../../backend/server/src/index.ts) preserves the operator alert and gives an escalated transport failure one final delayed recovery pass. Permanent errors and an exhausted final pass stay escalated.

| UTC | Evidence |
|---|---|
| 03:11:20.029–03:11:30.600 | Open 69, join both Homes, delegate, seal, then successfully retry one naturally occurring immutable reseed preflight. |
| 03:11:30.746 | Begin the 45 s cut. The independent SDK observer sees both Homes bound to `9BseRckhJpV7FTUtmU9bVw3AN3QVhzD58AUnRiZZirnP`. |
| 03:11:30.777–03:11:50.051 | All six start attempts fail. Both browsers receive the room failure and the API shows recovering. |
| 03:11:50.299–03:12:10.274 | All six initial abort reads fail. The host logs RELEASE UNVERIFIED. |
| 03:12:10.726 | GET /rooms shows escalated. Both bindings remain intact. |
| 03:12:15.746–03:12:22.455 | Cut expires. Delayed recovery starts and the observer sees recovering again. |
| 03:12:22.948 | AbortRoom succeeds at ER slot 1089187673. |
| 03:12:23.654–03:12:23.872 | ReleaseHomes in two groups at ER slots 1089187744 and 1089187766. The first includes both player keys. |
| 03:12:26.502–03:12:26.766 | Both clients requeue after their own Home reads clear. The host confirms eight unbound Homes. |
| 03:12:27.953–03:12:28.140 | [CloseRoom on Solana](https://explorer.solana.com/tx/5yEox65VRHqCy6NaYodf6W1sTUK6fVTFZNkQmkK8E8wRpWckpCruqhfi9c1MsyQxjEiFRE67BoQQHkCL9Wgk3Z9Y?cluster=devnet). GET /rooms shows released. Both independent Home reads return the zero key. |
| 03:12:47.914–03:12:50.077 | Same two owners get room 70. Both Homes point to its PDA. The room goes live. |

Room 69 never entered live play. It was aborted, with no manual cleanup. Its history retains the original failure, escalation diagnostic and final release state. Recovery history is in memory and will not survive a process restart.

## 3. Wallet Standard test wallets

[Driver](wallet.mjs) · [Transactions](wallet/proofs.json) · [UI and server observations](wallet/events.jsonl)

Each Playwright context registered a **Wallet Standard Test** wallet with a new in-memory devnet keypair. These were not Phantom or Solflare. The signing bridge checked the instruction, owner, sponsor and partial signatures. Each wallet declined once, then approved the same request on Retry. Each made one successful POST /session. Both owner balances read back as zero lamports and the host paid the 15,000-lamport transaction fees. The two ClaimAirdrop actions are CRASHO in-game rewards. No Solana funding airdrop was requested.

| View | Devnet sponsored session | Verified room 70 activity |
|---|---|---|
| Desktop | [3LYmwJbt…](https://explorer.solana.com/tx/3LYmwJbtCUQg7me5ZSxxM2RLhpqjah9NjEqLZWqvgzqn85V9vVC6xgusKbL96ZmkmNKeDCbs28RuEFxBya2vLNz3?cluster=devnet) | Seat 0, three Steps and one reward claim |
| Phone | [3yoYvPbf…](https://explorer.solana.com/tx/3yoYvPbfVfLNxAT2WW9eJL5NTiK7gqthSDAG7Hzz1utp8avq34Us9XvRpynqvdmB2uMiXnEHG9gjasM3XuDTUJhx?cluster=devnet) | Seat 1, five Steps and one reward claim |

The [SDK](../../backend/sdk/src/index.ts) now separates obtaining an offer from approving it. [network.ts](../../game/src/online/network.ts) retains that unsigned offer in memory for an explicit retry and verifies that the wallet preserves the transaction message and signatures. The [title](../../game/src/opening.ts) and [lobby](../../game/src/online/index.ts) use advertised wallet capabilities, handle wallet-change events and display explicit devnet and disconnect choices. An unsigned offer still has a finite blockhash lifetime. Long delays can require waiting out the sponsor cooldown.

| UI state | 1440 × 900 | 390 × 844 |
|---|---|---|
| connect | [Desktop](wallet/connect-1440.png) | [Phone](wallet/connect-390.png) |
| wrong-network | [Desktop](wallet/wrong-network-1440.png) | [Phone](wallet/wrong-network-390.png) |
| connected | [Desktop](wallet/connected-1440.png) | [Phone](wallet/connected-390.png) |
| disconnect | [Desktop](wallet/disconnect-1440.png) | [Phone](wallet/disconnect-390.png) |
| external-disconnect | [Desktop](wallet/external-disconnect-1440.png) | [Phone](wallet/external-disconnect-390.png) |
| reconnect | [Desktop](wallet/reconnect-1440.png) | [Phone](wallet/reconnect-390.png) |
| continue | [Desktop](wallet/continue-1440.png) | [Phone](wallet/continue-390.png) |
| rejected-signature | [Desktop](wallet/rejected-signature-1440.png) | [Phone](wallet/rejected-signature-390.png) |
| pvp | [Desktop](wallet/pvp-1440.png) | [Phone](wallet/pvp-390.png) |
| playing | [Desktop](wallet/playing-1440.png) | [Phone](wallet/playing-390.png) |
| settled | [Desktop](wallet/settled-1440.png) | [Phone](wallet/settled-390.png) |

Room 70 [settled on Solana](https://explorer.solana.com/tx/2VdFpWrVyfC4geL3fGsYPN4e9bDdbqmQN9Q2SwrCWZXX3tKpkoFichofNWEV5t3Mh7gDRmv5VxdSVZKqoS8rzayW?cluster=devnet) in [slot 534643459](settled-70.json). The server verified all eight Homes were unbound at 03:17:53.494 UTC, then closed the room at 03:17:55.029 UTC. Both clients received `settledBy = magic action`. The [offline checks](verification.log) found no page or console errors or horizontal page overflow in the captured wallet states.

**Still needs Nick’s provider check.** On actual Phantom and Solflare, check the devnet selector and locked-wallet unlock prompt, accept and reject both connection and transaction prompts, retry the same sponsored signature, switch accounts or networks and disconnect during a live session, and check returning to the game from mobile wallet approval. A provider can advertise multiple supported networks without reporting its active selection. The test wallet explicitly reported mainnet-only support before switching to devnet. The 390 px run was a browser viewport, not a physical phone.

## 4. Frame timing

**Apple GPU timing remains open.** The [browser probe log](gpu-probe.jsonl) shows the installed Chrome builds exiting before providing an Apple renderer, including a headed launch with a Mach bootstrap permission denial. The [native Metal probe](metal.txt) returned no default Metal device. Access to the existing Chrome app via Computer Use was also denied. No browser, extension or driver was installed. There is no Apple GPU baseline for a rendering change or a before/after claim.

The [benchmark](fps.mjs) defaults to the Chrome channel with ANGLE Metal and refuses to report hardware results unless both the initial WebGL probe and the game canvas identify Apple. For a rerun with GPU access, start the normal devnet host on 8787 and production preview on 4183, then run `cd qa/round12 && node fps.mjs --headed`. The explicit `--software` flag writes a separate control dataset.

### Software control only

[Raw intervals, renderer strings and WebSocket result](software-frames.json) · [Benchmark console](software.log) · [Desktop game](software-solo-1440.png) · [Phone layout](software-solo-390.png) · [Server trace](fps-host.log)

Chromium 158.0.8127.18 reported ANGLE Vulkan SwiftShader (LLVM 10.0.0) on each game canvas. Each visible sample ran for 60 s at DPR 1 on the production build. The title used separate loads. Solo used a single guest in room 71, alternating W, E and S, desktop first and then resized to phone width. No quality setting was forced. The [existing title scaler](../../game/src/render/marquee.ts#L134) reduced the desktop backdrop resolution. Buffer dimensions below are the readings at the end of each sample.

| Screen | Viewport | Buffer | Intervals | Median FPS | p5 FPS | p95 ms | Worst ms | Counts >33.5 / >50 / >100 ms |
|---|---|---|---:|---:|---:|---:|---:|---|
| Title | 1440×900 | 1007×630 | 1,743 | 30.0 | 20.0 | 50.0 | 133.4 | 119 / 17 / 1 |
| Title | 390×844 | 390×844 | 3,465 | 59.9 | 59.5 | 16.8 | 133.4 | 1 / 1 / 1 |
| Solo | 1440×900 | 1440×900 | 1,435 | 29.9 | 20.0 | 50.1 | 166.6 | 717 / 115 / 2 |
| Solo | 390×844 | 390×844 | 3,293 | 59.9 | 30.0 | 33.3 | 50.0 | 2 / 0 / 0 |

FPS uses the reciprocal of the median and 95th-percentile requestAnimationFrame intervals in seconds. These are browser frame timings, not GPU timer queries. The desktop solo median hides stuttering. Across the full minute just 1,435 intervals were observed, about 23.9 per second. The software measurement cannot establish the Metal bottleneck or the speed on a MacBook Air or phone. No rendering code or quality thresholds were changed.

Room 71 [settled on Solana](https://explorer.solana.com/tx/39L8MJCyhGhLb57kgoG3t8MYTkpRVfySQFooFVwaQ36r4WCgs6c2N8LNxZ4YEeWh8kv7TdTW3qKtvs3nfHaRvoF3?cluster=devnet) in [slot 534645484](settled-71.json). The benchmark received the Magic Action result with no page or console errors. All eight Homes were confirmed unbound at 03:25:57.911 UTC and the room closed at 03:25:59.066 UTC.

## Checks and reproduction

- [Backend typecheck and tests](backend-checks.log) passed with `npx tsc --noEmit -p . && npm test` in backend/ (9 tests), plus both [server regression tests](../../backend/server/round12.test.ts) via `./node_modules/.bin/tsx --test server/round12.test.ts`. The backend test glob only includes tests/ by default.
- [Game typecheck and build](build.log) and [all 42 tests](game-tests.log) passed with `npx tsc --noEmit -p . && npm run build && npm test` in game/. Vite flagged the size of the toys chunk. Node also reported the module.register deprecation in the backend test runner.
- From qa/round12/, `node verify.mjs` rechecks the archived data without making any requests. [Verified results](verification.log) include both bot transactions, the six start and six abort attempts, API transitions, Home bindings, session signers, both over frames and the four frame distributions. [Live readbacks](readback.log) used the [RPC reader](chain.mjs). Historical rollup signatures may require an authenticated endpoint and sufficient history retention.
- The [solo driver](solo.mjs) ran with `--bot-check` from a fresh evidence directory inside qa/round12/. Use [the outage drill](DRILL.md) for the wallet scenario. The test variables are local to the specified processes. Both Playwright runs and the benchmark closed their browsers. [Port checks](shutdown.log) confirmed the host and production preview stopped.
