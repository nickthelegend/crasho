Implemented Round 17 across Practice, the online client, server bots and program rules.

| Change | Verified result |
|---|---|
| Stealing and Juke | First raid banked at 15.37 seconds. All 24 automated seeds banked within two attempts. |
| Defence | Short Sally attacked at 11:00. The player recovered the bag for 80 points. |
| Crash cadence | Eight consecutive 80-second intervals. Crash time fell to 37.15% of the clock, including sirens. |
| Candle rewards | First survival earned 50 points with one carried creature. |
| Pad promotion | Stronger arrival automatically promoted, with Undo available. |
| Send It | Unlocked after 68.41 real seconds of live oracle polling. |
| Guide | Advances on banking, routes through doors and warns when the wave beats the trip home. |

**Evidence:** [Playtest report](qa/round17/PLAYTEST.md) · [Banked steal](qa/round17/banked.jpg) · [Juke](qa/round17/juke.jpg) · [Incoming raid](qa/round17/incoming.jpg) · [Recovered bag](qa/round17/tagged.jpg) · [Mobile promotion](qa/round17/promotion-390.jpg) · [Send It ready](qa/round17/ready.jpg)

**Checks passed:** 71 Rust tests, 28 backend tests, four additional bot tests, 69 game tests, both TypeScript checks and the production build. [Check output](qa/round17/checks.txt)

**Honest gap:** Online Solo requires Claude’s program and server deployment before live verification. The 90-second Solo shield, scheduled raid, dash enforcement and economy changes are locally tested. Practice evidence comes from scripted browser play, so a human 9/10 verdict remains unproven.

No commits or deployments. All processes stopped.