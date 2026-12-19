# Round 15 • Market HUD

Each column links to a full-size Chromium capture. The Practice baseline is a local production build of ca2f7b2. Returning means a real page reload with the same local save. The online baseline is the Round 14 hosted [room 76](../round14/REPORT.md) HUD capture, which still has Skip guide visible. Round 15 used a single new hosted room, with the same player and viewport changes throughout.

| Screen | 1440 × 900 before | 1440 × 900 after | 390 × 844 before | 390 × 844 after |
|---|---|---|---|---|
| Practice guide | [Before](before/1440-guided.jpg) | [After](after/1440-guided.jpg) | [Before](before/390-guided.jpg) | [After](after/390-guided.jpg) |
| Practice after Skip | [Before](before/1440-skip.jpg) | [After](after/1440-skip.jpg) | [Before](before/390-skip.jpg) | [After](after/390-skip.jpg) |
| Practice returning | [Before](before/1440-returning.jpg) | [After](after/1440-returning.jpg) | [Before](before/390-returning.jpg) | [After](after/390-returning.jpg) |
| Hosted solo guide | [Before](before/1440-online.jpg) | [After](after/1440-online-guide.jpg) | [Before](before/390-online.jpg) | [After](after/390-online-guide.jpg) |
| Hosted solo after Skip | [Baseline](before/1440-online.jpg) | [Empty pads](after/1440-online.jpg) | [Baseline](before/390-online.jpg) | [Empty pads](after/390-online.jpg) |
| Hosted solo after placing | — | [ADA first](after/1440-online-pad.jpg) | — | [ADA pill](after/390-online-pad.jpg) |
| Hosted solo one-minute moves | — | [Green and red](after/1440-online-minute.jpg) | — | [Best producer](after/390-online-minute.jpg) |

## Hosted evidence

The browser loaded a local production build with VITE_CRASHO_SERVER set to https://crasho.201-18-198-162.sslip.io. The hosted matchmaker assigned a guest seat in [room 78](https://explorer.solana.com/address/J4s1wfMJqTAq7QGHA6wdmWxHz9KgPhWrHP4pjwXXFdJb?cluster=devnet). The [browser log](after/online-1440.json) includes the WebSocket match, HUD observations, movement and panel checks. This was a HUD test through pickup and placement. It ended before the bell.

With no occupied pads the phone showed SOL at $60.21. After the guest placed a brainrot on floor 1, spot 2, the first desktop quote and phone pill switched to ADA at $0.1354. The desktop change was +0.07% over one minute. AAPL showed Market closed. Clicking the strip or [tapping the pill](after/390-online-prices.jpg) opened Live market. The rank opened Match points. The gift opened the base with the claim action. The shortcuts opened Collection and Live market.

Online uses the program's five-second buckets and the validated per-coin exponent. Practice builds its own history. An ellipsis means the minute is still warming up. No move is inferred from a shorter history. After the hosted run, a formatting pass changed tiny nonzero moves that rounded to signed zero to directional “<0.01%” labels and simplified the CSS selectors.

## Top HUD measurement

The driver measured from the viewport top to the lowest visible persistent top control using getBoundingClientRect().bottom. This includes the safe margin, both rows, the guide or goal, bank, clock, menu or proof, and any visible rank, gift and price controls. The 15% limit at 844 px is 126.6 px. Transient alerts and world labels are excluded.

| 390 × 844 | Guided | After Skip | Returning or after placement |
|---|---:|---:|---:|
| [Practice](after/screens-390.json) | 108 px · 12.80% | 110 px · 13.03% | 110 px · 13.03% |
| [Hosted solo](after/online-1440.json) | 113 px · 13.39% | 110 px · 13.03% | 110 px · 13.03% |

Practice used a touch-enabled phone viewport. Hosted captures resized one desktop Chromium page to preserve the live match. No physical phone was tested.

## Practice evidence

The [guided Auto run](after/tour-1440.json) completed the lesson without Skip. The [HUD returned on survival](after/390-finished-guide.jpg). The [900 px rail](after/900-responsive.jpg) switches to a [single pill at 899 px](after/899-responsive.jpg). With four active symbols the phone displayed [ONDO](after/390-responsive.jpg), USELESS, PEPE and SOL. The first observation was mid-cycle. The next two full intervals measured 3.83 and 4.03 seconds with screenshot sampling and the HUD refresh cadence. The [warmed-up Practice strip](after/1440-practice-minute.jpg) shows the four highest-producing pad symbols first in gold, followed by market quotes. ETH rose 0.22% and USELESS fell 0.06%.

The tour also exposed a pre-existing input issue. Pressing T while Auto was running switched it off and immediately back on. The key and gamepad action now preserve the old state until the toggle handles it. The final Practice pass checks the Auto button and T in sequence.

[Desktop observations](after/screens-1440.json) · [Phone observations](after/screens-390.json) · [TypeScript](typecheck.log) · [Tests](tests.log) · [Production build](build.log)

The [browser driver](../../game/tests/round15.mjs) serves game/dist on a temporary loopback port. From game/, run `node tests/round15.mjs after` for the Practice comparisons and `node tests/round15.mjs after tour` for the automatic guide, breakpoint and rotation checks. The [hosted driver](../../game/tests/round15-online.mjs) uses `node tests/round15.mjs after online` and starts a real sponsored solo room. Browser and server cleanup run in a finally block.

The final run verified the desktop sound toggle in both directions, Auto on and off, and [recenter from the phone menu](after/390-menu.jpg). The complete capture logs have no page or console errors. Two earlier single-process Chromium attempts closed unexpectedly during a baseline reload and a guide run. Both were repeated successfully. [Early exit excerpts](browser-exits.txt).

All 48 game tests passed, including [pad priority and phone rotation](../../game/tests/ticker.test.ts) and [complete, stale and missing minute windows](../../game/tests/online.test.ts). Type checking and the production build passed. Vite still reports the existing large toy bundle.
