# Round 20 · Judge 3 · UI/UX (hit-mobile-game bar)

19 December 2026, 14:40–15:25 UTC · hosted build https://crasho.vercel.app (HEAD `893db49`) · headless Chromium + SwiftShader (fps ignored).
Viewports: 1440×900 (`d-`), 390×844 (`p-`) and 375×667 (`s-`). Both phones ran with touch emulation (`hasTouch` + `isMobile`).
Screenshots: `qa/round20/judge3/` (91 JPEGs, 5.2 MB). Scripts and raw captures stayed in the session scratchpad. Every browser I started was closed.

Method: I played the Practice guide with real key input. The script steered toward the guide arrow's rotation and held E when the hand said Grab/Place/Hold. It did not use Auto run or any debug hook, because the hosted build has none. I captured every Practice panel and HUD chip at all three sizes, plus a Practice Crash on each. For online I started **one** "Solo vs 7 bots" guest room after `/health` read `live:0, queue:0`. It never opened (see Online below), so I could not judge the online panels.

## Score: **7.5 / 10**

**Why:**
- **Title and Practice are now very close to a shipped mobile game.** The phone HUD takes two tidy rows (13–16 %), and the price pill shows the move. Every sheet traps focus, I measured zero overflow and zero sub-44 px phone targets, and reduced motion is respected.
- **The online path failed for me.** A judge who taps Solo can hit a "Can't join" card in engineering language, with a futile Retry as the primary button, while the title footer says "Server ready".
- **The guide's raid step stranded my runner on both phones**, and on one of them the camera lost the player.
- **None of the round-18 online polish could be seen live today.**

## Online: what actually happened (room #89)

| Time (UTC) | Screen | Evidence |
|---|---|---|
| 15:03:41 | `/health` → `ok:true, live:0, queue:0`; the title footer reads **"Server ready"** | `d-01-title` |
| 15:03:55 | Wallet sheet, then "Play as guest" | `p-30-online-wallet` |
| 15:03:59–15:04:21 | Lobby: "Finding runners · Verifying your session", then "Retry 2 of 4 · Checking for your seat" | `p-301`, `p-302`, `p-303-online-retrying` |
| 15:04:49 | WS error: *"Room failed: room 89 base-homes failed on attempt 1: Devnet sponsorship limit reached. Retry after midnight UTC. No depo[sit is needed]"* | `p-307-online-fail` |

The final card reads "Can't join · Room #89 on Solana · Attempt 2 of 4", then the raw error, then a lime **Retry** button. Retry cannot succeed for about 9 hours. The limit comes from `backend/server/src/trust.ts:137-138`, which applies a per-IP cap of 0.05 SOL/day and a global cap of 0.5 SOL/day with the same message for both. The judges share one IP, so this may be the per-IP cap. Either way, a real judge on shared office or conference Wi-Fi can hit the same wall, and nothing on the title warns them. I did not open a second room, because it would fail the same way until 00:00 UTC.

## Measurements

| Check | Result |
|---|---|
| Horizontal overflow (`scrollWidth <= innerWidth`) | **Pass on every screen at all 3 sizes**: loading, title, Wallet, Settings, My Base, Leaderboard, every guide beat, the HUD, all 11 menu panels, Controls, Help pages, chips, the Crash, the reduced-motion runs, and the online wallet, lobby and error. |
| Console / page errors | **0** in all runs. The only output was the known "MWA not registered" warning and SwiftShader GL perf warnings. |
| Tap targets < 44 px | **Phones: none** on any measured screen (title, dialogs, HUD, all sheets, Crash). Leaderboard rows and links now pass. **Desktop:** only the clickable 3D world labels: "Your base · Open · ready" (`data-go=base:0`) at 94–141×40 and player name pins (`pin:N`) at 133–158×41. |
| Phone top HUD (% of screen) | Guide: 108 px = **13 %** (390) / **16 %** (375). After the guide: 110 px = 13 % / 16 % (`p-20`, `s-20`). **Practice Crash:** the alarm pill replaces the goal/pill row, so the chrome ends at about 100 px = **12 % / 15 %** (`p-23-crash-alarm`, `s-23-crash-alarm`). The red candle chart sits below that, over the street, down to 269 px (32 %) at 390. Desktop: 146 px = 16 %. Online: not measurable (room never opened). |
| Text collisions | None inside any sheet or dialog. In the world, the centre toast sits over 3D name labels ("Copy Cat Carl · 275" under "Apple Polish Pro · Printing Wen", `d-14-guide-raid-toast`). The 375 spot picker covers the runner (`s-12-guide-place-picker`). |
| Keyboard-only copy on touch | **None.** The guide reads "Left stick · Tap hand" / "Hold the hand on the pad", and Help, Controls and the Crash alarm are touch-aware. Desktop correctly shows WASD/E and an "E Place" chip. |
| Dialog focus | Every title dialog and Practice sheet puts focus inside on open, and Esc closes and returns focus to the trigger. Tab stayed trapped in 20–25 presses in Wallet, My Base, Leaderboard, Menu, Pawn Shop and every sheet. **Exception:** title **Settings**. The order runs close › help › bind › … › reset, then **BODY › sound › wallet › pvp › bots › practice**, i.e. focus leaves the sheet for the title behind it. |
| Focus ring | A 3 px yellow outline with a dark outer ring. Visible on cream, purple and the CTAs. |
| Reduced motion (OS reduce) | Title `body.still`, 0 running animations. Practice `body.reduce`, 0 running animations. The Settings "Reduced motion" toggle sits next to **Camera shake On** and **Flashes On**, which stay on by default (`s-03-settings-bottom`). |
| Pinch zoom | Allowed (`width=device-width,initial-scale=1,viewport-fit=cover`). |

