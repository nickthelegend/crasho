# CANDLE CRASH DASH. Brief (v2, Dec 18)

(Project folder is still called `scappa`; the game is now CANDLE CRASH DASH. All names come from CHARACTERS.md.)

A 3D browser game in the "collect creatures, escape the wave, earn while idle, steal, rebirth" genre (the genre of
Roblox's steal-a-brainrot / escape-the-tsunami games and Free Fire's Lava For Brainrot), made ORIGINAL: our own name,
map, hazard and cast of crypto-degen brainrot characters with funny chant names (not Italian). Do not copy any
existing game's name, map, UI, characters or art. No existing brainrot meme characters, real people, real logos,
Pepe the Frog or Pudgy Penguins likeness.

## The pitch in one breath
Eight degens, eight bases, one market. Sprint down Degen Street to grab crypto-brainrot creatures; the deeper you
go, the rarer they get. Crash Nana screams "CANDLE CRASH!" and a red-hot wave of molten candlesticks floods the
street: climb to high ground or lose what you carry. Bring creatures home, they print Yap Bucks every second (more
when their real coin pumps). Yoink creatures from other bases, Locky Lock your own, sell at the Dump Shack, Swap Swap
three into a better one, Reboom for a multiplier, fill the Collection, top the leaderboard.

## Setting
Degen Street: a sunny, saturated cartoon city street lined with market stalls, food trucks, giant candlestick-chart
billboards that show the real coin moves, rooftops, scaffolding, a fountain, a clock tower and a bridge. Eight
colourful bases face a plaza at the start of the street; the street runs away from the plaza through five zones to
the Rug Vault at the far end.

## The live market (real, never simulated)
Every creature belongs to a real coin. Prices come live from MagicBlock's on-chain Pyth Lazer oracle accounts on
Solana, read straight from the browser (CORS open, verified 18 Dec 2026, prices under 1 s old):
- POST https://devnet-tee.magicblock.app (fallback https://mainnet-tee.magicblock.app), JSON-RPC
  `getMultipleAccounts` with all account addresses below, `{"encoding":"base64"}`, once per second.
- Each account is a 144-byte PriceUpdateV2: 8-byte discriminator | 32-byte write authority | verification enum (1 byte
  tag; tag 0 = Partial is followed by 1 more byte, tag 1 = Full has none) | 32-byte feed id | price i64 LE | conf u64
  LE | exponent i32 LE | publish_time i64 LE. The stored exponent is POSITIVE and means 10^-exponent:
  SOL raw 5534500112 with exponent 8 = $55.345; BONK raw 19054 with exponent 10 = $0.0000019054.

| Coin | Oracle account |
|---|---|
| SOL | ENYwebBThHzmzwPLAQvCucUTsjyfBSZdD9ViXksS4jPu |
| BTC | 71wtTRDY8Gxgw56bXFt2oc6qeAbTxzStdNiC425Z51sr |
| ETH | 5vaYr1hpv8yrSpu8w3K95x22byYxUJCCNCSYJtqVWPvG |
| BONK | 4WWpu2fva3uZjmZS95fezYFfoydmYi3PU7ApnqG9cYss |
| WIF | Cy6KSY9DCcJ5HiKL3H4ir6XiSC1PczCCJj7LEe9Y8A7x |
| PENGU | 4guYu7di8tSfFgt7hWntxr2v4ZJLf6yp4X8Dq7ECEbqW |
| JUP | G2kZYbT2e2qig54RH8FY6G5ihq1QsxTZsNVuAZMV7AW2 |
| DOGE | Gi5NTTpv9bzBQTgjKyqczJPtSbH1ojebLFgRrP3JKZYZ |
| PEPE | 4vNPKfsD743Qixa993s4woso36m69H3uuqcnj6GMdH7x |
| HYPE | CxEkVoCUwSAprvAhdWRPH63JeioQVNDtyZYEMRXuLu6x |
| FARTCOIN | CVFcoSKcJZGMDv9xJWNERXxHjs7KcT3RYBPLCHdG2Jok |
| USELESS | Cwq6yGa9oYjp154NGQRrJWqjA2MceS39LKkyXqHaFuAk |

How the market drives the game (and stays fair):
- A placed creature earns `base $/s x mood x reboom_multiplier` (base $/s per creature is in CHARACTERS.md).
- Mood = its coin's real move over the last 60 s: pumping (> +0.2%) = x1.5, dances with green sparkles; flat = x1;
  dumping (< -0.2%) = x0.7, sulks under a tiny rain cloud. Clamp 0.5-2.0.
