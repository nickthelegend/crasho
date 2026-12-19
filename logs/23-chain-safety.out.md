## Round 13 complete

All twelve requested fixes are implemented and tested locally. **No persistent account layout changed. Nothing was deployed or committed.**

[Full chain report](qa/round13/CHAIN-REPORT.md) · [Evidence](qa/round13/chain/) · [Layout verification](qa/round13/chain/verify.log)

| Fix | Changes | Proof |
|---|---|---|
| S1 | Owner-authorized joins, signed matchmaking challenges and session verification | Signature, expiry and replay tests |
| S2 | `owner_release_home` and My Base rescue button | Release-clock and ownership tests |
| S3 | VRF reset, missed swap compensation and Airdrop recovery | Exactly-once compensation test |
| S10 | Base-layer abort, durable recovery journal and startup sweep | Recovery tests against four captured rooms |
| S4 | Capped insurance, reciprocal claims and revenge restrictions | Two-wallet loop loses **12,000 Wen** |
| S7 | Mandatory Week PDA and authorized settlement | Week-boundary and captured Magic Action tests |
| S5 | Signed sponsorship, per-IP and daily budgets | Restart, replay and spending-limit tests |
| S8 | Send It enters on the next fresh price | Entry and expiry tests |
| S6 | Separate regular tick and bell tasks | Instruction-meta verification |
| S9/S12 | Tick replay guard and reduced compute workload | 96-pad stress test |
| GD | Re-hold ban, sweep stun and grab cooldown | Exact timing-boundary tests |
| Minor | Liquidation expiry, cancellation and release guards | Regression tests |

### Build and tests

| Check | Result |
|---|---:|
| [Rust tests, including captured Market workload](qa/round13/chain/all-rust.log) | 67 passed |
| [Backend typecheck and tests](qa/round13/chain/backend.log) | 11 passed |
| [Additional server tests](qa/round13/chain/server-tests.log) | 10 passed |
| [Game typecheck, build and tests](qa/round13/chain/game.log) | 42 passed |
| [SBPF v3 build](qa/round13/chain/build-sbf.log) | 987,728 bytes |
| SDK IDL synchronization | Passed |

The build used an offline wrapper that excluded the prohibited program-key copy.

### Files changed

- [Rust program](backend/programs/crasho/src/) — `lib.rs`, `safety.rs`, `game.rs`, `economy.rs`, `logic.rs`, `state.rs`, `error.rs`
- [Server](backend/server/src/) — `host.ts`, `index.ts`, `rooms.ts`, `bots.ts`, `trust.ts`
- [SDK](backend/sdk/src/) — client and regenerated IDL
- [Game online client](game/src/online/) — consent, rescue, cooldowns, insurance and leverage UI

### Important findings

The [read-only devnet scan](qa/round13/chain/scan.json) found **four stranded rooms**, including an additional room #38. Six human Homes remain bound. The report includes exact recovery commands for rooms 32, 33, 35 and 38.

Persistent account sizes and field order are unchanged. Four existing Home padding bytes now record pending Moonswap fees. Per-room Avatars grow to 362 bytes.

### Deployment and honest gaps

Deploy in order **program → server and SDK → game**. Drain existing matches first.

The heaviest tested workload estimates **315,135 CU** against the 400k limit. This remains an estimate. A 30% increase would exceed the limit.

Live confirmation of the upgraded handshake, owner rescue, scheduled bell and recovery transactions requires the program upgrade. I intentionally left those transactions to you.

All processes I started have stopped.