## What's good (keep)

- **Loading and title** (`d-00`, `d-01`, `p-01`, `s-01`):
  - the CRASHO logo with Mertpooh peeking, and the candy lime/blue/yellow CTA ladder;
  - three 44 px secondary chips and the status footer;
  - the penguin and Mertpooh on pedestals.
  At 375 both heroes are now visible, small, under the chips. Keep it all.
- **Wallet / lobby / error cards** (`p-30`, `p-301`): the creature-on-card lobby is the best-looking connection flow in the event. The copy "One signature. The server pays the fees. Every move runs on MagicBlock." is short and honest.
- **The guided first minute** (`d-10` → `d-15`, `p-10` → `p-14`):
  - one goal card with a face, a hint and a live arrow + metres;
  - a floor picker that teaches "Top floor = 3.0 s to steal";
  - the earning beat ("+9 Wen/s" over the pad plus a count-up toast).
  "Skip guide" is always there, and the HUD stays quiet until the guide ends.
- **Phone HUD after the guide** (`p-20`, `s-20`):
  - row 1: Wen/Collect · Crash/Shield · rank · menu;
  - row 2: goal · price pill · Airdrop;
  - the stick, the hand, the Juke chevron and two bottom actions.
  The price pill now shows the move (`+0.02%`, `p-23-crash-wave`) or "Warming 56s".
- **Crash alarm on phone**: one red pill, "Medium bear wave · Safe", takes over the second row. It's compact and readable (`p-23`, `s-23`). Desktop keeps the fuller "MARGIN CALL! · Medium wave" (`d-23-crash-alarm`).
- **Practice sheets**:
  - On phones they're bottom sheets with 2×2 tabs, a single bank bar with a disabled "Collect 0 Wen", and "Need 305 Wen more" disabled upgrade rows.
  - Collection shows greyscale silhouettes with name and tier chips.
  - Airdrop has odds and "Delivered automatically. No gas. No forms.".
  - Standings highlight "You" in lime.
  - Next Cycle shows "Hold 1s".
  It all reads as one coherent system (`p-21-*`, `s-21-*`, `d-21-*`).
- **Leaderboard**: a "Wins ↓" sort cue, #1–#3 badges and a pinned "You · Complete a heist to rank." (`s-02-title-leaders`).

## Round-16 fixes → status (checked live today)

| # | Round-16 item | Status | Evidence |
|---|---|---|---|
| 1 | Online Collection/Base second-class | **Not verified.** The room never opened. Round 18 claims shared components, but I can't credit what I couldn't see | `p-307-online-fail` |
| 2 | Online market contradicts the ticker | **Not verified online.** Practice: the panel and the ticker agree (both "Warming 27s" / "Market closed") | `d-21-panel-market`, `d-20` |
| 3 | Phone online Crash 32–37 % | **Fixed in Practice** (12–15 %, alarm replaces row 2). Online not verified | `p-23`, `s-23` |
| 4 | Centre toast collisions | **Partly.** One toast lane now, but world name labels still show through it | `d-14-guide-raid-toast` |
| 5 | Phone price pill drops the move | **Fixed** | `p-23-crash-wave` (+0.02 %), `p-20` (Warming 56s) |
| 6 | Flat results podium | **Not verified** (no room) | — |
| 7 | Confusing Collect / Lock CTAs | **Fixed.** Collect appears once in the bank bar and is disabled at 0. "Lock · Need 462 Wen" | `p-21-panel-upgrade`, `p-20` |
| 8 | 375 title hides heroes; wrong footnote | **Fixed** ("Solana devnet · no real money"). **Partly:** title Settings still says "Practice mode: no real money" | `s-01-title`, `d-02-title-settings` |
| 9 | Leaderboard tap targets / sort / You row | **Fixed** | `s-02-title-leaders` |
| 10 | Dialog focus, Settings→BODY, ring contrast, pinch zoom, ticker "…" | **Mostly fixed.** Focus goes inside, the ring is strong, zoom is allowed, the ticker says "Warming 56s". **Not fixed:** Tab escapes the title Settings sheet | see Measurements |
| – | Camera clips through lamp posts | **Not fixed** | `p-13-guide-lamp-occlusion`, `d-12-guide-place-picker` (dithered pole fills the left third) |
| – | "Skip guide" over the 3D "Build floor 2" sign (desktop) | **Not fixed** | `d-10-guide-start` |
| – | Airdrop odds list 0 % tiers | **Not fixed** (Mythic 0 %, Whale 0 %, …) | `s-22-chip-airdrop` |

