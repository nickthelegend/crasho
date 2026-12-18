**CRASHO now has real online PvP and Solo matchmaking on MagicBlock devnet**, alongside the existing Practice mode.

Verified in headless Chromium:

- Two guests joined the same PvP room and saw each other move.
- A Solo guest grabbed and placed Sir Bonkalot on-chain, earned Wen, locked its base, bought speed and survived a Crash respawn.
- All seven bots moved in the successful Solo retest.
- The production build and all 24 game tests passed. Live matches produced no browser console errors.

**One significant backend issue remains.** All five rooms timed out during settlement. The game displays provisional standings and the actual error without claiming a settled win. External wallet signing and several advanced PvP actions remain unverified.

### Screenshots and evidence

[Online report and transaction signatures](qa/round3/ONLINE.md) · [Desktop PvP](qa/round3/pvp-0.png) · [Mobile PvP](qa/round3/pvp-1.png) · [On-chain placement](qa/round3/retest/solo-place.png) · [Crash](qa/round3/retest/solo-wave.png) · [Results](qa/round3/retest/bots-results-0.png) · [README](game/README.md)

All servers and browsers I started have been stopped.