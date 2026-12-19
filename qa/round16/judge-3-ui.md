# Round 16 · Judge 3 · UI/UX (hit-mobile-game bar)

19 December 2026 · https://crasho.vercel.app (production, live HEAD `47cc4cb` line) · headless Chromium + SwiftShader (fps ignored).
Viewports: 1440×900 desktop, plus 390×844 and 375×667 phones with touch emulation (`hasTouch` + `isMobile`). I ran one online room, "Solo vs 7 bots" room #83, with a guest wallet. It went from the lobby through play to the results screen and "Settled on Solana by a MagicBlock Magic Action". I waited for `"live":0` before starting it.
Screenshots: `qa/round16/judge3/` (`d-` = 1440, `p-` = 390, `s-` = 375; 5.7 MB). Scripts stayed in the session scratchpad. Every browser was closed.

Method note: I ran the Practice guide with the game's own Auto run (T), so each beat could be captured at all three sizes. On the phones, layout, copy and tap targets were measured with touch emulation on. I did not hand-play the stick.

## Score: **7.5 / 10**

**Why:** Round 14/15 fixed the three biggest round-13 complaints:
- Practice now has a real guided first minute.
- The phone top HUD fell from about 31 % to 13–16 % of the screen.
- Results lead with "You · #8 of 8", and Play again is above the fold.

The title and Practice panels are close to a shipped mobile game. The online room is not there yet. Its Collection is a grid of numbers, its Base panel is a raw dashboard, and its Live market says "Market closed" for every coin while the ticker shows live prices. The crash banner plus a 2-row HUD covers 32–37 % of a phone. Centre toasts still pile onto each other.

## Measurements (all screens)

| Check | Result |
|---|---|
| Horizontal overflow (`scrollWidth <= innerWidth`) | **Pass everywhere.** Covered at all 3 sizes: loading, title, Wallet, Settings, My Base, Leaderboard (online and offline), the Practice guide (every beat), the HUD, Collection, Pawn Shop, Market, Standings, Airdrop, Menu, How to play, Settings, Upgrades, Your base, the online lobby, the online HUD (guide/hud/play), online panels, and results (plus details). No page scrolls vertically either. |
| Console / page errors | **None** in all Practice and title runs and in the whole online room. The only noise is the "MWA not registered" warning, plus `ERR_FAILED` when I blocked the server on purpose. |
| Phone top HUD height | Practice: **12.8 %** at 390 and **16.2 %** at 375. During a Practice crash: 18.2 % / 23.1 %. Online without an alarm: 13.4 % / 16.9 %. **Online with the crash banner: 32.2 % / 37.4 %** (`p-5x-online-hud`, `s-5x-online-hud`). Desktop: 16.2 % (guide card bottom at 146 px). |
| Tap targets < 44 px | Practice and title on phone: **none** (sliders, chips, filters and tabs all pass now). Still under 44 px: leaderboard wallet links (18 px tall at 375, 22 px at 1440), results-row name links (**16 px** on phone), online market "Price source" links (21 px), the lobby "You ↗" link (22 px), and online Base "Home ↗" (24 px). |
| Keyboard-only copy on touch | **None found** at 390/375 with touch: the guide says "Left stick · Tap hand" / "Hold the hand on the pad", and Help, Controls and the online menu use touch copy. Desktop copy correctly uses WASD/E. |
| Focus rings | 4 px cyan outline on every title control (`d-03-title-focus`). Esc closes title dialogs and focus returns to the trigger. Two gaps: (a) opening a dialog leaves focus on the trigger, not inside the `role="dialog"`; Tab reaches it on the next press. (b) The Tab after the title Settings button lands on `BODY`. |
| Reduced motion | With OS reduce: `body.still` is set, 0 running animations, and the heroes are lit after 1.5 s (`p-07-title-reduced-offline-1s`). The round-13 black-silhouette bug is fixed. |

## What's good (keep)

