ROUND 14: MAKE IT FUN AND CLEAR (autonomous). You are Astra 6.3 in projects/scappa-v2 (branch backend-v2). You MAY edit
game/ and backend/server/src/bots.ts (bot pacing only). Do NOT edit backend/programs/ (round 13 just changed it; I deploy).
Never deploy, never commit, never read/print/copy .keys/ or .env (server runs, if needed, get only
CRASHO_HOST_KEY as a path you are given; prefer the hosted server https://crasho.201-18-198-162.sslip.io via
VITE_CRASHO_SERVER). Never install software or extensions. No mocks, no fake success. Stop every process you start.

Read first: qa/round13/judge-1-gameplay.md (fun, 5/10) and qa/round13/judge-3-ui.md (UI, 6.5/10). Their TOP lists are
the spec. Screenshots in qa/round13/judge1/ and judge3/. Evidence goes in qa/round14/, report in qa/round14/REPORT.md.

Owner rules: keep the fonts, the CRASHO logo, the Mertpooh mascot, the title screen, the three-colour buttons, the
modal style, the lobby cards and the creature art. Polish within the look; no restyles. Phones are first-class.

Goal: a first-time player has fun in the first 60 seconds and understands the loop without reading. Fix, in this order:
1. FIRST MINUTE. A short, skippable, playable onboarding on first Practice (and first online match): grab a creature,
   place it, watch Wen tick, yoink one, run to a green candle when the Crash comes. Script the FIRST Crash so it lands
   while the player is out on the street carrying something (judge 1 #4). Never block a returning player.
2. CAMERA. Collision against walls, signs, poles and roofs (raycast / spring arm), so it never ends inside geometry at
   bases or while raiding (game/src/render/view.ts). Smooth, no jitter.
3. BOT PACING. Bots must feel like rivals, not runaway winners: rubber-band their placement/upgrade rate to the player's
   progress (practice and server bots), no remote base locks (a bot can only lock its base when standing in/near it, same
   rule as humans; fix bots.ts:177 and the practice equivalent in economy.ts), and target humans at fair weight.
   Online: compare a solo room's final points before/after.
4. HUD DIET. One HUD language for Practice and Online (same widgets, labels, time formats e.g. 9:55 not 594s). Cut to
   what matters every second (Wen + income, carry, shield/Crash timer, goal); move the rest behind a tap. Phone top HUD
   <= 15% of the height. Fix the ticker running under the key hint. Live market panel in player words, not dev output.
5. GAME OVER. Lead with the player's own result (place, Wen, steals, best moment), then the podium, then a compact table;
   Play again and Home visible without scrolling at 390x844.
6. GUIDE ARROW. Path-aware (around walls), and points at the best affordable target, not always the nearest Common.
7. REWARDS AND JUICE. Big moments (Legendary, steal, Crash survived, liquidation, airdrop) get distinct sound, camera
   punch and a short celebration, not just a toast. Distinct jingles per event type (use the existing audio system).
8. ECONOMY FEEL (practice + online client copy; chain rules are fixed): Send It 10x must not be free money in Practice
   (match the chain's liquidation/entry rules); idle Wen always has a visible next thing to buy; greyed buttons say why;
   Bench auto-suggests swapping a better creature onto a pad; warn before the new-player shield ends.
9. PHONE CONTROLS. No keyboard instructions on touch devices (Help, menu, Settings → Controls show touch controls).
   Tap targets >= 44 px. Scroll hints on tab rows. One Settings screen (title and in-game the same).
10. BROKEN BITS from judge 1: "E Grab" shown when the server says it is out of range; flat cards before models load
   (use a proper loading placeholder); unexplained "Market closed" banner pausing Send It (explain or remove); "0 online
   · 0 rooms live" on the title (hide when 0 or show something true and positive); reloading Practice mid-wave.
11. Remaining items from both TOP lists (offline error needs a Retry button, number/plural formatting, leaderboard
   layout, wallet choice carrying into the lobby, collection grid).

Server note: the only CRASHO server is the hosted one (its host wallet lives on the VPS), and it runs the CURRENT
bots. You cannot run the server locally. Prove bot pacing with server tests (backend/tests) and Practice runs; I deploy
your bots.ts and measure a live room afterwards. Online client changes must be exercised in a real browser against the
hosted server (a production build of game/ served locally with VITE_CRASHO_SERVER set): unit tests missed a browser-only
bug last round (instruction data is a plain Uint8Array in the browser, not a Node Buffer).

Prove it: before/after screenshots at 1440x900 and 390x844 for every screen you touched; a 2-minute first-time Practice
run recorded as a frame sequence or video showing the onboarding and the scripted first Crash; one online solo room on
the hosted server (room number, final points table) to show the new HUD/game over online. Checks: `cd game && npx tsc --noEmit -p . &&
npm run build && npm test` and `cd backend && npx tsc --noEmit -p . && npm test`.
Final answer: per item, result, files, evidence paths, honest gaps.
