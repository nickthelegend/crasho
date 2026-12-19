# Round 12 — results

**Three live objectives passed.** Real Apple GPU benchmarking remains blocked. [Full report and evidence](qa/round12/REPORT.md)

| Item | Result |
|---|---|
| Bot runaway catch | **Passed.** Two confirmed catches in rooms 68 and 71. Both predictions matched the reconstructed program position exactly. [Catch 68](qa/round12/catch-68-1.json) · [Catch 71](qa/round12/catch-71-1.json) |
| Retry exhaustion | **Passed.** Room 69 exhausted six start and six abort attempts, escalated, recovered automatically and released all eight Homes. Both players requeued successfully. [Timeline](qa/round12/REPORT.md#2-start-exhaustion-escalation-and-release) |
| Wallet Standard | **Passed.** Two fresh test wallets completed sponsored PvP with zero SOL balances. Room 70 [settled by Magic Action](https://explorer.solana.com/tx/2VdFpWrVyfC4geL3fGsYPN4e9bDdbqmQN9Q2SwrCWZXX3tKpkoFichofNWEV5t3Mh7gDRmv5VxdSVZKqoS8rzayW?cluster=devnet). [Screenshots](qa/round12/REPORT.md#3-wallet-standard-test-wallets) |
| Real GPU | **Blocked.** Chrome GPU access was denied and Metal returned no device. [Probe evidence](qa/round12/gpu-probe.jsonl) |

### Performance

Completed four 60-second SwiftShader measurements, including live solo room 71.

| View | Median FPS | p5 FPS |
|---|---:|---:|
| Desktop title | 30.0 | 20.0 |
| Desktop gameplay | 29.9 | 20.0 |
| Phone title | 59.9 | 59.5 |
| Phone gameplay | 59.9 | 30.0 |

These are software-rendering measurements. I left rendering quality unchanged and included a [hardware-only benchmark](qa/round12/fps.mjs) for the real GPU rerun.

### Files changed

- **Bot interception** — `backend/server/src/bots.ts`
- **Recovery and escalation** — `backend/server/src/{host,index,reliability}.ts`
- **Wallet lifecycle and signature retry** — `backend/sdk/src/index.ts`, `game/src/opening.ts`, `game/src/online/{index,network}.ts`
- **Regression tests** — `backend/server/round12.test.ts`

### Verification

- Backend TypeScript passed, **11/11 tests passed** including the new regressions.
- Game TypeScript and production build passed, **42/42 tests passed**.
- [Evidence verifier passed](qa/round12/verification.log).
- All browsers and servers stopped. No deployment, program edits or commits.

**Remaining gaps:** genuine Phantom/Solflare approval and mobile handoff still need Nick’s click-through. Apple GPU performance remains unverified.