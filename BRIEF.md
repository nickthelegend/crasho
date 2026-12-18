# SCAPPA! (Italian: "run away!"). Brief

A 3D browser game in the "collect creatures, escape the wave, earn while idle, rebirth" genre (the genre of Roblox's
escape-the-tsunami brainrot games and Free Fire's Lava For Brainrot), made ORIGINAL: our own name, our own map, our
own hazard and our own cast of Italian crypto-degen brainrot characters. Do not copy any existing game's name, map,
UI, characters or art. Do not use existing Italian-brainrot meme characters (Tralalero Tralala, Tung Tung Tung Sahur,
Bombardiro Crocodilo, Brr Brr Patapim, Lirili Larila, Cappuccino Assassino, Ballerina Cappuccina, Chimpanzini
Bananini, etc.), real people, real logos or Pepe the Frog.

## The pitch in one breath
Eight degens, eight bases, one market. Sprint down the Corso (a long Italian street of market stalls) to grab
crypto-brainrot creatures. The deeper you go, the rarer they get. But Nonna Margin screams "LIQUIDAZIONE!" and a
red-hot wave of molten candlesticks floods the street: climb to high ground or lose what you are carrying. Bring
creatures home, place them on your pads, and they print money every second, more when their real coin is pumping.
Upgrade, rebirth for a multiplier, collect them all, top the leaderboard.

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
- A placed creature earns `base_rate x rarity x rebirth_multiplier x mood` per second.
- Mood comes from its coin's real move over the last 60 s: pumping (> +0.2%) = x1.5 and the creature dances with
  green sparkles; flat = x1; dumping (< -0.2%) = x0.7 and it sulks under a tiny rain cloud. Clamp mood to 0.5-2.0.
- The Liquidazione wave is bigger and faster when the real market is volatile: wave height = base x (1 + realised
  1-minute volatility of SOL, normalised), so a real crash on the chart becomes a real flood on the street.
- If the oracle is unreachable: show "Mercato chiuso: live prices unavailable, retrying" and freeze moods at x1.
  Never invent prices. Everything in this build is play money: label "Practice mode: no real money".
- A small "Mercato" ticker on screen shows each coin's live price and 60 s change, with the creature's face.

## The core loop (what the player does every minute)
1. Spawn at your base (one of 8 along a piazza; the other 7 belong to named bot degens who also run, grab and score).
2. Run down the Corso. Zones by depth, each with its own floor colour, sign and creature pool:
   Zona Verde (Comune) -> Zona Gialla (Raro) -> Zona Arancione (Epico) -> Zona Rossa (Leggendario) -> Il Caveau
   (Mitico: a locked vault room at the very end with a pressure-plate door that only opens for a few seconds).
3. Creatures stand on glowing pads and re-roll when the "Nuovo Mercato" timer hits zero (every 60 s).
4. Grab one (carry capacity 1, upgradable to 3); it rides on your head, wobbling and shouting its catchphrase.
5. Nonna Margin appears on a balcony shouting "LIQUIDAZIONE!" with a 5-second warning siren; a wave of molten red
   candlesticks rolls up the street. Stand on high ground (balconies, fountains, market-stall roofs, the bell tower
   stairs) or get swept back to base and drop what you carry.
6. Back at base, drop the creature on an empty pad: it starts earning; coins pop off it.
7. Spend: Speed, Carry, Base pads (more slots), and REBIRTH (needs money plus specific creatures listed on a rebirth
   card; resets money and pads, keeps your collection book, gives x1.5 money multiplier per rebirth).
8. Il Banco (exchange stall at the piazza): sell a creature for cash, or trade 3 of one rarity for 1 random of the
   next rarity (with a slot-machine reveal).
9. Gift: one free creature on first join, then a "Regalo di Nonna" every 5 minutes (random rarity, weighted).
10. Score from every action; leaderboards: in-match (8 players) and all-time local top 50.
11. Base skins (marble, terracotta, neon pizzeria, gold vault) unlock with score.
12. The Collezione: a collection book of every creature, silhouettes until found, with rarity, coin and catchphrase.

## Why it is addictive
Numbers that always go up, a risk choice every run (how deep before the wave?), rare-drop dopamine, free gifts every 5
minutes, rebirth multipliers, a collection book to complete, live bots to beat, and creatures that react to the real
market so checking your base feels like checking your portfolio.

## Modes in this build
- Solo with 7 bot degens (default, starts in one click). Bots have names and personalities: "Zio Leverage" (always
  goes deepest, often gets liquidated), "Signora Stablecoin" (stays in Zona Verde, never dies), "Il Bagholder"
  (refuses to sell), "Cugino Copytrader" (follows whoever is ahead) and three more.
- Autopilot toggle: your degen runs a sensible route until you touch the controls.
- Later (not in this build): real 8-player rooms and on-chain ownership on MagicBlock (Ephemeral Rollups for the
  live room, VRF for spawns and gifts, Private ER for the Caveau, session keys, cranks for waves and income, Magic
  Actions for rebirth settlement). Structure the code so a networking/ownership layer can be added cleanly: keep all
  game rules in a pure, deterministic `game/` module (state + actions + tick), separate from rendering.
