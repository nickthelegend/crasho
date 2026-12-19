# Round 21: the heist loop a judge actually feels

Read `qa/round20/judge-1-gameplay.md` (gameplay judge, 6.5/10) and its screenshots in `qa/round20/judge1/`. Fix its
top 10 in the order below. Goal: 8.5+ from the same judge. Practice is the judges' first stop; online Solo rooms must
get the same fixes wherever the rule lives in the program or server (bots.ts, logic.rs/game.rs/economy.rs).

1. **Online availability (judge fix 1).** Claude already raised the sponsorship caps (0.25 SOL per IP, 1 SOL per day,
   `backend/server/src/index.ts`). Add: `GET /quota` (or fields on `/health`) with the caller's remaining IP budget,
   the server's remaining day budget and seconds to reset; the title greys "Play online" and "Solo vs 7 bots" with
   "Devnet rooms rest until 00:00 UTC (in 4 h 40 m) · Practice is open" **before** queueing when either is too low
   for one room; the queue error becomes that same plain sentence, never "base-profiles failed on attempt 1".
2. **The Practice raid must arrive (fix 2).** At `defenceAt` pick the nearest bot regardless of `d`/bag, outside a
   Crash window, route it to your lowest pad, keep `s.defence` until it resolves (tagged, stolen or locked — no
   20 s expiry), and give a 5 s lead-in ("Short Sally is coming for pad 2!") with an arrow. Check the online Solo
   raid path in `bots.ts` has the same guarantees (it fired in room 87; keep it).
3. **Contested Airdrop (fix 3).** The Airdrop falls on the street with a 10 s countdown and a beam; everyone, bots
   included, races to grab it and carry it home, where it can be yoinked. Its tier stays capped by Cycle
   (no Legendary before Cycle 2). Do it in Practice and in the program (online), keeping every account layout
   readable by today's SDK (add fields only in spare/reserved bytes, prove offsets unchanged with a test, as round 19
   did for Home).
4. **Points match the heist (fix 4).** +25 per banked steal and a Crash-time income award (e.g. +1 per 100 Wen/s at
   each Crash, capped) in Practice and the program; toast every point source as it happens ("+35 · rode the Crash",
   "+80 · tag", "+25 · steal banked"); one line under the trophy explaining what scores.
5. **Pick a raid target (fix 5).** When pads aren't full or a stealable copy beats your weakest pad, the goal is
   "Raid <owner> · +X Wen/s · 18 m" for the best open base within ~40 m, with ETA home; tapping a Standings row sets
   the arrow; the richest-base crown target sits near the middle of the street.
6. **The first lesson steal banks (fix 6).** For `s.lesson` raids the defender starts pursuit only after the thief is
   6 m from the pad (or starts away from home). Later raids stay hard.
7. **The Crash is a choice (fix 7).** At T−10 s: "Ride the Crash · +35 pts · candle 9 m"; while it's live, point at
   the emptiest bot base as the steal window ("Sid's base unguarded · 12 m").
8. **Camera (fix 8).** Spring-arm collision: shorten the boom and fade occluders (walls, posts, scaffold beams);
   lift the camera by the carried stack's height. Check at Sid's, Larry's and Andy's lots and at home.
9. **Pause and Collect (fix 9).** Practice pauses (or runs at 0.25×) while a panel/card is open; auto-bank Collect
   when you stand on your own stripe, plus a one-time "Collect" lesson.
10. **Market stalls and Moonswap (fix 10).** Tolerate quote gaps up to ~10 s (or poll in a Worker) so "Warming"
    doesn't reappear mid-session and Send It doesn't vanish; Moonswap gets a fly-in, tier spin and slam reveal.

Rules: keep fonts, logo, Mertpooh, title, buttons, modals, lobby and art (owner likes them — no restyles). Real data
only. You never deploy, never send devnet transactions with the host key, never open `backend/.keys`, and don't
commit. Claude reviews, commits and deploys. All checks must pass: `cargo test` (backend/programs/crasho),
backend `npm test` + `npx tsc --noEmit -p .`, game `npx tsc --noEmit`, `npm test`, `npm run build`. Prove each fix
with a test and with screenshots from a production build played in a headless browser (`qa/round21/`, keep under
10 MB), then write `qa/round21/REPORT.md`: fix → what changed → evidence, plus exactly what Claude must deploy
(program? server? game?) and verify live. Stop every process you start.