## Top 10 fixes (ranked by impact)

| # | Problem (evidence) | Exact change | Effort |
|---|---|---|---|
| 1 | **The online entry dead-ends when sponsorship runs out, and nothing warns you first.** The title says "Server ready" (`opening.ts:85`) and `/health` says ok. After about 70 s of "Finding runners" and "Retry 2 of 4", the card shows raw internals ("room 89 base-homes failed on attempt 1") under a header that says "Attempt 2 of 4". The primary button is a Retry that can't work until 00:00 UTC (`p-307-online-fail`, `online/index.ts:125-140`, `server/src/trust.ts:137-138`). For a MagicBlock judge this is the whole chain story, blocked. | (a) Add the real budget to `/health`, e.g. `sponsor:{ipLeft, dayLeft, resetsAt}`. Have the title footer say "Free online rooms used up · back in 8 h 55 m" and put the same sub-label under PvP/Solo. (b) Throw a typed `SponsorLimit` error that the client doesn't auto-retry. Show plain copy ("Today's free devnet rooms are used up. They reset at 00:00 UTC, in 8 h 55 m."), make **Practice** the lime primary, and keep Retry/Connect wallet as secondary. Drop "base-homes failed on attempt 1" from player-facing text and keep it in a "Details" disclosure. (c) Give the per-IP and global caps different messages. No faked success: if there's no budget, say so. | M |
| 2 | **The guide's raid step can strand a player, and the camera can lose the runner.** On 390 the runner sat for 3 minutes at "Raid Stable Sid · 3 m", with the camera looking at bare floor and no player in frame (`p-14-guide-camera-lost-player`). On 375 it sat at "12 m" (`s-14-guide-raid-stuck`). The guide blocks Crashes, so nothing else happens. Lamp posts and poles fill the frame (`p-13`, `d-12`). My steering is a script, but a new player pressing into a wall sees the same thing. | Camera: sphere-cast from player to camera each frame and pull the camera in front of any hit (or fade the occluder to 25 %). Never let the follow target leave the frustum. Guide: if `dist(p, step)` hasn't dropped by 1 m in 12 s, pulse the goal card and show "Stuck? Tap to walk me there", which runs the existing Auto path for that one waypoint. Do the same after 30 s on "Hold to steal". | M |
| 3 | **Tab leaves the title Settings sheet**, going reset › BODY › sound › wallet › pvp… The other dialogs trap Tab. | In `ui/dialogs.ts` the trap uses the cached `active` node (lines 5–22, 46–62). When the Settings sheet re-renders, `active` can point at a detached node, so `controls(active)` is empty and focus falls to BODY. In `sync()`, re-query `#modal [role=dialog]` on every Tab instead of trusting `active`. Also give the title sheet (`.sheet.narrow`) `role=dialog` so it isn't missed. Add a test that tabs 30 times from Close. | S |
| 4 | **The first minute's market strip is mostly "Warming 56s" and "Market closed"** (`d-20`, `d-23`). On a Saturday, 2 of 5 desktop slots show XAG/XAU "Market closed", and the phone pill can land on PEPE "$0.000004153 Warming 56s" (`s-20`). The "Play the Market" signal is the least lively thing on screen when a judge first looks. | In `tickerPage()` (`ui/marketHud.ts:15-22`), skip closed markets unless they're on a pad. Show one "Warming 0:56" badge at the strip's left (already there) and drop the per-coin "Warming Ns". Show the price alone until the move exists. On phone, prefer SOL or the highest-producing owned coin over sub-cent coins. | S |
| 5 | **Meta/dev copy leaks into the game.** "Owned = practice. Real ownership comes later." appears in Settings (title and in-game) and Your base (`d-02-title-settings`, `p-21-panel-home`, `ui/panels.ts:349`). The title Settings starts with "Practice mode: no real money" even though the player isn't in Practice (`ui/hud.ts:44`). | Show the Practice banner only when `h.gaming()` in Practice. Delete "Real ownership comes later" everywhere; the devnet footnote already says "no real money". | S |
| 6 | **Jargon and inconsistent numbers.** Standings rows read "R0 · 1 placed · 0 Yoinks · 0 tags" (`p-21-panel-scores`). Next Cycle says "R1 · ×1.50 production" (`panels.ts:701`). Upgrades shows "Build floor 2 · 46,280 Wen · 0/2" next to "Need 46.2k Wen more" (`p-21-panel-upgrade`). Controls says "Tap ↑ to jump" (`ui/guide.ts:6`), but the button is a double chevron, and Help says "double chevron". | Rename "R0" to "Cycle 1" (or hide it at R0). Drop the price from the Build floor title and show one number format (46.2k or 46,280, not both). Make the Controls copy "Tap ⇈ (double chevron) to jump", matching Help. | S |
| 7 | **The floor/spot picker is hard to read and covers the runner on small phones** (`s-12-guide-place-picker`, `p-12`, `d-12`). Unavailable spots show white numbers on cream, which are near invisible. At 375 the card sits over the player. | Disabled spots: lock glyph and number at ≥4.5:1 (#6b5a86 on cream). Under 700 px tall, anchor the picker above the hand button on the right (bottom: 160px; right: 12px), not centre-screen. | S |
| 8 | **The world layer competes with UI chrome.** The centre toast lane sits over 3D name pins (`d-14-guide-raid-toast`), "Skip guide" covers the "Build floor 2" sign (`d-10`), and the clickable 3D labels are 40–41 px tall on desktop. | Each frame, fade `.float` and `pin:` labels whose rect overlaps `#toast` or `#pAlert` (one rect test). Push the floor sign's label down or hide world labels under top-right chrome. Give clickable world labels `min-height: 44px` via padding. | S |
| 9 | **Reduced motion is half-applied.** With OS reduce on, Camera shake and Flashes still default to On (`s-03-settings-bottom`, `save.ts:9-12`). The Crash's full-screen red vignette and shake are exactly what reduce-motion users opt out of. | Derive the defaults from the media query: `shake: !reduce, flash: !reduce`. Keep the toggles. | S |
| 10 | **Small phone HUD ambiguities.** The Airdrop chip is just a gift icon and "4:54" (`p-20`), with no noun. At 390 the Crash candle chart runs across the middle of the street (y 240–300) where the player is looking for stairs (`p-23-crash-alarm`). Airdrop lists four 0 % tiers (`s-22-chip-airdrop`). | Make the chip "Drop 4:54" (it fits in 55 px at 12 px font, or wrap it in two lines). On phones, cap the candle chart at 45 px tall, 60 % opacity, and keep it above the alarm pill. Collapse the 0 % tiers into one line: "Mythic and up · 0 % in Practice". | S |

## Other notes

- **Practice entry takes 17–22 s** from the title tap to the first controllable frame under SwiftShader. That's fps-bound, so I ignored it, but the loader has no progress text in that gap on a slow phone.
- **The guide's grab beat flickers** between "Run to this brainrot" and "Grab it!" every 1–2 s as you edge in and out of grab range (desktop log, 25–51 s). Add 0.3 m of hysteresis to the "Grab now" radius.
- **The desktop goal card keeps "Run to Green · Magnet · 250 Wen ✓" during a Crash** (`d-23-crash-alarm`). On phone the alarm correctly replaces it. On desktop, swap the hint to the escape line while the wave is live.
- **Comedy toasts** ("It's a cloth. It's $19. You'll buy two.", "Graded 10. Worth 0.0000001.") land well, and they come from a single lane.

## Coverage

- **Title:** loading, title, Wallet, Settings (top and bottom), My Base, Leaderboard, Tab order of each dialog, Esc behaviour, reduced motion. All at 1440/390/375 except reduced motion (375).
- **Practice:**
  - the guide played with real keys from entry through grab, carry, place picker, earning, raid and hold-to-steal (desktop), and to the raid step (both phones);
  - the post-guide HUD;
  - all 11 menu panels (Menu, Your base, Upgrades, Pawn Shop, Collection, Live market, Standings, Airdrop, Next Cycle, Help ×2 pages, Settings + Controls);
  - the rank, Airdrop and price-pill chips;
  - a Crash alarm at each size.
- **Online:** wallet sheet, lobby, retry state and the "Can't join" card at 390 (room #89). The Collection, Your base, Live market, phone Crash alarm, toasts and podium were **not reachable** because the server's devnet sponsorship limit was hit.
