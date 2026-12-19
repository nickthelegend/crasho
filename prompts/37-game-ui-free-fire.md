# Round 26: a game screen, not a document

Nick, Dec 19: "the ui is shit and the game ui is really shit", "too much text — a game should not have these",
"check the Free Fire game", "make the spaces between the brainrots big", "separate sections for all categories of
brainrots". Claude judged all 29 round 25 screens (qa/round25/*.jpg): every play screen shows ~20 text items at once.

Read first: qa/round25/*.jpg (current state), game/src/ui/*, game/src/render/*, game/src/game/state.ts,
backend/programs/crasho/src/logic.rs (`socket_pos`, `BLOCK_START`, `DISC_X`), backend/sdk/src/index.ts (`MAP`).

## Keep (do not touch)
Fonts, CRASHO logo, Mertpooh and all creature/character art, title screen art, the clay look and palette, chain logic
other than the street layout below. Never copy Free Fire's art, logo, icons or names: it is a LAYOUT reference only.

## 1. Free Fire HUD layout (play screen, desktop and 390 px phone)
Free Fire's battle HUD convention: corners only, centre stays clear, icons + numbers instead of words, big round
action buttons on the right, joystick bottom-left, a tiny feed that fades.
- **Top-left:** a mini-map (top-down radar, ~120 px desktop / 96 px phone): street, 8 bases as dots (yours highlighted),
  the plaza, your arrow, the current target as a pulsing dot. It replaces the two-line objective pill. Under it, at
  most one short objective chip (icon + ≤3 words + distance), e.g. "⚑ Steal · 23 m".
- **Top-centre:** one timer capsule: Crash countdown (big number). Shield/TEE state becomes a small icon on the capsule,
  not a second text line. During a Crash it reads "CRASH" + seconds, red.
- **Top-right:** rank badge (#3/8 with a trophy icon, points as a number), Airdrop as an icon with a countdown ring,
  sound and menu as icon buttons. Delete the "Heist +220-400 · #1 +100 · Tag +80" line everywhere.
- **Wallet:** coin icon + Wen number + small "+34/s"; Collect becomes a coin-bag icon button that glows when there is
  something to collect (no "Collect 0" text).
- **Right side, bottom (desktop and phone):** big round contextual action button (Grab / Yoink / Place / Home / Ride,
  icon + one word), smaller round buttons stacked around it: jump, Lock (padlock + timer ring), Auto (robot icon).
- **Bottom-left:** joystick on touch; on desktop that corner holds 3 round icon buttons: Base & shop, Collection,
  Pawn Shop (icon + tooltip on hover, no words on the button).
- **Price strip:** remove the 4-coin bottom ticker from the play screen. Show ONLY the coin the player carries or the
  next Crash coin, as one small chip near the timer. Full prices stay in the market panel.
- **Feed:** right edge, max 2 lines visible, ≤4 words each, fades after 2.5 s (e.g. "+259 heist", "Passed Benny → #1").
  One centre banner at a time for big moments (HEIST BANKED!, CRASH!), 1.2 s, no sub-text.
- **World labels:** a creature shows a floating label only when it is the nearest grabbable one (≤12 m) or targeted:
  rarity colour pip + Wen/s. No names, no timers on far pads. Base signs: "BASE 02" only.
- **Budget (hard rule, add a test):** on the play screen at any moment, outside numbers, at most 12 visible words.
  Write a DOM test that counts words in visible HUD text nodes for a busy Practice state and fails above 12.

## 2. Panels: icons and numbers, no paragraphs
Base & shop, Match points, Town standings, Your creature, Collection, Pawn Shop, Settings, lobby dialogs:
- No sentence longer than 6 words. Delete rules/formula paragraphs ("Heist +220-400 · +1 per 10 base Wen/s…",
  "Bot copies kept today… Resets at midnight UTC…"). Rules live in one "How points work" sheet behind an (i) button,
  as 5 icon rows max.
- Upgrades as cards in a grid: icon, level pips, price with coin icon, one button. "Need 8,000 Wen more" → greyed price.
- Standings: rank, avatar, name, points. Secondary stats only in a tap-to-expand row.
- Lobby / waiting / error dialogs: title + one line + buttons. "Details" stays collapsed.
- The lobby/title menu follows Free Fire's lobby layout: big primary START (Solo vs 7 bots default, mode switch chip
  above it) bottom-right on desktop, bottom-centre on phone; secondary icons (My Base, Leaderboard, Settings) in a
  left icon column; Mertpooh centre stage. Keep the CRASHO logo and art.

## 3. The street: wide spacing and one section per rarity
Now: two columns at x = ±2.5 m, a row every 5 m, rarity blocks of 60 m that run into each other with no visible
border. Change to:
- Each block (Green/Common, Yellow/Rare, Orange/Epic, Red/Legendary, and the Rug Vault) is its own **section**: an
  arch gate at its entrance with a big sign (rarity colour + tier name, ≤2 words), its own floor colour band, low side
  fences, and an empty gap of ≥12 m between sections.
- Pads at least **8 m apart** from any other pad (centre to centre), in 2–4 columns spread across the street width,
  staggered so the run lane stays clear. Widen the street if needed.
- One source of truth: the program's `socket_pos` (logic.rs), the SDK `MAP`, Practice (`state.ts` stock placement),
  physics, renderer, bots and the guide must agree. Keep `STREET_SLOTS`, the socket count 94, the account layout and
  instruction signatures unchanged; only positions change. Recheck everything that depends on street distances: Crash
  wave timing (`MAP.crash.streetMm`, `REFUGE_D`, vault plate, `insiderReveal`), grab/tag radii, bot paths, guide
  arrows, minimap. Add a Rust test and a TS test that every pair of sockets is ≥8 m apart and that TS and Rust
  positions are identical.

## Checks (all must pass, report numbers)
- backend: `cargo test`, `npm test`, `npx tsc --noEmit -p .`; game: `npx tsc --noEmit`, `npm test`, `npm run build`.
- Screenshots at 1440×900 and 390×844 of: title, lobby, play (street, base, Crash), each panel. Save under
  qa/round26/ (jpg, keep the folder under 5 MB) with a side-by-side of before (qa/round25) and after for 4 screens.
- The word-budget test.
- Do not deploy, commit, read keys or send devnet transactions. Stop every process you start.
- Report in qa/round26/REPORT.md: a table of what changed per screen, word counts before/after, and the checks.
