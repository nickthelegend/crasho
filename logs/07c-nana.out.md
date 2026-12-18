Round 5 is implemented. **Nana Margin Call is now the CRASHO mascot**, with a new wordmark, app icon, animated opening, attract wave and siren.

[Logo](art/brand/logo-source.png) · [App icon](art/brand/icon-source.png) · [Art prompts](art/brand/README.md)

![CRASHO title screen](qa/round5/title-1440.png)

### What works

- Backend v2 integration, persistent Homes, sponsored sessions, on-chain movement, raids, loot slowdown and economy actions.
- Three bear-wave speeds, growing Diamond Locks and matching Practice mechanics.
- Real devnet multiplayer. Solo room **37** and PvP room **39** both settled by MagicBlock Magic Action.
- Independently verified on-chain placement and Home persistence after settlement.

### Screenshots

[Mobile title](qa/round5/title-390.png) · [Attract wave](qa/round5/attract-1440.png) · [Placement](qa/round5/placed.png) · [Stolen loot](qa/round5/loot-phone.png) · [Diamond Lock](qa/round5/lock.png) · [PvP](qa/round5/pvp-0-1.png) · [Settled results](qa/round5/results.png)

**[Full QA report, transaction signatures and measurements](qa/round5/REPORT.md)**

### Verification and gaps

- Production build passed. All 35 game tests and 5 backend tests passed, along with backend typechecking.
- Successful browser runs recorded no console errors.
- Software-rendered gameplay measured 10–18 FPS, below target. Physical-device performance remains unverified.
- Some devnet room openings failed before successful retries. External wallets and several advanced economy actions still need live coverage.
- Lock upgrades follow the SDK’s 15 seconds per rank, despite the brief specifying 30.

All started servers and browsers were stopped. No deployment or commit was made.