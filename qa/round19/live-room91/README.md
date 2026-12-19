# Room 91 · round 19 on devnet (19 Dec 2026)

Hosted Solo room on program build f2c3e25236dda3c0 (round 19), played by `game/tests/round16a.mjs`.

- HUD during play: "Street sealed in TEE · attested" (verifyTeeRpcIntegrity passed in the browser).
- 4 Crashes, 4 rollup VRF reseeds (server log), plus the opening seed.
- Settled by a MagicBlock Magic Action; close tx 3Lip9fGZf5t67frFj9A3duWBEJA5jNNDTb3VpA4NoyrYNEhUVAGopmu8WMDSwQgk2JfW8bSQi1g8uhyLt3UmyUgD.
- https://crasho.vercel.app/replay/91: 216 matches, 0 differences, 0 unrecorded (5 refreshes, 4 sirens, 5 VRF callbacks).
- Live tick compute (`scripts/tick-cu.ts`, 600 ticks): p50 80,260 · p90 86,056 · p99 91,579 · max 112,549 CU · 0 failed.
