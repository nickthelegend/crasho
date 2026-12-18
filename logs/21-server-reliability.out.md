## Round 11 complete

**10/10 consecutive PvP starts on devnet**, up from 4/7 in Round 10. Both solo rooms, the full PvP match and an additional bot regression match also settled successfully. Zero manual host cleanup.

| Fix | Result | Files |
|---|---|---|
| Room opening | Seven automatic retries rescued six of the ten PvP starts | [host.ts](backend/server/src/host.ts), [reliability.ts](backend/server/src/reliability.ts), [index.ts](backend/server/src/index.ts) |
| Closed receipts | All 25 browser receipts matched independent Solana reads | [rooms.ts](backend/server/src/rooms.ts), [host.ts](backend/server/src/host.ts), [index.ts](backend/server/src/index.ts) |
| Bots and runaways | Correct route maths, fresh target checks, liquidation race handling and bell cutoff | [bots.ts](backend/server/src/bots.ts), [rooms.ts](backend/server/src/rooms.ts) |
| Bell fallback | Reproduced the compute overrun in room 56. Automatic host fallback succeeded | [host.ts](backend/server/src/host.ts), [rooms.ts](backend/server/src/rooms.ts) |

### Live evidence

- [Full QA report](qa/round11/REPORT.md)
- [Room 66 settlement transaction](https://explorer.solana.com/tx/53kp6Yt6cYJXbjhaMzpokAXuXXpA8sYmUhgAJonF35jnyKZ2APRP3tTCZTGJoK4QAwEshhWp11WKg1knKs6M2gVo?cluster=devnet)
- [Player A results](qa/round11/13-closed-A.png) · [Player B results](qa/round11/13-closed-B.png)
- [Verified receipts](qa/round11/verified.json) · [Host log](qa/round11/host.log)

**Checks passed:** backend TypeScript and 9/9 tests, game build and 42/42 tests. Zero browser console errors.

### Remaining gaps

- The program still exhausts its 400,000 CU bell budget intermittently. The fallback works.
- Five real liquidations occurred, but no successful bot runaway catch was observed.
- The final bot retest eliminated locked-action and missing-tag-target rejections. One placement still lost a race to an automatic tag.
- No opening exhausted its retries, so terminal recovery and escalation remain unproven live.

All processes stopped. No program edits, deployment or commit.