# Round 25: gameplay to a 9

Read `qa/round21/judge-1-gameplay.md` (gameplay judge, 7.0/10, judged the hosted round 21 build) and its screenshots
in `qa/round21/judge1/`. Do its top 10 in order; the owner wants 9–10/10. Practice first, and the same rule in the
online room wherever it lives (`backend/server/src/bots.ts`, the program).

Also fix four things Claude saw in round 22's own online screenshots (`qa/round22/p-online-alarm.jpg`,
`p-online-hud.jpg`, `p-online-results.jpg`):
- two stacked red Crash pills say the same thing ("Slow bear wave · Safe" and "MARGIN CALL! Slow bear wave") —
  one pill, one message;
- the world sign "Build floor 2 · 46,280 Wen" runs off the left edge at 390 px — clamp world labels to the viewport;
- "Street sealed in TEE" is clipped in the phone HUD at 390 px — shorten ("TEE sealed ✓") or wrap;
- one bot ends a room with 5.74M Wen while others have 50–200k (one revealed Insider decides the match) — this is the
  judge's fix 1 territory: cap or spread the Insider/whale payoff so a single event can't decide a 5-minute match.

**Another build session runs in this worktree at the same time** (round 24, MagicBlock breadth,
`prompts/35-magicblock-breadth.md`: Ephemeral SPL payouts, Ephemeral Accounts, SOAR, Magic Router, a proof sheet).
It owns `backend/programs/crasho/src/{lib,state,ownership}.rs` except the constants below, `backend/server/src/`
except `bots.ts`, `backend/sdk/**`, `game/src/online/{proof,attest,rescue,network,sponsor}.ts`, `game/src/replay/*`.
You own `game/src/{game,ui,render,market}/*`, `game/src/main.ts`, `game/src/online/{ui,match,home,arena,index,rules}.ts`,
`backend/server/src/bots.ts`, and in the program `economy.rs`, `logic.rs`, `game.rs` and the `BOT_LIMIT` constant in
`ownership.rs` (change only that line there). If you need anything else, make the smallest call-site edit and list it
in your report. If a check fails in the other session's files, say so instead of fixing it.

Rules: keep fonts, logo, Mertpooh, title, buttons, modals, lobby and art — polish within them, no restyle. Account
layouts stay readable (offset tests if you touch state). Real data only. Never deploy, never commit, never open
`backend/.keys`, never use the host key. All checks pass (`cargo test`, backend `npm test` + `npx tsc --noEmit -p .`,
game `npx tsc --noEmit`, `npm test`, `npm run build`). Prove each fix with a test and screenshots from a production
build in a headless browser (`qa/round25/`, under 8 MB); `qa/round25/REPORT.md`: fix → change → evidence, plus what
Claude must deploy. Stop every process you start and kill only those (other sessions run headless Chrome here).
