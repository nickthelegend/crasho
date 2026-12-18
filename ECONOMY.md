# Economy + business (v1, Dec 18)

Goal: numbers always go up, every minute has a risky choice, stealing feels spicy but never hopeless, and the real
market makes the game feel like checking your bags. Then: we make money without turning it into a casino.

## 1. Sources and sinks (play money: no real money in this build)
Sources: creature income ($/s on pads), the 5-minute freebie, events (Green Candle Rain), bounties, insurance payouts.
Sinks (every source needs one, or inflation kills the fun): upgrades, base lock, trade-up fee, rebirth, insurance
premiums, leverage liquidations, stealing (value moves between players, never created).

| Tier | Base $/s | Sell (40x) | Share of street spawns | Time to earn its own sell price |
|---|---|---|---|---|
| Common | 5-8 | 200-320 | 55% | 40 s |
| Rare | 25-40 | 1,000-1,600 | 28% | 40 s |
| Epic | 120-160 | 4,800-6,400 | 12% | 40 s |
| Legendary | 600-800 | 24k-32k | 4.5% | 40 s |
| Mythic (vault) | 3,000-3,500 | 120k-140k | 0.5% (vault only) | 40 s |

Each tier is about x5 the one below. Upgrade costs grow x1.6 per level. Tune so the first Rebirth lands at 8-12 min,
the second at ~25 min, and a full Collection takes several sessions.

## 2. Play the Market (the real price is a game mechanic, not decoration)
- **Mood:** coin up > +0.2% in 60 s = x1.5 and dancing; down < -0.2% = x0.7 and sulking.
- **Leverage button (on each pad):** pick 2x / 5x / 10x income for 2 minutes. If that creature's REAL coin moves
  against you by 0.5% / 0.2% / 0.1% during the window, it gets LIQUIDATED: it screams, jumps off your base and runs
  down the street, where anyone can grab it. The funniest, most "Play the Market" moment in the game.
- **Dump = discount:** when real SOL drops more than 1% in 5 min, a Mega Crash fires (double-height wave) and rare
  spawn odds double for the next listing: "blood in the streets, buy the dip".
- **Pump = party:** when SOL rises more than 1% in 5 min, Green Candle Rain: coins fall on the street for 20 s.
- If prices are unavailable, all of this pauses with a clear banner; nothing is ever invented.

## 3. Stealing that stays fun
- Only creatures on pads can be stolen; a freshly placed creature is safe for 30 s.
- **New-player shield:** nobody can steal from you in your first 10 minutes.
- **Robbed cooldown:** after a steal, your base auto-locks for 20 s, so nobody gets cleaned out in one raid.
- **Revenge bonus:** steal from the player who robbed you within 90 s and you also get a cash bonus (2x the item's
  sell value). It turns losses into chases.
- **Bounty:** the base earning the most per second wears a bounty sign; stealing from it pays +25%. This helps
  players catch up and keeps the leader under pressure.
- **Base lock:** 60 s on, 120 s cooldown; upgrades add time. The countdown is visible to everyone.
- **Insurance:** pay 8x a creature's $/s to insure it for 5 minutes; if it's stolen you get its sell price. A sink
  that softens losses.
- **Staking vault:** park a creature where it can't be stolen and earns 50%. Safe but slow.

## 4. Trade-up and selling
- Sell: 40x $/s, instantly. The shop never buys at a loss, so a bad roll still has a floor.
- Trade-up: 3 of a tier + a fee of 10x the average $/s gets you 1 random creature of the next tier. It's also the
  only legal way to get rid of duplicates for progress.

## 5. How we make money (entrepreneur view, in order of realism)
Free to play in the browser and on Telegram. No wallet needed. Play money only, so reach is as wide as possible.

1. **Coin listings (the big one).** Memecoin communities already pay for attention. A community pays a listing fee
   to get its own mascot brainrot added (it must have a live oracle feed), featured for a week, with its holders
   shouting about it. It's like a token listing, but on a game street. Our own build-in-public clips are the
   proof of reach.
2. **"Buy the real coin" button.** Every creature card links to a real swap of its coin through Jupiter's Swap API,
   which lets an integrator charge a platform fee on each swap. Opt-in, outside the game loop, never needed to play.
3. **Cosmetics + Degen Pass.** Season pass, base skins, emotes, trails. Also a "server boost": a buyer boosts luck
   for the whole lobby, and their name goes up on the street billboard. It's social, not pay-to-win.
4. **Sponsored waves and billboards.** "This Candle Crash is brought to you by…" for crypto brands, labelled as
   adverts.
5. **Later, on Solana + MagicBlock:** mythics can be minted as real collectibles with a marketplace fee. Rules: no
   paid loot boxes with resale (gambling law); VRF only for free drops; stealing only ever applies to in-game
   copies, never to a minted asset someone paid for.

What we must never do: sell protection from stealing (pay-to-win), sell real-money gambling, or fake prices.

## 6. KPIs to watch from day 1
Day-1 / day-7 retention, session length, the number of steals per session (fun) vs. rage quits after being robbed
(pain), time to first Rebirth, clip shares, listing requests from communities.
