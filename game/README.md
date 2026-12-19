# CRASHO

Outrun the Crash, bring a ridiculous toy home and keep Short Sally out of your home. Play a Solana devnet match against people and server bots, or keep a separate local Practice save.

**Practice mode: no real money**  
Practice needs no wallet or game server. Online uses a sponsored devnet session. Wen and brainrots have no cash value. Never fund a guest address.

## Run locally

Use Node.js 24 or newer, npm and a browser with WebGL 2. From the repository root run

```sh
cd game
npm install
npm run dev
```

Open the URL printed by Vite. Choose **Practice** for the local game. The title shows a dusk view of the town. Mertpooh peeks over the wordmark as the street comes to life. A wave rolls in every twelve seconds. Reduced motion keeps this view still.

For a production build, run the following from this directory.

```sh
npm run build
npm run preview
```

Serve the **contents of `dist/`** over HTTP or HTTPS. Serve from the origin root. Rewrite `/replay/:room` to `/index.html` as in `vercel.json`. Keep the room number in the browser URL. The build bundles the fonts, art and audio synthesis. A restrictive content security policy must allow the game server, the MagicBlock RPCs and `https://pccs.phala.network` for quote collateral. HTTPS or localhost enables clipboard and native share support where available. The cards can also be saved as PNGs.

## Play online

Keep the sibling [backend](../backend/README.md) checkout in place. The game imports its TypeScript SDK using a Vite alias. Install the backend dependencies as well as the game dependencies before building. To host locally, start this in a separate terminal from the repository root with an already configured devnet host.

```sh
cd backend
npm install
CRASHO_HOST_KEY=.keys/devnet-host.json PORT=8787 npm run server
```

The default matchmaker is `http://localhost:8787`. Set `VITE_CRASHO_SERVER` to the public HTTP(S) origin before starting Vite or building to change it. Use a reachable host when testing from a phone. Production HTTPS deployments need HTTPS and WSS for the matchmaker and access to the Solana RPC and MagicBlock rollup endpoints returned by its health check. Never put host signing material in the client or a Vite variable.

- **Play online (PvP)** queues with other people. The server fills remaining seats with bots. **Solo vs 7 bots** requests a separate room with seven bot seats. Both require the matchmaker and devnet.
- **Play as guest** makes a disposable devnet keypair in localStorage. **Connect wallet** looks for Phantom or Solflare via Wallet Standard. The server pays for one session transaction. Later actions use a short-lived session signing key cached in sessionStorage in that tab. Closing the tab clears that cache. The sponsor rate-limits new sessions to one per wallet per ten minutes.
- Run with WASD, arrows or the joystick. Drag to look and press Q to face downhill. E grabs, places or tags. Space jumps visually. Walk onto a green candle to change to level 4. The five-second warning names the wave. Slow, Medium and Fast travel at 9.1, 14 and 21 design metres per second. Lava stays at each street point for 2.5 seconds.
- Walk into a Home and take the right stairs to floor 2 or left stairs to floor 3. Place on the current floor by tapping a free spot. Hold E on a rival floor for 1.5, 2.25 or 3 seconds. Stolen loot cuts speed by 25%. L spends 500 banked Wen on a 60-second Diamond Lock. Each extra floor adds 30 seconds and each Lock rank adds 15. Cooldown lasts 120 seconds after the lock ends.
- F collects the pile. **Base & shop** (U) manages upgrades, insurance, storage, Airdrops and Next Cycle. Four pads are free. Extra floors cost 46,280 and 303,301 Wen. Sell or Moonswap three matching Common, Rare or Epic copies at the gold circle in the plaza. Send It requires a complete live minute for the coin. M opens quotes, Tab shows points, H previews your Home and Escape opens options.
- Between matches, **My Base** reads the selected wallet’s persistent Home. **Leaderboard** includes the season table and Coin Wars. The winner has the most points, with ties broken by deliveries then seat number. Proof lists the address links and recent MagicBlock rollup signatures. The settlement line follows the matchmaker receipt.
- Run `npm run preview -- --host 127.0.0.1 --port 4183` after building and start the matchmaker. With Playwright Chromium installed, `npm run qa:online -- bots` and `npm run qa:online -- pvp` use real sponsored sessions. `GAME_URL` overrides the preview URL. Set `QA_OUT` to a fresh directory ending in a slash to keep earlier captures. See the [online evidence](../qa/round5/REPORT.md).

