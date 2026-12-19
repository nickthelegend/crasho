# Round 22: UI to a 9

Read `qa/round20/judge-3-ui.md` (UI judge, 7.5/10) and its screenshots in `qa/round20/judge3/`. Round 21
(`prompts/32-heist-loop-2.md`, already committed) handled the sponsorship-quota title state and the camera boom/
occluders — check them against UI fixes 1 and 2 and finish whatever is still missing there (typed `SponsorLimit`
error that isn't auto-retried, Practice as the lime primary on that card, internals only under "Details", different
copy for per-IP vs day caps; the guide's "Stuck? Tap to walk me there" after 12 s without 1 m of progress, and after
30 s on "Hold to steal").

Then do fixes 3–10 exactly as the table says: the Settings-sheet focus trap (re-query the dialog on every Tab, give
`.sheet.narrow` `role=dialog`, a 30-Tab test); a lively market strip (skip closed markets unless on a pad, one
Warming badge, no per-coin "Warming Ns", phone pill prefers SOL or your top coin); delete the meta/dev copy
("Owned = practice. Real ownership comes later." — ownership is real now via the Core claim; the Practice banner
only in Practice); jargon and number consistency (Cycle 1 not R0, one number format, the jump-button copy matches
Help); readable floor/spot picker (lock glyph, ≥4.5:1, anchored above the hand button under 700 px tall); world
labels fade under toasts/alerts and clickable labels reach 44 px; reduced-motion defaults for shake and flash; the
phone HUD (Airdrop chip says "Drop 4:54", the candle chart capped at 45 px / 60 % on phones above the alarm pill,
0 % tiers collapsed). Also the four "Other notes": loader progress text, grab hysteresis 0.3 m, the desktop goal card
switches to the escape line during a live Crash, keep the comedy toasts.

Then play ONE online "Solo vs 7 bots" room end to end from a production build against the hosted server
(`VITE_CRASHO_SERVER=https://crasho.201-18-198-162.sslip.io`) at 390×844 with touch, and check what the judge could
not: Collection, Your base, Live market, the Crash alarm, toasts, results podium. Fix what's off. If the room can't
open (quota), say so in the report and don't fake it.

**Another build session runs in this worktree at the same time** (round 23, chain, `prompts/34-chain-to-9.md`): it
owns `backend/**` and, in `game/`, `src/replay/*`, `src/online/{attest,rescue,network,history}.ts` and `src/online/proof.ts`.
Don't edit those; if a check fails in them, say so instead of fixing it. The online room test needs the hosted server
as deployed now (HEAD), not your local backend.

Rules: keep fonts, logo, Mertpooh, title, buttons, modals, lobby and art — polish within them, no restyle. Real data
only. Never deploy, never commit, never open `backend/.keys`, never use the host key. All checks pass (game
`npx tsc --noEmit`, `npm test`, `npm run build`; backend `npm test` + `npx tsc --noEmit -p .` if you touch it).
Evidence in `qa/round22/` (under 10 MB, prefixes d-/p-/s-) with overflow, tap-target and HUD-height measurements;
`qa/round22/REPORT.md` maps each fix to its change and screenshot and lists what Claude must deploy. Stop every
process you start; only kill processes you started (other sessions run headless Chrome on this machine).
