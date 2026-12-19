# Round 16 judging brief (three independent judges)

CRASHO is a 3D brainrot heist game on Solana devnet with MagicBlock, entered in MagicBlock Solana Blitz v11
"Play the Market" (Entertainment Finance). The judges' rubric is creativity, technical depth, and how compellingly it
shows what's possible on Solana. The owner's bar: a game that beats Steal a Brainrot on fun, with hit-mobile-game
(Supercell/Roblox) polish, and the deepest honest MagicBlock use in the event.

- Live game: https://crasho.vercel.app (Practice = local, "Solo vs 7 bots" and PvP = online rooms on devnet).
- Server: https://crasho.201-18-198-162.sslip.io/health
- Code: this worktree (`game/`, `backend/programs/crasho`, `backend/server`, `backend/sdk`), branch `backend-v2`, HEAD `47cc4cb`.
- Round 13 judged the same game 5 / 7.5 / 6.5 (gameplay / chain / UI): `qa/round13/judge-*.md`. Since then:
  round 14 (`ca2f7b2`, guide + scripted first Crash, camera boom, paced bots, shared HUD, podium, moments), round 15
  (`47cc4cb`, price ticker/pill, rank and Airdrop chips, shortcuts back), plus the chain-safety round
  (`logs/23-chain-safety.out.md`) and a bell-crank fix (`82f560e`).

## Rules for every judge

- Judge fresh: play/read first, then read the round-13 report for your area only to say what is fixed and what is not.
- Headless browser: `import { launch } from './game/tests/browser.mjs'` (Playwright + SwiftShader; ignore fps).
  Scripts go in the session scratchpad, never the repo. Close every browser and stop every process you start.
- At most **two online rooms** per judge (the shared server has a small queue). Wait for `"live":0` in /health before
  starting a room if another judge may be using it; never start two at once.
- Read-only on code. No commits, no deploys, no devnet transactions beyond what the game itself sends in a guest room.
  Never open or print anything under `backend/.keys` or any key file.
- Write ONE report: `qa/round16/judge-<n>-<area>.md` and screenshots under `qa/round16/judge<n>/` (keep them under
  ~6 MB total, JPEG at 1440 width or less). In the report: score /10 with one-line why; what's good (keep); a table of
  round-13 fixes → fixed / partly / not; then the **top 10 fixes ranked by impact**, each with evidence (screenshot or
  file:line), the exact change, and effort S/M/L. Don't suggest fixes that fake or hard-code results.
- Be harsh and specific. Most games are 6–7; a 9 needs nothing a real player or MagicBlock judge would trip over.