## Online claims, rescue and proof

- One starting or live room per wallet and network address. Several people on the same network can share
  one PvP room. Other requests wait with a queue position. A wallet can bank three stolen bot copies per
  UTC day. Reversing a human theft within five minutes blocks insurance even in a later room.
- After release, open **My Base** with the owning wallet. **Claim in wallet** exchanges one settled Owned
  copy for a Metaplex Core asset on Solana devnet. It leaves the Home and stops earning Wen. The wallet
  signs separately and pays devnet fees and rent. The confirmation links to the asset. Reopen My Base for
  the updated count and up to 20 recent claim links. These are historical claims, so transferred assets
  still appear. Use a connected wallet for claims. Never fund a disposable guest.
- **Rescue my Home** checks the binding again before signing. It can release a delegated Home on the rollup
  or clear a stale binding directly on Solana, including a room already closed. The Solana transaction costs
  a network fee. Live and unopened rooms have a recovery timeout. Reopen My Base to refresh.
- **Proof** shows the browser's fresh `verifyTeeRpcIntegrity` result for `https://devnet-tee.magicblock.app`.
  The SDK checks an Intel TDX quote and the challenge. This does not pin a specific game build or verify
  the room's permission list. A timeout, unexpected endpoint or failed check leaves a visible warning.
- **Verify room** on the results screen opens `/replay/<number>`. After finalized closure the browser
  redraws listings, vaults and Insiders from the recorded VRF outputs and compares the final seed and
  draw counter. Green means the evidence matches. Red shows differences or a verification error.
  Older rooms such as `/replay/85` require archived rollup history and may take hundreds of reads.
  Unrevealed legacy outcomes without evidence are marked **Unrecorded**. No wallet or matchmaker is needed.

## Practice first run

1. Leave your blue garage and cross the checker stripe into Green. Get close to a toy, tap **E** and follow the blue marker home. Crossing your gate banks the delivery. **F** collects the income pile.
2. When the siren sounds, follow the arrows up the steps of a green candle. Stay there until the bear-candle lava drains. The plaza stays dry. The Crash washes away street cargo, leaving your placed toys and bank intact.
3. Buy Speed at home, then try Yellow, Orange and Red. Stand on the centre pressure plate for 0.6 seconds to open the Rug Vault for eight seconds. There is another plate on the inside. Listings refresh every minute.
4. Open **Next Cycle** to see the required copies and Wen. The first card needs 975,000 Wen, Waiting For A Tweet Cheese and Foundation Sold Noodles. At home, hold the confirmation for one second to trade the current base for a permanent income multiplier.

## Controls

| Desktop | Action |
| --- | --- |
| WASD or arrows | Move relative to the camera |
| Drag on the scene / Q | Look around / recenter |
| Space | Jump |
| E | Grab, place, inspect or use the nearby counter |
| Hold E for 1.5–3.0 seconds | Yoink an eligible rival pad |
| L / F | Diamond Lock / collect Wen |
| U / R / C | Home and upgrades / Next Cycle / Collection |
| Tab / M | Standings and coin wars / market |
| T | Toggle Auto. Manual movement takes control back |
| Esc | Close the current panel or open settings |

On a phone, drag the stick to run and swipe the open scene to turn. Use the chevrons to jump and the hand to interact. Keep the hand down through the hold ring to Yoink. Settings include mirrored controls, touch sizing, bindings, mix levels, mute, captions, reduced motion, contrast and quality. Narrow screens start on Low.

## The town economy