- The Candle Crash is bigger and faster when the real market is volatile: wave height = base x (1 + realised 1-minute
  volatility of SOL, normalised), so a real dump on the chart becomes a real flood on the street.
- Street billboards show each coin's live price and 60 s change next to its creature's face.
- If the oracle is unreachable: show "Market closed: live prices unavailable, retrying" and freeze moods at x1. Never
  invent prices. Everything in this build is play money: label "Practice mode: no real money".

## The economy: every creature is an asset (this is the heart of the game)
- **Income:** each creature on a base pad shows "$X/s" floating above it; coins pop off it into the base's cash
  pile. Walk over your cash pile (or tap Collect) to bank it.
- **Sell:** the Dump Shack buys any creature for 40 x its base $/s (shown as its price tag everywhere).
- **Swap Swap (trade-up):** give 3 creatures of one rarity, get 1 random creature of the next rarity, with a
  slot-machine reveal. The Rug Vault mythics cannot be swapped into; you must run for them.
- **Yoink (steal):** walk into a rival's base, hold E / the Yoink button for 1.5 s next to a pad to lift its creature,
  and carry it home (you run 25% slower while carrying a yoinked creature, and it glows so everyone sees it). If the
  owner (or their bot) tags you before you reach your base, you drop it and it flies back home. Reach your base and it
  is yours. The victim gets a big "YOINKED!" alert with who took what, and Crash Nana yells it. Getting caught in a
  Candle Crash also drops it (it returns to its owner).
- **Locky Lock (base lock):** press L / the lock button to raise a laser gate over your base for 60 s; nobody can enter;
  then a 120 s cooldown. Upgrades extend it. A countdown shows above every locked base, so thieves time their raid for
  the moment it drops. Bots use it too (Diamond Dan locks constantly; Short Sally raids during waves).
- **Upgrades** (Yap Bucks): run Speed, Carry (1 -> 3 creatures, yoinked ones always count as 1 each), Base pads
  (4 -> 12 slots), Lock time, Magnet (auto-collect radius).
- **Reboom (rebirth):** needs Yap Bucks plus specific creatures on a Reboom card (e.g. "1 Cheesepup + 1 Noodle Noodle
  Gas"); resets Yap Bucks, upgrades and pads; keeps the Collection; x1.5 income per Reboom. Crash Nana yells "REBOOM!".
- **5 Min Freebie:** one free creature on first join, then a random one every 5 minutes (weighted by rarity).
- **Score + leaderboards:** score from every action; in-match board (8 players) and an all-time local top 50.
- **Base skins** unlock with score (graffiti, gold, neon, candy, vault steel). **Collection** book of all 16, as
  silhouettes until owned, with coin, rarity, $/s, catchphrase and "times yoinked".

## The run (what the player does every minute)
1. Spawn at your base on the plaza; 7 bot rivals spawn at theirs.
2. Run down Degen Street: Green zone (Common) -> Yellow (Rare) -> Orange (Epic) -> Red (Legendary) -> Rug Vault
   (Mythic: a vault door at the far end that opens for 8 s when someone stands on its pressure plate).
3. Creatures stand on glowing street pads and re-roll every 60 s ("New listings in 0:42").
4. Grab one (it rides on your head, wobbling and chanting its catchphrase).
5. "CANDLE CRASH!": 5-second siren, then the molten candle wave rolls up the street; stand on high ground (stall
   roofs, scaffolding, the fountain top, the clock tower stairs, bridge arches) or get swept home and drop your load.
6. Place creatures on pads, bank cash, buy upgrades, yoink, lock, sell, swap, reboom. Repeat.

## Why it is addictive
Numbers always go up, a risk choice every run, rare-drop dopamine, rivals who rob you (and you rob back), lock
timers to play around, free gifts every 5 minutes, Reboom multipliers, a Collection to complete, and creatures that
react to the real market so checking your base feels like checking your bags.

## Modes in this build
- Solo with 7 bot rivals (default, one click). Bots run, grab, yoink, lock, sell, swap and get washed by waves
  according to their personalities (CHARACTERS.md).
- Autopilot toggle: your degen runs sensible routes until you touch the controls.
- Later (not in this build): real 8-player rooms and on-chain ownership on MagicBlock (Ephemeral Rollups for the
  live room, VRF for listings and freebies, Private ER for the Rug Vault, session keys, cranks for waves and income,
  Magic Actions for selling and Reboom settlement; a yoink becomes a real on-chain transfer). Structure the code so a
  networking/ownership layer can be added cleanly: keep all rules in a pure, deterministic `game/` module (state +
  actions + tick), separate from rendering.
