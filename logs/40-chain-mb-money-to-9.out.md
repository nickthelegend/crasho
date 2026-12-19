Round 28B is implemented locally across all ten workstreams.

**Verification**
- Backend — 99 Rust tests passed, one ignored, 66 npm tests passed.
- Game — 113 tests passed, word-budget checks passed, production build succeeded.
- Both TypeScript checks passed. Rebuilt Anchor IDL matches the SDK JSON.
- Rooms 91, 109 and 110 each verified **216/216**, with indexed verification under one second.

**Real local booking demo** completed on a validator and MagicBlock ER, including payment, registration, gameplay, settlement, four SOAR submissions, recap and separate refund scenarios. Measured four-human cost was 0.100377576 SOL including enrollment.

**Remaining gaps**
- Aggregate ER failures reached **1.43%**, above the 0.5% target. Bot actions had zero rejections.
- The demo's human seats stayed idle, so positive WEN payout remains unproven. Oracle history was incomplete.
- The street banner needs one integration call in `arena.ts`, outside my permitted files. The exact change is documented.

[Full report and ordered deployment checklist](qa/round28b/REPORT.md) · [Local booking receipt](qa/round28b/booking-local.json)

No deployment, commit, operator-key access or devnet transactions. All processes I started are stopped