- **Build your base.** Each pad earns its displayed Wen/s. Upgrade Speed, Carry, Home floors, Diamond Lock and Magnet. Claim an Airdrop every five active minutes. Discover all 64 brainrots across eight tiers, unlock six base finishes including the starter and complete ten Next Cycles.
- **Raid and defend.** Carry a stolen toy through your gate to complete a raid. Run into a fleeing thief before they bank it to reclaim your toy. The first ten minutes are shielded. New placements get 30 seconds of protection. A completed theft locks the victim's gate for 20 seconds. A 90-second revenge window and a bounty on the richest base reward counter-raids. Net worth includes banked Wen, uncollected income and the sale value of the inventory. Banking a Yoink from the crowned base pays another 25% of the stolen copy’s sale price.
- **Protect the bags.** Diamond Lock costs 500 Wen for 60 seconds followed by a 120-second cooldown. Rug Insurance costs eight times base income for five minutes and pays the sell price on a completed theft. The Cold Wallet protects a toy at half production.
- **Cash out or combine.** Walk to the Pawn Shop in the plaza. Sell for 40 times base income or use Moonswap to combine three of one tier, Common through Mythic. The fee is ten times their average base rate. Each result from the next tier has equal odds. Three Mythics make a Whale.
- **Send It.** Select a pad at home. A 2×, 5× or 10× order boosts income for up to 120 eligible seconds. A fall from entry of 0.5%, 0.2% or 0.1% respectively liquidates the toy. It bolts down the street and anyone can recover it.
- **Events and receipts.** The weekly Dev hour starts Saturday at 18:00 UTC. Limited editions are scheduled on December 19 and 26, 2026, at quarter-hour intervals during that hour. Coin wars count this town's activity. Export a base-value card or a YOU GOT RUGGED! receipt with the thief, toy, coverage and loss. Sharing always starts with the player.
- **Persistence.** Returning to the title commits the run to a local top 50. The save and previous valid copy use `crasho.v1` and `crasho.prev` in localStorage. Saves are specific to a browser profile and origin, including the port. Keep one active tab. Clearing site data clears progress.

## Hold it to own it

**Practice Owned copies stay in this browser. Only online copies can be claimed on devnet.**

The timer on each copy runs during active play on a production pad. The bench, Cold Wallet, transit and closing the game pause it. A tag restores progress to the defender. A banked theft restarts the timer for the thief. The Owned badge blocks future Yoinks. Selling, combining, liquidation and Next Cycle can still remove the copy. Collection discoveries persist.

| Tier | Count | Base Wen/s | Hold | Find it |
| --- | ---: | ---: | ---: | --- |
| Common | 14 | 5–9 | 1 h | Green |
| Rare | 12 | 25–45 | 3 h | Yellow |
| Epic | 11 | 120–200 | 6 h | Orange |
| Legendary | 9 | 600–900 | 12 h | Red |
| Mythic | 7 | 3,000–4,500 | 24 h | Rug Vault |
| Whale | 5 | 15,000–20,000 | 24 h | Mega Crash vault or Moonswap |
| Insider | 4 | 60,000–80,000 | 24 h | Four side spots, visible within 5 m. Book silhouettes stay hidden until found |
| Genesis | 2 | 250,000–300,000 | 24 h | Dev hour or verified ±5% SOL day |

Each minute refreshes 40 listings. Rare event slots revert to Green when unavailable. The two ingredients for the first Cycle appear in their own zones at least every other refresh. Auto can improve pad assignments and run home with those copies. Confirm the reset yourself.

Open **Standings → Season** for the local 14-day race. A completed Yoink earns 100 points, a tag 60, a new Owned badge 250 and surviving a street Crash 25. The season uses UTC, anchored to December 14, 2026. Its points are separate from run scores and weekly production by coin. There are no payouts.

## Live oracle

