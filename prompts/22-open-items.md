ROUND 12: CLOSE THE OPEN ITEMS (autonomous). You are Astra 6.3 in projects/scappa-v2 (branch backend-v2). You MAY edit
game/ and backend/server/ and backend/sdk/ for these items. Do NOT edit backend/programs/, never deploy, never commit,
never read/print/copy anything in .keys/ (pass only CRASHO_HOST_KEY="/Volumes/Extreme SSD/Projects/grokbot/projects/scappa/backend/.keys/devnet-host.json").
Never download or install browser extensions or other software. No mocks of external services, no fake success:
every claim backed by a real devnet signature, a real log line or a real measurement. Stop every process you start.
Read qa/round11/REPORT.md and qa/OVERNIGHT-2026-12-19.md first. Evidence goes in qa/round12/, report in qa/round12/REPORT.md.

1. BOT RUNAWAY CATCH, LIVE. Round 11 fixed the route maths but no bot ever caught a runaway on devnet. Make it happen
   and prove it: run solo/bot rooms (and help it along legitimately, e.g. a human Send It at high leverage on a volatile
   coin so a liquidation creates a runaway) until a bot's GrabRunaway succeeds. Record the signature, slot, bot seat,
   runaway id and the predicted vs program position. If after a fair number of runaways bots still never catch one,
   find out why from real rejections (TooFar, timing, street flag, hands full, competition) and fix bots.ts; repeat.
2. RETRY EXHAUSTION AND ESCALATION, LIVE. Prove the terminal path of server/src/reliability.ts + host recovery: a room
   whose opening fails past all retries must abort, release both Homes, show `escalated`/`recovering` correctly in
   GET /rooms, and let both players queue again. Cause a REAL failure (e.g. run the server's rollup traffic through a
   small local TCP/HTTP proxy you write that you cut during the start phase, or point one phase at a dead port), not a
   code path that pretends. Keep any test-only switch env-gated, off by default and documented. Show the full timeline.
3. WALLET CONNECT. Find how the game connects a real wallet (wallet-standard / adapter). Without installing any
   extension, drive the real connect -> session-key -> PvP match flow in Playwright with a wallet-standard wallet you
   register in the page that signs with a freshly generated devnet keypair (fund it only from the host via the server's
   normal sponsor path; never airdrop). Label it plainly as a wallet-standard test wallet, not Phantom. Fix any bugs
   found in the connect/disconnect/reconnect/wrong-network/rejected-signature UI states (screenshots of each, 1440 and
   390 px). List what still needs a real Phantom/Solflare click-through by Nick.
4. REAL-GPU FPS. Headless software rendering said ~35 fps desktop. Measure on this Mac's real GPU: Playwright with
   channel 'chrome' and GPU enabled (e.g. headed, or --use-angle=metal; confirm WebGL renderer string is the Apple GPU,
   not SwiftShader) at 1440x900 and 390x844, title + 60 s of solo play. Report median/p5 fps and frame-time spikes.
   If below 60 on the real GPU, profile and fix the biggest costs in game/src/render (keep the look; no visual
   downgrades Nick didn't ask for), then re-measure.
Checks: `cd backend && npx tsc --noEmit -p . && npm test`; `cd game && npx tsc --noEmit -p . && npm run build && npm test`.
Final answer: per item, result, files changed, evidence links, honest gaps.
