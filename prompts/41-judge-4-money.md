# Round 29 judging brief (four independent judges)

CRASHO is a 3D brainrot heist game on Solana devnet with MagicBlock, entered in MagicBlock Solana Blitz v11
"Play the Market" (Entertainment Finance). Judges' rubric: creativity, technical depth, how compellingly it shows
what's possible on Solana. Owner's bar: 9/10 in every area below, hit-mobile-game polish, the deepest honest
MagicBlock use in the event, and a believable way to make money.

- Live game: https://crasho.vercel.app (Practice = local; "Solo vs 7 bots" and PvP = online rooms on devnet).
- Server: https://crasho.201-18-198-162.sslip.io/health, /quota, /rooms, /week, /proof/<room>; replay page
  https://crasho.vercel.app/replay/<room> (rooms 91, 109, 110, 113 are settled rooms; 113 ran on the current build).
- Program CF654PLXwqzcDguVL7gyVe3DzZgssiseyNvqr6KURQeN (devnet, IDL on chain), TEE rollup devnet-tee.magicblock.app.
- Code: this worktree, branch backend-v2, HEAD 79909cb = the hosted build (program, server and game all deployed from it).
- History: qa/round20..28 (REPORT.md and judge-*.md). Round 27 = the last judging (UI 6.8, on-chain 7.8, MagicBlock 8.1, money 4.0); round 28a/28b fixed their top-10 lists (read qa/round28a/REPORT.md and qa/round28b/REPORT.md) and added program-owned reward entitlements, a SOAR reward policy PDA, versioned replays, indexed proofs, bot pre-checks and "Host a heist" devnet bookings (BUSINESS.md). For each round-27 finding in your area say fixed / partly / not fixed. Round 26 rebuilt the HUD Free Fire-style, put every modal on a
  word budget and spaced the street into rarity sections. Round 24 added Ephemeral SPL WEN prizes, Ephemeral
  Accounts, SOAR and Magic Router.

## Rules for every judge
- Judge fresh: play/read first, then read earlier reports for your area to say what is fixed and what is not.
- Headless browser: `import { launch } from './game/tests/browser.mjs'` (Playwright + SwiftShader; ignore fps).
  Scripts go in /private/tmp/claude-501/s/066228458919/scratchpad/judge29, never the repo. Close every browser and
  stop every process you start.
- At most two online rooms per judge. Before starting a room wait for "live":0 in /health; never start two at once.
- Read-only on code. No commits, no deploys, no devnet transactions beyond what the game itself sends in a guest
  room. Never open or print anything under backend/.keys or any key file.
- Write ONE report qa/round29/judge-<n>-<area>.md, screenshots under qa/round29/judge<n>/ (under ~4 MB, JPEG ≤1440
  wide). In it: score /10 with a one-line why; what's good (keep); then the **top 10 fixes to reach 9/10, ranked by
  impact**, each with evidence (screenshot, tx/explorer link, or file:line), the exact change, effort S/M/L. Don't
  suggest fixes that fake or hard-code results. Be harsh: most entries are 6–7; a 9 needs nothing a real player,
  investor or MagicBlock engineer would trip over.

## You are judge 4: money
Making money: the business. Read README, docs, code and the game. Is there a believable revenue model (who pays, for what, how much, why they come back), unit economics against devnet costs measured in the repo (rent, fees, sponsorship), a path from devnet to mainnet, anti-abuse that protects revenue, and in-product hooks that exist today (not just slides). Propose the model that fits a brainrot heist game best and the smallest real implementation that proves it on devnet without real money.
You may request a booking quote from the server (no payment). The owner is running a separate real devnet booking (0.01 devnet SOL) and a devnet Core claim; judge what exists, and say exactly what proof would lift the score.
Report file: qa/round29/judge-4-money.md
