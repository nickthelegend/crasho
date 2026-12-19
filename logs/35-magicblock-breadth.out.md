Implemented Round 24 across the program, SDK, server and game client.

- **Ephemeral SPL** — Private WEN payouts of 5/3/1 tokens to positive-scoring human podium players, including guests.
- **Ephemeral Accounts** — Eight ER-only Avatars, reducing refundable Solana rent by **0.0272832 SOL per open room**.
- **SOAR** — Weekly leaderboard and five achievement paths.
- **Magic Router** — Public reads with direct fallback. Authenticated TEE traffic remains direct because the router does not advertise that validator.
- **Proof sheet** — Integrated into Proof and replay, with room-specific receipts.

All six requested checks passed. Local integration verified an actual WEN withdrawal, SOAR scoring and retry protection. Devnet room 91 passed all 216 replay checks.

**No deployment, host-signed devnet transactions or commits.** Live TEE payout confidentiality and the new devnet product receipts remain release checks. Browser rendering was verified through Vite SSR because headless Chrome could not start.

[Round 24 report and Claude’s ordered release checklist](qa/round24/REPORT.md) · [Root README](README.md) · [Backend README](backend/README.md)