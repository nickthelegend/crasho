# Round 22 · UI

## Hosted run

One Solo vs 7 bots guest room opened against [the deployed server](https://crasho.201-18-198-162.sslip.io) on 19 December 2026. Chromium ran a local Vite production build at 390×844 with touch and SwiftShader. The script followed the visible guide with the virtual stick and hand. It used no game-state hooks, local match server or substituted prices.

Room **94**, seat **0**, matched at 15:54:23 UTC and settled on Solana by MagicBlock Magic Action at 15:59:32 UTC. One safe delivery, an attempted steal, a tag against Copy Cat Carl for +80, 205 points, 2,520 Wen net worth and eighth place. Forever Bag Benny won with 2,142 points. [Event trace and measurements](p-online.json) include the quota read, room assignment, toasts and settlement.

| Surface | What the run showed and what changed | Evidence |
| --- | --- | --- |
| Entry and HUD | The real quota allowed entry. The TEE line crowded the clock, the raid gain wrapped onto the name and Welcome displaced the next drop. The phone now uses a short status with full verification in Proof, puts the gain beside the home ETA and prioritizes a scheduled drop. | [Lobby](p-online-lobby.jpg) · [Guide](p-online-guide.jpg) · [HUD](p-online-hud.jpg) |
| Collection and Your base | Collection showed 1/64 discoveries, filters and two columns. The base showed the delivered pad's income. Both price and shortfall rounded to 46.3k for floor 2. The shortfall now stands alone with Wen. Panel updates use the page identity to preserve scroll and controls when a heading changes. | [Collection](p-online-collection.jpg) · [Base](p-online-base.jpg) |
| Live market | The first pill tap timed out as the Crash replaced the row. The market opened after the wave. SOL showed $60.27 and −0.08%. AAPL correctly remained marked closed in the full list. | [Live market](p-online-live-market.jpg) |
| Crash and toasts | The phone repeated the wave name under the alarm. Suppressed that duplicate during play while keeping audio, raid warnings, pickups, points and the comedy lane. The moving wave already hid the candles and now hides their empty container too. | [Alarm](p-online-alarm.jpg) · [Wave](p-online-wave.jpg) · [Grab](p-online-toast-2.jpg) · [Points](p-online-points.jpg) |
| Results | A delayed GAME OVER toast covered personal stats while settlement was pending. Suppressed the late banner once results mount. The settled frame shows all podium names, scores, settlement and both actions. | [Pending](p-online-podium.jpg) · [Settled](p-online-results.jpg) |

The hosted captures show the single real run, including the issues above. The subsequent online corrections passed the build and automated checks. They have not been viewed in a second room.

## Judge fixes

| # | Change | Evidence |
| --- | --- | --- |
| 1 | Kept Round 21’s live `/quota` endpoint. The title disables depleted modes and shows the wait on each and in the footer. A typed `SponsorLimit` takes precedence over transient connection errors. The card distinguishes network and global caps, gives the UTC reset and remaining wait, makes Practice lime and keeps Retry and Connect wallet secondary. Technical context stays in Details. | [Title](p-quota-title.jpg) · [Network](p-quota-network.jpg) · [Daily](p-quota-day.jpg) · [Details](p-quota-details.jpg) |
| 2 | Retained the collision boom and occluder fade. Both follow cameras check the projected runner after shortening the boom. The goal offers one assisted leg after 12 seconds without a metre of progress. A separate 30-second timer on Hold to steal offers help with the hold. Manual input takes over. | [Stuck](s-stuck.jpg) · [Raid](p-raid-stuck.jpg) · [Hold](p-hold.jpg) · [Help](p-hold-help.jpg) · [Lift](p-lift.jpg) |
| 3 | The narrow sheet already emitted a dialog role. The window shortcut handler now lets Tab through and the trap looks up the current dialog on each press. After a Settings re-render, 30 Tabs from Close stayed inside at all three sizes. Shift+Tab wrapped to Reset and Escape restored Settings focus. | [Title Settings](d-title-settings.jpg) · [Reset](s-settings-bottom.jpg) · [Key sequence](d-local.json) |
| 4 | Closed symbols leave the rotation unless on a pad. One badge counts down while prices accumulate a minute of history. The phone prefers the best producer or SOL when the leader is closed, unpriced or below one cent. AAPL in the desktop capture is a held pad. | [Warming](d-hud.jpg) · [Live](d-wave.jpg) · [SOL](p-hud.jpg) · [Top producer](s-market.jpg) |
| 5 | Removed the obsolete ownership copy. Only in-game Practice Settings shows the Practice notice. | [Title](p-title-settings.jpg) · [Practice](s-settings-settled.jpg) · [Base](s-home.jpg) |
| 6 | Standings start at Cycle 1, the next cycle is 2 and history and cards use the same numbering. Floor names omit price. Costs, bank and shortfalls share the compact Wen formatter. Controls names the double chevron. | [Scores](p-scores.jpg) · [Cycle](p-cycle.jpg) · [Upgrade](s-upgrade.jpg) · [Controls](s-controls-settled.jpg) |
| 7 | Disabled spots have a lock and number. Computed colors #6b5a86 on #fff5de give **5.64:1**. Below 700 px tall the picker sits 12 px from the right and 160 px from the bottom. At 375×667 its bottom was y=507, 7 px above the hand. | [Short](s-picker.jpg) · [Phone](p-picker.jpg) · [Desktop](d-picker.jpg) |
| 8 | Compare actual label rectangles with the toast, alerts, top controls and projected floor sign each frame. Covered labels fade to 8% and lose pointer input. Clickable labels have a 44 px minimum. Three labels faded under the grab toast and one during the desktop alarm. | [Toast](d-grab.jpg) · [Sign](d-raid.jpg) · [Alert](d-alarm.jpg) · [Targets](d-settled.json) |
| 9 | OS reduce defaults camera shake and flashes to Off. Toggles remain available. Reduced motion and Flashes Off also suppress the red vignette and candle animation. | [Defaults](s-settings-bottom.jpg) · [Alarm](s-alarm.jpg) |
| 10 | Drop precedes the timer. Phone candles sit above the alarm at 60% opacity and at most 45 px high. Zero odds collapse from the first unavailable tier, so the initial cycle reads “Epic and up” and later cycles advance the cutoff. | [Drop](p-market.jpg) · [Alarm](p-alarm.jpg) · [Odds](s-gift.jpg) |

The quota pictures are **isolated negative tests**, separate from the available hosted budget. The production client received the repository budget implementation’s responses for empty temporary journals with a zero network or daily allowance, using the hosted room cost. External writes were blocked. The network test observed exactly two reads for authorization and scope, waited past the first retry delay, then used manual Retry for the daily case. Practice opened from the card. [Quota trace](p-quota.json)

## Other notes

- [Loading](p-loader.jpg) names actual milestones for artwork, street construction and first draw. The screenshot test briefly delayed the Practice module request to capture the initial message.
- The [grab prompt](d-grab.jpg) uses 1.78 m on entry and 2.08 m on exit. The 0.30 m band stays inside real pickup range. The timing, boundary and camera cases are in [round22.test.ts](../../game/tests/round22.test.ts).
- The [desktop Crash](d-alarm.jpg) swaps the shopping hint for safety or escape guidance for the duration of the wave.
- The [cloth joke](d-grab.jpg) and [phone pickup](s-grab.jpg) still use the single toast lane.

## Measurements

CSS pixels from the viewport top to the lowest visible top HUD control, excluding toasts, world labels and bottom controls. Alarm height includes the chart. The chart’s bottom was 3 px above the pill at both phone sizes.

| Production client | Guide | Normal | Warning | Candle height |
| --- | --- | --- | --- | --- |
| [1440×900 Practice](d-local.json) | 146 · 16.2% | 146 · 16.2% | 190 · 21.1% | Desktop |
| [390×844 Practice](p-local.json) | 108 · 12.8% | 110 · 13.0% | 134.8 · 16.0% | 33.8 |
| [375×667 Practice, OS reduce](s-local.json) | 108 · 16.2% | 110 · 16.5% | 127.7 · 19.1% | 26.7 |
| [390×844 hosted](p-online.json) | 113 · 13.4% | 110 · 13.0% | 136.8 · 16.2% | 33.8 |

Across 94 screenshots and 1,034 target observations there were **zero horizontal overflows**, zero unfaded label intersections with the sampled toast, alarm or Skip rectangles and zero uncaught page errors. The test compares scroll and client widths with a 1 px tolerance on the document, active dialog and selected HUD and scroll containers. It measures visible controls in the active surface, including interactive world labels. Each JSON record shares its screenshot stem. The phone samples had no targets below 44 px.

[Desktop Settings](d-settings.jpg) and [Controls](d-controls.jpg) caught the previous opening scale in progress, down to 43.1 px. The fix keeps the slide and fade and removes scale. [Final frame samples](d-settled.json) show a minimum of 44 px to one decimal place throughout entry, with [Your base](d-market.jpg) at 93.7×44 and [a street pin](d-pins.jpg) at 168×59.8. [390](p-settled.json) and [375](s-settled.json) rechecks also measured 44 px minimum. The desktop guide had one early run stop short of a pickup. The harness now follows the new waypoint if the target disappears. The recorded desktop run reached Grab and placed on the first assisted route.

## Verification and handoff

- From `game/`, `npx tsc --noEmit` passed, `npm test` passed **95/95** and `VITE_CRASHO_SERVER=https://crasho.201-18-198-162.sslip.io npm run build` passed. The scoped whitespace check passed.
- [Browser harness](../../game/tests/round22.mjs) defaults to local Practice. Run `node tests/round22.mjs local 375 390 1440` for the guide, dialogs and Crash, `node tests/round22.mjs settled 1440` for animation and world targets, and `node --import tsx tests/round22.mjs quota` for isolated refusals. The separate online mode spends a sponsored entry. It ran once.
- **Claude should rebuild and deploy only the static game client for this round.** A concurrent build replaced the shared `game/dist/` after checks with a bundle pointing at `http://localhost:8787`. Do not publish that directory as found. From `game/` on the intended integrated revision, run `VITE_CRASHO_SERVER=https://crasho.201-18-198-162.sslip.io npm run build` into a clean output directory and publish that fresh output. I verified the hosted URL in both the room 94 bundle and a separate final production build. Round 22 requires the already deployed `/quota` endpoint and no backend, program, key or data changes. Round 23’s deployment is separate.
- This session changed no backend or reserved Round 23 files. It did not deploy or commit. Its local servers and browser processes were closed.