- **Title** (`d-01`, `p-01`, `s-01`): logo, Mertpooh, the three candy CTAs with a clear lime/blue/yellow order, and the status footer. Keep it as is.
- **Guided first minute** (`d-11-guide-0s`, `d-12-guide-*`, `p-12-guide-*`): one goal card with a face, a distance and a touch-aware hint. The beats are grab, return, earn, raid, Yoink, home, "grab farther down", climb the candle, then safe. The HUD stays hidden until the guide ends. "Skip guide" is always there. This is the right pattern.
- **Phone HUD** (`p-20-hud`): two tidy rows (Wen/Collect · Crash/Shield · rank · menu, then goal · price pill · Airdrop timer), a ghosted stick and hand, and two bottom actions. Nothing overlaps (measured).
- **Desktop HUD** (`d-20-hud`): the ticker moved into its own bottom bar, so the round-13 ticker/key-hint collision is gone. The rank and Airdrop chips are clear.
- **Practice panels**: Collection uses greyscale for undiscovered faces and a check for found ones. Tabs use a 2×2 grid on phone. Upgrade buttons explain themselves ("Need 5,744 Wen more", "8,000 Wen · Go home"). Airdrop shows its odds. The Standings rows highlight You.
- **One Settings screen** on the title and in game (`p-02-title-settings`, `p-4x-menu-settings`), with real segmented controls and on/off pills. Controls on touch shows touch copy (`p-09-settings-controls-touch`).
- **Error states**: the offline Leaderboard has a Retry button (`p-08-leaders-offline`).
- **Results** (`*-5x-online-results*`): hero "You · #8 of 8", net worth, steals, "Dodged every Crash", a top-3 strip, Play again/Home visible at 375×667, extras folded under "Season, profile & leaderboard", and the honest "Settling… → Settled on Solana by a MagicBlock Magic Action" line.
- **Online lobby** (`*-5x-online-waiting`): the creature card, step text ("Room #83 on Solana · Waiting for rollup delegation") and roster. It matched in 24 s.

## Round-13 fixes → status

| # | Round-13 item | Status | Evidence |
|---|---|---|---|
| 1 | No first-run onboarding | **Fixed** | Scripted guide with 9 beats and Skip (`d-12-guide-*`, `p-12-guide-*`) |
| 2 | Practice HUD overload; phone HUD 31 % | **Fixed** (Practice) / **partly** (online crash: 32–37 %) | `p-20-hud` 12.8 %; `s-5x-online-hud` 37 % |
| 3 | Results are a spreadsheet; Play again 2 screens down | **Mostly fixed** | Hero and buttons above the fold. Still missing: a reaction face and a "next time" tip; the podium is three flat tiles (`d-5x-online-results`) |
| 4 | Two HUD design languages | **Partly** | The HUD is now shared (`marketHud.ts`). Online *panels* still differ from Practice (fix 1 below) |
| 5 | Keyboard copy on touch | **Fixed** | Touch copy in the guide, Help, Controls and the online menu |
| 6 | Market panel is developer-speak | **Fixed in Practice** / **regressed online** | `d-3x-market` is clean. Online desktop shows all "Market closed" (`d-6x-online-prices`); phone shows "Waiting for live prices" next to a price |
| 7 | Tap targets < 44 px | **Mostly fixed** | Only text links remain (16–24 px) |
| 8 | Tab rows clip on phone | **Fixed** | 2×2 tab grid (`p-3x-rank`, `p-4x-menu-home`) |
| 9 | Two different Settings screens | **Fixed** | Same component on title and in game |
| 10 | Errors blame the server, no retry | **Partly** | Retry added. The footer still reads "Game server offline". Solo vs 7 bots still opens the wallet picker with no warning while the server is down (`p-09-bots-offline`) |
| 11 | Number/plural formatting | **Partly** | The leaderboard now uses commas. Still: "Own in 3556 s" (`online/home.ts:175`), "Base value · 5,474.43 Wen", floating labels like "583.7 Wen" |
| 12 | Leaderboard lacks hierarchy | **Partly** | Headers, tabs and top-3 badges added. Still sorted by wins first, so 446,109 Best Wen ranks #9 under 579. No pinned "You" row (`d-02-title-leaders`) |
| 13 | Wallet plumbing / footnote | **Partly** | "Attempt 1 of 4" and the duplicate ✕ are gone. The title still says "Practice mode: no real money" under PvP and Solo (`opening.ts:55`) |
| 14 | Collection reveal / wrapping | **Fixed in Practice** / **not online** | `d-3x-collection` vs `d-6x-online-collection` (numbers 1–64) |
| 15 | False affordances / silent disabled | **Fixed in Practice** / **not online** | Online Base: disabled upgrade tiles are the same pale cyan as live buttons (`d-6x-online-base`) |
| – | Stacked centre banners | **Not fixed** | `d-5x-online-play`: MARGIN CALL card + "Placed · Floor 1 · Spot 2" toast + 2 creature labels in one stack |
| – | Reduced-motion black heroes | **Fixed** | `p-07-title-reduced-offline-1s` |
| – | `user-scalable=no` | **Not fixed** | `index.html:7` |

