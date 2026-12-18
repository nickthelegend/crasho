ROUND 8 (game, overnight; Nick is asleep, work autonomously). You are Astra 6.3 in the worktree projects/scappa-v2
(branch backend-v2). Work ONLY here. Read game/README.md, qa/REPORT.md, FEATURES-GAP.md (old audit; v2 fixed much of
it) and backend/README.md first. Another Astra session is generating logo art in art/logo-final/ at the same time:
do NOT touch art/, game/public/brand* or the title/opening screen files; the new logo gets wired in by a later round.

Rules: do NOT edit backend/programs/ or backend/server/; never deploy; never read, print or copy anything in any
.keys/ folder (only pass the path: CRASHO_HOST_KEY="/Volumes/Extreme SSD/Projects/grokbot/projects/scappa/backend/.keys/devnet-host.json").
No mocks of the chain or oracles, no fake success, fail loudly with readable errors. Do not commit (Claude commits).
Stop every server/process you start. Keep RAM low (one dev server, one browser at a time).

## Part A. 3D QA of all 64 brainrots (do this first)
Start the game dev server yourself (`cd game && npm run dev -- --port 4185 --strictPort`), run
`GAME_URL=http://127.0.0.1:4185/ node tests/roster.mjs` (read it first), and produce judge/turntables/NN.png for all
64 plus a new contact sheet judge/r8-3d-sheet-1..4.jpg pairing each portrait (game/public/art/*.webp, from cast.ts)
with its 3D turntable. Look at every pair. Four were rebuilt by hand tonight and nobody has seen them rendered:
#15 Mertpooh (bald bearded deadpan head on a yellow honey-bear body, red crop tee, phone paw, SOL honey pot), #42 Toly
Bot (bald, grey beard, tired lids, tin robot body, red antenna bulb, gold wind-up key, coffee claw, chest screen),
#57 MagicBlock Poof Cube (white block, wide-brim white wizard hat, black band, pill eyes, ghost copies) and #64 The
Tolyscar (faceted gold Toly statuette on a navy three-bar Solana plinth, wings, hovering winged crown, waving hand).
Fix anything broken or ugly in game/src/render/toys.ts (proportions, parts floating or clipping, badge hidden, faces
unreadable), keeping each toy an affectionate stylised caricature that matches its portrait; keep the same idea and
the LOD/triangle budget. Re-render the changed ones. Write judge/round8-3d.md: per changed id, what you fixed + links.

## Part B. Online robustness
1. Room opening / matchmaking retries: when opening or joining a room fails (RPC/ER timeouts, blockhash expiry,
   delegation not ready, websocket drop), retry with backoff (bounded), show a clear step + attempt counter in the
   matchmaking UI, and a readable final error with a Retry button. Never fake progress.
2. Mid-match reconnect: on websocket/ER drop, resubscribe and resync from chain state without losing the seat.
3. Prove it live on devnet: run the server as in round 5, play one solo-vs-bots room to settle through the browser,
   and one run where you kill the network for ~5 s mid-match (e.g. Playwright offline) and it recovers. Save
   screenshots + a short log under qa/round8/.

## Part C. Desktop performance
Desktop 1440x900 Auto quality was 17.9 fps in software rendering (qa/REPORT.md). Profile and cut CPU/GPU cost
(instancing for repeated street props, merge static geometry, cheaper shadows, fewer per-frame allocations, throttle
HUD DOM updates). Measure before/after with the same method as qa/REPORT.md and record it in qa/round8/perf.md.
No visual regressions on phone 390x844.

Finish: `cd game && npm run build && npm test`; `cd backend && npx tsc --noEmit -p . && npm test`. Write qa/round8/REPORT.md
(what changed, evidence links, honest gaps). Final answer: summary split into Part A / B / C with the files changed
for each part (Claude commits each part separately), plus honest gaps.
