## Round 10 complete

**Six live PvP matches settled by Magic Action.** Every requested economy action succeeded through the real UI, including liquidation, runaway capture and Next Cycle. I verified 159 distinct gameplay transaction signatures.

### Live evidence

| Action | Transaction | Screenshot |
|---|---|---|
| Yoink | [Confirmed](https://explorer.solana.com/tx/2d4XXfmhciwdVR7q1UhEm7Uv4AXQDb2mj3KG1sYHu39LDGm9Cg6PpNMGFJvxWdJFfRcZRrQEkFRBZwytt1YowDva?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) | [Thief](qa/round10/pvp/3-lift-2d4XXf-A.png) |
| Tag and recover | [Confirmed](https://explorer.solana.com/tx/2bhbc2bU8PVMNPtAvD1rW6k7Lt4C4D4HUSJKdJcVx7iFqUR6fVUWvBNzSdwTGhfLJmn88bYTmNxL9dZeKMCfFPeY?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) | [Defender](qa/round10/pvp/3-tag-back-2bhbc2-B.png) |
| Runaway capture | [Confirmed](https://explorer.solana.com/tx/wCja65ewAAVWVZDYeQMnf3jKtUNofTyAk8juAgi1NviZjT7ovZ39pgD5DvGyJdYMGmVqqrAxWCWq59gaLucS639?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) | [Caught](qa/round10/pvp/6-grab-runaway-wCja65-A.png) |
| Next Cycle | [Confirmed](https://explorer.solana.com/tx/GJtiXbxNyfRh6AfDmW1qLxQMcvVDBdWeb6223TzMiUTyxVyAPmWLjsubmFcRQL1QEqu5FuUntpKvdCajjsErbEP?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) | [Reset](qa/round10/pvp/5-next-cycle-GJtiXb-B.png) |
| Room 49 settlement | [Solana devnet](https://explorer.solana.com/tx/4GF4JXAMsTKTgbgjnY7qC6Ye7DcviDdmQ2R2LXmChFs8V2XVtK8DPUieM1YWn84mVk3zY1HtLyGHxSjkNA1WLDpe?cluster=devnet) | [Player A](qa/round10/pvp/3-results-A.png) · [Player B](qa/round10/pvp/3-results-B.png) |

### Client fixes

Paths are relative to `game/`.

| Fix | Files |
|---|---|
| Failed-room recovery and retry handling | `src/online/index.ts`, `retry.ts`, `tests/retry.test.ts` |
| Full-Home Bench and Cold Wallet exchanges | `src/online/home.ts`, `rules.ts`, `match.ts` |
| Duplicate transaction confirmations | `src/online/match.ts` |
| Runaway timing, liquidation notifications and wave reconciliation | `src/online/rules.ts`, `match.ts`, `tests/online.test.ts` |
| Send It price freshness | `src/online/home.ts`, `rules.ts`, `match.ts`, `tests/online.test.ts` |
| Medium-width HUD overlap | `src/online/online.css` |

The report identifies the individual changes within shared files for separate commits.

### Backend findings and honest gaps

Room-opening reliability remains unresolved. The start rate was **2/3 before and 4/7 after** the client fix. Three failed openings required manual host recovery. The client now waits correctly for release.

I also documented room 46's compute-budget failures, incomplete settlement receipts and incorrect bot runaway targeting. One Chromium process exited during room 44. Room 49 completed with both players throughout.

### Verification

- Game build passed, with a bundle-size warning.
- Game tests passed **42/42**.
- Backend typecheck passed. Tests passed **5/5**.
- Zero observed browser console errors or page exceptions.
- Servers and browsers stopped. No backend edits, deployment or commit.

**[Full report](qa/round10/REPORT.md)** · [Economy evidence](qa/round10/economy.md) · [Backend bugs](qa/round10/BUGS.md) · [Screenshots and receipts](qa/round10/pvp/)