## Top 10 fixes (ranked by impact)

| # | Problem (evidence) | Exact change | Effort |
|---|---|---|---|
| 1 | **The online room's panels are second-class next to Practice.** Online Collection is a 64-cell grid of numbers with one face (`d-6x-online-collection`, `online/home.ts:314-326`), while Practice shows art cards with names and tiers (`d-3x-collection`). Online "Your base" is a raw dashboard (`d-6x-online-base`): tiny caption "Home · Upgrades available", disabled upgrade tiles styled like live buttons, "Go to the gold circle…" text running into the Moonswap button, "Own in 3556 s", and a stretched PEPE logo. A MagicBlock judge plays the online room, so this is the screen they judge. | Render the online Collection with the Practice book component: same tile, greyscale silhouette for undiscovered, name and tier chip, fed by `discoveredBits`. Rebuild the online Base panel with the Practice "Your base / Upgrades" tab layout: 2×2 tabs, a bank+Collect bar, upgrade rows with "Need N more" disabled labels, and pad cards with art. Use `time()` for "Own in" (m:ss). Fix the logo with `object-fit: contain` and a square box. | L |
| 2 | **The online Live market contradicts the HUD.** The desktop panel lists every coin as "Market closed" while the bottom ticker shows "SOL $60.21 +0.03%" (`d-6x-online-prices` vs `d-5x-online-play`). On phone, the rows say "SOL $60.21 *Waiting for live prices*" (`p-6x-online-prices`). `online/ui.ts:99` returns "Market closed" whenever `validPrice` fails, even for 24/7 crypto. Every link reads "Price source ↗ ↗" (a text arrow plus `address()`'s arrow, `online/ui.ts:160`) and is 21 px tall. | Use the same three states and copy as the Practice market: "Warming up · Ns to go", the price plus a coloured % chip, and "Closed" only for equities. Derive the panel and the ticker from one function so they cannot disagree. Drop the literal "↗" from the label. Make the row itself the 44 px link, or put the source link on an ⓘ icon with a 44 px hit box. | S |
| 3 | **Phone crash state in the online room eats 32–37 % of the screen.** The 2-row HUD plus the red "MARGIN CALL! FAST BEAR WAVE · Plaza · Safe" banner end at 249 px of 667 (`s-5x-online-hud`, `p-5x-online-hud`; banner top is set at `ui/marketHud.css:288`). Practice handles the same moment at 23 %. | Under 475 px, while the alarm is up, make the alarm replace the goal-card row (same slot, `top: 61px`) instead of stacking under it. Collapse it to one line ("🔥 Bear wave · climb ↑ 6 m"). Bring the goal card back when the alarm clears. | S |
| 4 | **Centre text collisions in online play.** At 1440 the crash card, the "Placed · Floor 1 · Spot 2" toast and two floating creature labels pile into one stack (`d-5x-online-play`). The opening "Rollup interrupted · Reconnecting…" toast lands on a "7 Wen/s" label (`d-5x-online-guide`). Round 13 flagged the same thing in Practice. | Make one centre toast lane: while `#net-alarm` is visible, queue toasts *below* it with an 8 px gap (or hold them until it clears). Fade 3D `.float` labels whose screen rect overlaps the toast or alarm rect (one rect test per frame). | S–M |
| 5 | **The phone price pill drops the market move**, which is the core "Play the Market" signal. Desktop shows "+0.12 %" in green or red. The phone pill shows only "AVAX $6.15" (`p-20-hud`, `ui/marketHud.ts:56`: the `mobile` branch returns symbol + price only). Players on phone can't tell if their coin is boosting them (+50 %) or not (−30 %). | In the mobile `quote()` branch, add the `<em class="rise/fall">` change under the price (or tint the pill border green or red), with "warming" while `move === null`. The width fits: the pill is 109 px and the rank chip above it is 97 px. | S |
| 6 | **The results podium is flat for a game finale** (`d-5x-online-results`, `ui/round14.css:68-90`): three pastel tiles with text, no character, no You-specific reaction, no tip, no reward beat. A last place (#8 of 8) gets the same layout as a win. | Put each top-3 runner's face (already in `face()`) on the tiles, with #1 raised. Add a Mertpooh reaction sticker by outcome (win / top-3 / rest), as an existing art pose. Add one data-driven "next time" line from the player's stats (for example "0 steals: try a Yoink on floor 1"). Make results rows 44 px tall with the name link covering the row (now 16 px). | M |
| 7 | **Confusing CTAs in the Practice economy panels.** On 375 Upgrades, three rows each show an identical yellow "Collect 2,960 Wen" button (`s-4x-menu-upgrade`, `ui/panels.ts:255`). At home, "Collect 0 Wen" stays a lit primary button (`d-4x-menu-upgrade`, `p-4x-menu-home`). The first frame shows a locked "Need 476" button with no noun (`d-10-practice-enter`, `ui/hud.ts:261`). | Show Collect once, in the bank bar. Label rows that need it "400 Wen · Collect first" as disabled lime. Disable and dim Collect when the pile is 0. Rename the lock chip "Lock · 476 Wen to unlock", as online already does ("Lock · Need 500"). | S |
| 8 | **The title at 375×667 hides both hero characters** behind the secondary buttons and the footnote. Only their pedestals show (`s-01-title`; zoom shows the penguin and Mertpooh bodies covered). The title still claims "Practice mode: no real money" under PvP and Solo (`opening.ts:55`). | Under `max-height: 700px`, scale the hero stage to about 0.8 and drop it behind the CTA stack, or hide the pedestals and peek the heroes from the sides. This is layout only; the art stays. Change the footnote to "Solana devnet · no real money" (true for all three modes). | S |
| 9 | **Leaderboard and link tap targets.** Wallet-name links are 18–22 px tall on the title leaderboard, results, match points and lobby. Ranking is by wins first, so "#9 · 0 wins · 446,109" sits under "#8 · 1 win · 579" with no cue (`d-02-title-leaders`). There is no pinned "You" row for a guest who has played. | Make each row a 44 px `<a>` (or add `padding-block: 11px` to the link). Bold the "Wins" header as the sort key with a ▼, or sort by points. Pin "You · #n" (or "Play a match to get ranked") at the bottom. | S |
| 10 | **Small accessibility gaps.** Dialogs open with focus left on the trigger (`role="dialog"` exists at `ui/panels.ts:1197`, but nothing calls `.focus()`). Tab after title Settings drops to `BODY`. The cyan focus ring is low-contrast on the blue "Solo vs 7 bots" CTA (`d-03-title-focus`). Pinch zoom is blocked (`index.html:7`). The HUD ticker shows "$2.41 …", which reads as truncation, while the market says "Warming up · 21s to go" (`d-20-hud`). | Focus the dialog's first control (or its `h2` with `tabindex=-1`) on open and trap Tab inside. Remove the stray focusable/body gap after Settings. Add a 2 px dark inner ring (`box-shadow: 0 0 0 2px #170d26`) under the cyan outline. Drop `maximum-scale=1,user-scalable=no`. Replace the ticker "…" with a small "warming" pill or a progress tick. | S |

## Other notes (lower impact)

- **Escape in an online room** opens "Match in progress / Leave match" when no panel is open (`online/match.ts:1018`). That's fine on desktop, but there's no undo or confirm on Leave match. It is red, so that's probably OK.
- **The online menu button** on phone didn't resolve via `.pMenu`. The in-match menu works through Esc, and the hamburger is present (`p-5x-online-play`). Its contents are touch-aware.
- **The online lobby** title stays "Finding runners" during "Opening room / Waiting for rollup delegation", and the progress bar looks full from the start (`p-5x-online-waiting`). Consider "Opening your room" plus a stepped bar.
- **On the desktop guide's first frame**, "Skip guide" covers the 3D "Build floor 2 · 46,280 W" sign, and a "Your base · Open · ready" label floats over the far stairs, away from the player's base (`d-10-practice-enter`).
- **The camera clips through lamp posts and poles** during the guide on desktop (`d-12-guide-06`) and phone (`p-12-guide-12`). Add an occluder fade on props between camera and player.
- **Airdrop odds** list four 0 % tiers (`p-3x-airdrop`). Collapse them into "Mythic+ · 0 % in Practice".

## Coverage

- **Title**: loading, title, Wallet, Settings, My Base, Leaderboard (online, plus offline with Retry), focus order, reduced motion with the server offline, and Solo with the server offline.
- **Practice**: entry, all guide beats, post-guide HUD with chips, ticker/pill, Collection, Pawn Shop, Market, Standings, Airdrop, Menu, How to play, Settings (and Controls on touch), Upgrades, and Your base, all at 1440/390/375. Pawn Shop at 1440/390 was missed by my selector; I covered it at 375.
- **Online**: one room (#83), covering lobby, guide, HUD, play, crash, in-match menu, Live market, Match points, Your base, Collection, results, settlement and details, captured at all three sizes from one session.
