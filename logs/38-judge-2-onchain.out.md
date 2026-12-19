**Onchain score: 7.8/10.**

[Read the full report](qa/round27/judge-2-onchain.md) · [Screenshots](qa/round27/judge2/)

- Rebuilt the program and matched the deployed binary and IDL.
- All 95 Rust tests passed.
- Both rooms completed 600 successful ticks, but wider rollup history revealed 344 failed transactions.
- Reproduced historical replay errors in rooms 91 and 109.
- Verified a real five-WEN payout in room 111.

The report ranks ten fixes by impact, with evidence and effort estimates. No code changes, commits, deployments or submitted transactions.