The browser posts one base64 `getMultipleAccounts` request per second for the 33 accounts in [the feed manifest](../FEEDS.md). [The client](src/market/oracle.ts) reads PriceUpdateV2, including the extra signature byte for partial verification. A positive stored exponent divides the raw integer by that power of ten. The primary is [MagicBlock devnet](https://devnet-tee.magicblock.app). Failure switches the next poll to [MagicBlock mainnet](https://mainnet-tee.magicblock.app), with a primary retry after 30 seconds on fallback.

Invalid, stale or missing quotes break that feed's history. AAPL, NVDA, TSLA, XAG and XAU retain their last verified print when the source timestamp is over three seconds old. They display **market closed** and neutral mood. This uses publication age as a proxy for closure, so a delayed feed can also show that tag. **Market closed** signals an outage. Ordinary runs continue with baseline rules. No replacement prices are generated. Check connectivity and the device clock if the banner persists.

A full minute of consecutive observations unlocks moods and Send It. A move above +0.2% gives 1.5× income and below −0.2% gives 0.7×. One-minute SOL volatility scales wave height and speed. Five minutes of SOL history can trigger a double-height Mega Crash below −1% or 20 seconds of Green Candle Rain above +1%. The relevant market mechanics wait for fresh history after an interruption.

The Genesis daily gate compares a fresh SOL price with a verified print observed during the first minute of that UTC day. The reference persists across saves. If the game missed that minute the gate waits for the next verified open. Saturday Dev hour works independently.

## Verification

Run these commands in `game/`. The unit tests need no live service. The Playwright checks use Chromium and the local Vite processes.

```sh
npm test
npx playwright install chromium

# With npm run dev running, set this to its actual URL, including the trailing slash
export GAME_URL=http://127.0.0.1:5173/
npm run qa
npm run qa:phone
npm run qa:gallery
npm run qa:profile
npm run qa:features
npm run qa:curve
npm run qa:round2

# With npm run preview serving a fresh build on 127.0.0.1:4173
node tests/static.mjs
```

[The decoder fixture](tests/accounts.json) holds real SOL and BONK accounts from devnet slot 1081755042. The desktop check opens a live match, then uses a seeded development session, time controls and staged positions, inventory and balances for repeatable encounters. Liquidation uses a [recorded MagicBlock sequence](tests/quotes.json.gz) in which SOL fell from 55.63422402 to 55.56911524 USD. The recorder and replay controls are excluded from the static site. The production check deliberately returns an RPC error for the primary and requires live fallback prices, then checks Auto and local scoring.

The [33-account capture](tests/feed-snapshot.json) is from devnet slot 1082163986. The feature test ages those prints to exercise the closed tags and stages the final second of the ownership timer. The [round two report](../qa/REPORT.md) covers the full ten-minute deterministic runs, live frame samples and limits of testing with software WebGL. [Action screenshots](../qa/round2/actions/) cover the street, raids, Send It, Pawn Shop, cards and controls.

## Source and credits

- [Rules](src/game/) use a fixed 60 Hz step and seeded random streams. [Rendering](src/render/) builds solid Three.js toys and scenery. [UI](src/ui/) handles the HUD, panels and export cards. [Audio](src/audio.ts) synthesizes the music, effects and stylized vocal syllables. Captions carry the precise lines.
- [Roster](../ROSTER.md), [feed manifest](../FEEDS.md), [earning rules](../EARNING.md) and [portrait placements](../art/logo/README.md) extend the [design](../GAME_DESIGN.md). Run `npm run assets` from this directory to regenerate the cast, addresses, WebP portraits from [the composited originals](../art/logo-composited/), circle-cropped logos and Three.js decal atlas. The generated WebP files ship with the build. Run `node scripts/brand.mjs` to rebuild the opening and tab icons from the [approved Mertpooh artwork](../art/logo-final/).
- The [3D gallery](../qa/round2/toys-64.png) uses shared parts, species-specific proportions and props, and one mapped enamel material. The [portrait sheet](../qa/round2/portraits-64.png) shows the baked 2D versions.
- Vite, TypeScript, Three.js, meshoptimizer, Lucide, Lilita One and Nunito via Fontsource, and Playwright. Market data via MagicBlock and Pyth Lazer.

Built with GPT-6.3 Astra
