You are an award-winning creative director, game designer and creative developer. Build an exceptionally polished,
fully playable, genuinely funny 3D browser game called **CRASHO** in a single run. Treat it as a flagship
demonstration of what you can build autonomously. Do not ask me questions. Make creative decisions independently.
Plan, design, generate the art, build, run, play-test and fix the game before you finish. Be extremely ambitious:
iterate, record gameplay, critique your own work against the best games in this genre and keep improving it. Do more
than you think you can. Start by making one small slice incredibly good (the plaza, the first zone and one Crash), then
expand to the whole street.

## CONCEPT
CRASHO is an original game in the "collect brainrots, escape the wave, earn while idle, steal from each other" genre,
made for crypto degens and Gen Z. Eight players, eight bases, one market. You sprint down **Degen Street** to grab
absurd crypto-brainrot creatures: the deeper you run, the rarer they get. Then **Nana Margin Call**, a tiny furious
grandma with a megaphone on a rooftop, screams **"MARGIN CALL!"**, and a towering wave of molten red candlesticks (the
**Crash**) floods the street. Climb to high ground or get washed home and drop what you carry. Brainrots on your base
print money every second, and they earn MORE when their REAL coin is pumping right now. Steal brainrots from other
bases ("**Yoink**"), defend yours, lock your base, sell, trade up, rebirth, fill the 64-brainrot Collection, and top the
leaderboard.

Make it ORIGINAL. Do not copy any existing game's name, map, UI, characters or art. Do not use existing brainrot meme
characters (Tralalero Tralala, Tung Tung Tung Sahur, Bombardiro Crocodilo and the like), real people or their likeness,
or slurs. Comedy first: every screen, button, toast, bot line and death should land a crypto-Twitter joke that fits the
moment ("wen lambo", "ser", "few understand", "probably nothing", "it's so over / we're so back", "number go up",
"exit liquidity", "this is fine").

## ART DIRECTION
- Surreal, glossy, toy-like 3D: big expressive eyes, chunky rounded proportions, soft studio light plus warm afternoon
  sun, saturated candy colours (candy red, lime, lemon, sky blue, violet, cream) with a hot neon-green "pump" accent and
  a molten-red "dump" accent. Readable silhouettes at 48 px. Funny before pretty.
- **Every brainrot looks like its coin's logo came to life**: its body uses the logo's colours, the logo's shape is built
  into its silhouette (SOL's three slanted bars as boots or wings, ETH's diamond as a crystal body, AVAX's triangle as a
  mountain hat, XRP's X as crossed arms, LINK's hexagon as a shield, ADA's dot ring as a halo, SUI's drop, BTC's B on the
  belly…), and it wears a glossy round medallion carrying the REAL coin logo.
- Get the real logos: at build time, download each coin's official logo from the CoinGecko API
  (`https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=<ids>`, field `image`) into
  `public/logos/<coin>.png`, crop to circles, and paste them onto the medallions in portraits and as decals on the 3D
  models. CoinGecko ids: bitcoin, ethereum, solana, binancecoin, ripple, cardano, avalanche-2, sui, near, litecoin,
  chainlink, uniswap, aave, ethena, ondo-finance, render-token, bittensor, zcash, hyperliquid, jupiter-exchange-solana,
  bonk, dogwifcoin, dogecoin, shiba-inu, pepe, pudgy-penguins, fartcoin, useless-3 (all 28 ids verified), and use simple
  original icons for gold (XAU: a shiny gold bar with a tiny smile) and silver (XAG). For the stock tickers (AAPL, NVDA,
  TSLA) use the company colours and shape hints on the creature, and the official logo only on small UI chips.
- Mascot logos are characters owned by others: for PEPE, PENGU, DOGE, SHIB, BONK and WIF never redraw the frog, the
  penguin character or the dogs. Use their colours and the medallion only.
- Use your image tool to make: a key-art hero shot (a runner sprinting down Degen Street with a brainrot on their head,
  the molten-candle wave behind, Nana yelling from a balcony), the street, the plaza with 8 bases, Nana, a UI kit, and
  one portrait per brainrot (1024x1024, transparent, same style across all 64). Make contact sheets, look at them
  together and regenerate anything off-style, with text, extra limbs, cut-off subjects or wrong logo colours.
- In the game, build every brainrot in real 3D from a reusable parametric part kit (bodies from lathe/extrude/tube
  geometry, eyes, mouths, limbs, props, medallion decal) so each one matches its portrait; give Mythic, Whale, Insider
  and Genesis brainrots bespoke flourishes. No flat billboards in the world, no placeholder cubes.

## THE WORLD
A sun-drenched seaside market town, cartoon-bright and crowded (think a cosy harbour town where every stall sells
crypto nonsense).
- **The plaza** sits at the TOP of the hill: 8 colourful bases in a ring, each with pads (4 at start, up to 12), a cash
  pile, a lock gate and a skin. Bases visibly grow as they earn: gold coins pile up, the base gets taller and shinier.
  On the title screen, show the plaza and town from above as a living miniature diorama.
- **Degen Street** runs DOWNHILL from the plaza to the harbour through five zones, each a stronger colour: Green
  (Common), Yellow (Rare), Orange (Epic), Red (Legendary), and at the bottom, on the docks, **the Rug Vault**, a harbour
  bank whose door opens for 8 s when someone stands on its pressure plate (Mythic; Whale during a Mega Crash). The
  deeper you run, the closer to the sea, the rarer the brainrots and the more dangerous the Crash.
- **The Crash comes from the sea**: a molten-red tsunami of candlesticks rises in the bay, crashes over the docks and
  surges UP the street. Telegraph it clearly: Nana's siren, the sea pulling back, a red horizon line, a countdown, and
  arrows to the nearest high ground.
- **High ground** everywhere, reached by rooftop parkour: market-stall roofs, awnings, balconies, scaffolding, a
  fountain, a clock tower with stairs, a lighthouse, bridge arches. Climbing must feel great (auto-mantle onto ledges,
  wall-jump, a short glide off awnings).
- **A living crowd**: shoppers, scooters, street vendors shouting deals, a fake-social billboard feed of degen posts
  ("ser the wave is coming", "probably nothing"), seagulls stealing fries. Giant billboards show each coin's live price
  and 60 s change next to its brainrot's face.
- Brainrots stand on glowing street pads and re-list every 60 s ("New listings in 0:42"); each has an idle animation
  and a short, funny grab animation (a 1-second mini-cutscene the first time you catch each one).
- Build the town procedurally in Three.js (instanced buildings, stalls, crowd) so it loads fast without huge models.

## CORE GAMEPLAY (exact numbers; tune so the first rebirth lands at 8-12 minutes)
- **Run and grab**: WASD/arrows + Space to jump + E to grab/place/yoink on desktop; on phones an on-screen joystick with
  jump and action buttons (works at 390 px wide). Carry 1 brainrot at first (upgrade to 3); it rides on your head,
  wobbling and yelling its catchphrase.
- **The Crash**: every ~60 s Nana screams "MARGIN CALL!", a 5 s siren plays, then the molten-candle wave rolls up the
  street. Stand on high ground or get swept home and drop your load. The wave is taller and faster when the REAL market
  is volatile (wave height = base x (1 + SOL's realised 1-minute volatility, normalised)).
- **Earn**: a placed brainrot earns `base $/s x mood x rebirth multiplier`. "$X/s" floats above every placed brainrot and
  coins pop into the base's cash pile; walk over it (or tap Collect) to bank it. Currency: **Wen** ("1.2k Wen/s").
- **Mood from the real market**: its coin's real move over the last 60 s. Pumping (> +0.2%) = x1.5, dances with green
  sparkles; dumping (< -0.2%) = x0.7, sulks under a rain cloud; clamp 0.5-2.0. Stocks and metals keep their last price
  when their market is closed: show a small "market closed" tag and mood x1.
- **Send It (leverage)**: on any pad, pick 2x / 5x / 10x income for 2 minutes. If that brainrot's REAL coin moves against
  you by 0.5% / 0.2% / 0.1% during the window it gets **LIQUIDATED**: it screams, jumps off your base and runs down the
  street, where anyone can grab it. The funniest, most clippable moment in the game.
- **Real-market events**: a real SOL drop > 1% in 5 min triggers a **Mega Crash** (double wave, rare spawn odds double:
  "blood in the streets, buy the dip"); a real SOL rise > 1% in 5 min triggers **Green Candle Rain** (coins fall from the
  sky for 20 s). A ±5% real SOL day can spawn a Genesis brainrot.
- **Yoink (steal)**: walk into a rival's base and hold E for 1.5 s next to a pad to lift its brainrot. You run 25% slower
  and it glows so everyone sees. If the owner tags you before you reach your base, it flies back home. Reach your base
  and it's yours. The victim gets a big **"YOU GOT RUGGED!"** alert naming the thief and the brainrot, and Nana yells it.
  Getting caught by the Crash while carrying a yoinked brainrot returns it to its owner.
- **Fair stealing**: a freshly placed brainrot is safe for 30 s; nobody can rob you in your first 10 minutes; after a
  steal your base auto-locks for 20 s; a **revenge bonus** (2x its sell value) if you rob the robber within 90 s; the
  richest base wears a **bounty** sign and robbing it pays +25%.
- **Diamond Lock**: press L to raise a laser gate over your base for 60 s, then 120 s cooldown (upgrades add time). The
  countdown floats over every locked base so thieves time their raids.
- **Hold it to own it**: every placed brainrot shows a ring timer (Common 1 h, Rare 3 h, Epic 6 h, Legendary 12 h, Mythic
  and above 24 h of game time; speed it up 60x in this practice build). It restarts for the thief when stolen. When it
  completes, the brainrot gets an **Owned** badge and becomes steal-proof. Label: "Owned = practice. Real ownership comes
  later."
- **Rug Insurance**: pay 8x a brainrot's $/s to insure it for 5 minutes; if stolen, you get its sell price.
  **Cold Wallet**: park a brainrot where it can't be stolen and earns 50%.
- **Pawn Shop**: sell any brainrot for 40x its base $/s. **Moonswap**: 3 of a tier + a fee of 10x their average $/s =
  1 random brainrot of the next tier, with a slot-machine reveal.
- **Upgrades** (Wen, cost x1.6 per level): Run Speed, Carry (1 to 3), Base Pads (4 to 12), Lock Time, Magnet.
- **Next Cycle (rebirth)**: needs Wen plus specific brainrots on a Next Cycle card; resets Wen, upgrades and pads; keeps
  the Collection; x1.5 income per cycle. Nana yells "NEXT CYCLE!" with a confetti sequence.
- **Airdrop**: a free brainrot on first join, then one every 5 minutes (weighted by rarity).
- **"Dev is doing something" hour**: a flag that, when on, doubles rare odds and allows Genesis spawns.
- **Score and boards**: score from every action; an in-match board (8 players), an all-time local top 50, a season
  points board, a coin "community war" board (which coin's brainrots earned most), base skins that unlock with score
  (graffiti, gold, neon, candy, vault steel), and the **Collection** book with 8 tier tabs (silhouettes until owned;
  Insider stays "???").

## SIGNATURE MECHANIC
The real market IS the game. A brainrot dancing on your base means its coin is really pumping right now; a Mega Crash
on the street means the market really dumped; your 10x Liquidation Llama running away screaming means HYPE really moved
against you. Make this legible at a glance: a live ticker strip, billboards, mood icons, and toasts like "SOL +1.3% in 5
min: GREEN CANDLE RAIN".

## LIVE PRICES (real, never simulated)
Read MagicBlock's on-chain Pyth Lazer oracle accounts on Solana straight from the browser (CORS is open): POST
`https://devnet-tee.magicblock.app` (fallback `https://mainnet-tee.magicblock.app`) with JSON-RPC `getMultipleAccounts`,
params `[[...all accounts...], {"encoding":"base64"}]`, once per second. Each account is a 144-byte PriceUpdateV2:
8-byte discriminator | 32-byte write authority | verification enum (1-byte tag; tag 0 = Partial is followed by 1 more
byte, tag 1 = Full has none) | 32-byte feed id | price i64 LE | conf u64 LE | exponent i32 LE | publish_time i64 LE.
The stored exponent is POSITIVE and means 10^-exponent (SOL raw 5534500112 with exponent 8 = $55.345). Write a unit test
for the decoder using a real account captured from the endpoint. If prices cannot be fetched, show "Market closed: live
prices unavailable, retrying", freeze moods at x1 and pause market events. Never invent prices.

### Oracle accounts (all 33 verified live, about 1 s old, on 18 Dec 2026)
| Coin | Kind | Oracle account |
|---|---|---|
| SOL | Crypto | ENYwebBThHzmzwPLAQvCucUTsjyfBSZdD9ViXksS4jPu |
| BTC | Crypto | 71wtTRDY8Gxgw56bXFt2oc6qeAbTxzStdNiC425Z51sr |
| ETH | Crypto | 5vaYr1hpv8yrSpu8w3K95x22byYxUJCCNCSYJtqVWPvG |
| AAPL | Equity | B3P5AnSryJKeMk3FZcXsmpKVqoNmGYQE1rfE5KaoZNt1 |
| AAVE | Crypto | 68HiKU8YE1T8qmnGr9heknpt6aigrXsudLsujidvpLqY |
| ADA | Crypto | 9XuTM9AcQJFRrQSMWKuFx2yWWmpjb4u25njfUJZpLU8D |
| AVAX | Crypto | HVJYkTTj3cK5SBGyfMi6GfuUKWK1zmVSs23nVcRwFhfS |
| BNB | Crypto | BYcDWZKZcGo8y3252xkK9ZrLoRoeMFaixWD6SoeW12fs |
| BONK | Crypto | 4WWpu2fva3uZjmZS95fezYFfoydmYi3PU7ApnqG9cYss |
| DOGE | Crypto | Gi5NTTpv9bzBQTgjKyqczJPtSbH1ojebLFgRrP3JKZYZ |
| ENA | Crypto | ETMuQ8eqHM8z945iZZ3gnFiSMAVGpgDsHmSXCT2NPX6R |
| FARTCOIN | Crypto | CVFcoSKcJZGMDv9xJWNERXxHjs7KcT3RYBPLCHdG2Jok |
| HYPE | Crypto | CxEkVoCUwSAprvAhdWRPH63JeioQVNDtyZYEMRXuLu6x |
| JUP | Crypto | G2kZYbT2e2qig54RH8FY6G5ihq1QsxTZsNVuAZMV7AW2 |
| LINK | Crypto | 7PSQntC3hQvRPxQLgQTMtMM8U6JDFttmzBow3fT57tQT |
| LTC | Crypto | FeiZJTC7NNRunM97X3tjDfQpocjx1AS1EGeT4o2DvykP |
| NEAR | Crypto | 9Uz4aJ2LKfc6Dt4zByG6qRDVtGbHC2ZBHissoc9x343P |
| NVDA | Equity | 3AD13yFytFWiLQbcGsnEXDeWZ9GZezSx6Y3NqZRoJMaC |
| ONDO | Crypto | Eptpc3kp9riN679SwGTACsuy2KY4LzHwPdeodGPyTJc2 |
| PENGU | Crypto | 4guYu7di8tSfFgt7hWntxr2v4ZJLf6yp4X8Dq7ECEbqW |
| PEPE | Crypto | 4vNPKfsD743Qixa993s4woso36m69H3uuqcnj6GMdH7x |
| RENDER | Crypto | HZFAA9ddj39Wicd1fY3TFy5fQSQvLy5867UVVLZg8CC4 |
| SHIB | Crypto | DVtXxmCXY8YMqrfpiDNRbxmTw8BR6EvMsrrTJ4frLdJ6 |
| SUI | Crypto | 5WLZBMYdJ9PyNLEVxUumz9XZ11446L6dEPHGkPGehJ2j |
| TAO | Crypto | 2MtF3H7Wzkp3xM6G9gdqJp55Aht1QrQdTagCKmHqJUJj |
| TSLA | Equity | 8L7ccCxTBZaLsMMdhAod5fFnpdEWGSDPW4y1td7y3y8N |
| UNI | Crypto | 7EvsgScoRJepkBvQ5nBX7B3KDsoxq1GV4kV2WNXGkPMZ |
| USELESS | Crypto | Cwq6yGa9oYjp154NGQRrJWqjA2MceS39LKkyXqHaFuAk |
| WIF | Crypto | Cy6KSY9DCcJ5HiKL3H4ir6XiSC1PczCCJj7LEe9Y8A7x |
| XAG | Metal | EB7efVhxL25Jthxf6jJyzFdbJnRvsvJ2CurdRxyGucmS |
| XAU | Metal | 9Eko45pM9kMQpz9N5d6Rcki8FMKUeyFb1tWhvixhBHBn |
| XRP | Crypto | 6ghNHfjf5YP1aKtpAfdHK1KrtKEm5Ww6SaDffDTxf5xX |
| ZEC | Crypto | 6XWQr2Y1XEpJrCdVbYGupnDeb3wkR4YXazVXdgn2Lwpg |

## THE CAST: 64 BRAINROTS IN 8 TIERS
| Tier | Count | Base $/s | Where it spawns | Spawn share | Colour |
|---|---|---|---|---|---|
| Common | 14 | 5-9 | Green zone | 50% | lime |
| Rare | 12 | 25-45 | Yellow zone | 25% | sky blue |
| Epic | 11 | 120-200 | Orange zone | 13% | violet |
| Legendary | 9 | 600-900 | Red zone | 7% | gold |
| Mythic | 7 | 3,000-4,500 | Rug Vault (timed door) | 3.5% | rainbow-red |
| Whale | 5 | 15k-20k | Rug Vault during a real-market Mega Crash, or Moonswap only | 1.2% | deep ocean teal + gold |
| Insider | 4 (secret) | 60k-80k | Hidden spots and secret conditions; silhouettes stay "???" in the book until found | 0.25% | black + neon green |
| Genesis | 2 | 250k-300k | Only during "Dev is doing something" hour or a +5%/-5% real SOL day | 0.05% | white-gold glow |

| # | Tier | Name | Coin | Look | Catchphrase |
|---|---|---|---|---|---|
| 1 | Common | Sir Bonkalot | BONK | Long breadstick club with spinning googly eyes and a tiny knight helmet | "Bonk to everyone." |
| 2 | Common | Hat Wif No Dog | WIF | Empty pink knitted beanie marching on stubby legs | "Hat stays on. Dog left." |
| 3 | Common | Tooty Liquidation | FARTCOIN | Green whoopee cushion with a curly moustache and sunglasses | "This is the gas." |
| 4 | Common | Ultra Rare Pepper | PEPE | Red bell pepper in sunglasses bouncing on tiny legs (not a frog) | "Probably nothing. Feels good." |
| 5 | Common | Sir Uselessalot | USELESS | Proud silver spoon full of holes, with a monocle | "Most honest coin." |
| 6 | Common | Outage Otter | SOL | Tiny otter in rocket boots that freezes mid-sprint, loading spinner over its head | "Restarting… still faster." |
| 7 | Common | Not A Security Ant | XRP | Ant marching in formation, carrying a tiny court document | "The army is coming." |
| 8 | Common | Roadmap Snail | ADA | Professor snail with a backpack of whitepapers and reading glasses | "Peer reviewed. Eventually." |
| 9 | Common | Near Miss Mouse | NEAR | Mouse jumping for a cheese moon, always a centimetre short | "So close, ser." |
| 10 | Common | Burn Burn Toast | SHIB | A loaf of bread with a dog bone sticking out, leading a crumb army | "Much bone, such army." |
| 11 | Common | Transparent Address Panda | ZEC | Panda hiding behind a shield of shredded paper | "You can't see me." |
| 12 | Common | Not A Stablecoin Sock | ENA | Sock puppet made of dollar bills, wobbling to stay upright | "Pegged. Trust me." |
| 13 | Common | Diet Bitcoin Soda | LTC | Little silver spoon with a face, following a gold one everywhere | "Silver to your gold." |
| 14 | Common | Apple Pro Max Ultra | AAPL | Half-eaten apple core with legs, running from a vacuum cleaner | "Bitten. Still running." |
| 15 | Rare | Priority Fee Plum | SOL | Tomato in chrome rocket boots blasting juice trails | "Outage? Still faster." |
| 16 | Rare | Brain Freeze Huddle | PENGU | Penguin of three stacked ice-cream scoops, hugging a heart | "Huddle for warmth. Melting anyway." |
| 17 | Rare | Waiting For A Tweet Cheese | DOGE | Stretchy cheese puppy hugging a huge sack of coins | "Much wow, such moon." |
| 18 | Rare | Gas Fee Goat | ETH | Goat with glowing noodle fur, paying a toll at every step | "Ultrasound money? Fees." |
| 19 | Rare | Subnet Snowman | AVAX | Alpaca slowly getting buried in a growing snowball | "Snowball to the moon." |
| 20 | Rare | Unlock Day Walrus | SUI | Walrus sliding down a waterfall of coins on an inner tube | "It's not water. It's Sui." |
| 21 | Rare | Sideways Owl | LINK | Owl with chain-link feathers holding a crystal ball of candles | "The oracle has spoken." |
| 22 | Rare | Ghost Loan | AAVE | Friendly ghost made of borrowed coins, fading when rates spike | "Overcollateralised. Mostly." |
| 23 | Rare | Boring Yield Turtle | ONDO | Turtle with a neat stack of bonds for a shell | "Yield never sleeps." |
| 24 | Rare | Still Rendering Gecko | RENDER | Gecko with circuit-board skin, glowing fans on its back | "Rendering… please wait." |
| 25 | Rare | Hallucinating Squirrel | TAO | Squirrel hoarding glowing acorns with tiny brains inside | "My acorns are thinking." |
| 26 | Rare | Shiny Rock Boomer | XAU | Bear made of stacked gold bars, wearing boomer reading glasses | "Digital? No. Real gold." |
| 27 | Epic | Foundation Sold Noodles | ETH | Ghost of glowing noodles rising from a gas can, holding an invoice | "Ultrasound? Ultrafee." |
| 28 | Epic | Octo Leverage | HYPE | Octopus barista pouring eight drinks at once in a tiny apron | "Fifty x or nothing." |
| 29 | Epic | Jupuary Jellyroll | JUP | Pastry planet with cream rings and a tiny astronaut who just aped in | "JUP and to the right." |
| 30 | Epic | Fee Switch Unicorn | UNI | Unicorn made of dripping pink liquidity, horn like a swirl cone | "Swap first, ask later." |
| 31 | Epic | SAFU Crab | BNB | Golden crab stacked with pancakes, pinching tiny fees | "Yellow, fast and crabby." |
| 32 | Epic | Next Year Self-Driving Eel | TSLA | Eel driving a tiny battery car that steers itself | "Self-driving. Self-crashing." |
| 33 | Epic | Buy More Save More Cheetah | NVDA | Cheetah with computer-chip spots, sprinting on data | "More cores. More gains." |
| 34 | Epic | Back From The Dead Shark | ZEC | Shark swimming inside a transparent bubble shield | "Zero knowledge. Full speed." |
| 35 | Epic | Banks Are Coming Lobster | XRP | Lobster in a tiny lawyer suit, claws full of documents | "Case closed? Not yet." |
| 36 | Epic | Soon Soon Antelope | ADA | Antelope in a graduation cap, running very slowly on purpose | "Slow and steady roadmap." |
| 37 | Epic | Sold The Airdrop Penguin | PENGU | Big gelato penguin that hugs every creature near it | "Group hug, number go up." |
| 38 | Legendary | Laser Eyes Meatballs | BTC | Meatball knight in gold-and-diamond armour with a fork lance | "Digital gold, meat edition." |
| 39 | Legendary | Lasagna Lambo | SOL | Supercar of lasagna layers, cheese dripping from the wheels | "Wen lambo? Lasagna." |
| 40 | Legendary | Still Early Whale | BTC | Old whale in a pinstripe suit sipping espresso mid-crash | "Buying dips since forever." |
| 41 | Legendary | Silver Squeeze Gorilla | XAG | Gorilla built from silver cutlery, feeding everyone with a giant spoon | "Gold's little brother, ser." |
| 42 | Legendary | Instant Ramen Validator | SOL | Steaming ramen bowl with rocket engines and chopstick wings | "400 milliseconds. Extra spicy." |
| 43 | Legendary | Liquidation Llama | HYPE | Llama balancing on 50-metre leverage stilts, sweating | "Long llama. Short life." |
| 44 | Legendary | Subnet Inside A Burrito | TAO | Burrito with a glowing brain peeking out of the wrap | "My subnet has a subnet." |
| 45 | Legendary | Sold Out Gorilla | NVDA | Gorilla built from graphics cards, cooling fans for eyes | "Sold out until 2030." |
| 46 | Legendary | Airdrop Bonker | BONK | Huge bear baker swinging a baguette hammer, flour everywhere | "Airdropped on your head." |
| 47 | Mythic | Rugzilla | SOL | Giant flying rug with a sly grin that tries to fly off with other creatures | "Bye bye, liquidity." |
| 48 | Mythic | Candle King of Crash | ETH | King of dripping molten red candlesticks, flame crown | "Red candles. Bow." |
| 49 | Mythic | Such Moon Cheese | DOGE | A whole cheese wheel rocket piloted by three cheese puppies | "Such moon. Much cheese." |
| 50 | Mythic | Settlement Kraken | XRP | Kraken in a judge's wig, gavel in every tentacle | "Appeal denied. Pump approved." |
| 51 | Mythic | Zero Knowledge Dumpling | ZEC | Ninja dumpling that turns invisible, only its eyes show | "You didn't see this dumpling." |
| 52 | Mythic | Flash Loan Phantom | AAVE | Phantom of coins that appears, flips everything and vanishes in a blink | "Borrowed. Flipped. Gone." |
| 53 | Mythic | Sui Sui Sushi | SUI | A sushi roll riding its own tidal wave of soy sauce | "It's not water. It's a wave." |
| 54 | Whale | Grandpa Gold Vault | XAU | A walking bank vault grandpa with gold-bar teeth and a cane | "Been holding since the pharaohs." |
| 55 | Whale | Halving Hamburger | BTC | Giant burger that slices itself in half every few minutes and gets shinier | "Half the patty. Double the price." |
| 56 | Whale | Ultrasound Noodle Dragon | ETH | Long Chinese-style dragon made of glowing noodles, breathing gas clouds | "Deflationary. Mostly." |
| 57 | Whale | Solana Summer Sun | SOL | A pizza sun in sunglasses that makes the whole street sunny when placed | "Summer is back. Again." |
| 58 | Whale | TradFi In A Hoodie | ONDO | Huge mech built from folded paper bonds with a calculator face | "Real yield. Real robot." |
| 59 | Insider | Dev Is Doing Something | USELESS | Hooded hamster typing furiously on a toaster laptop | "Trust me bro. Big things." |
| 60 | Insider | Insider Wallet Weasel | BNB | Weasel in a trench coat stuffed with coins, peeking from a curtain | "Bought before the listing." |
| 61 | Insider | Exit Liquidity Lad | SHIB | Happy bagel kid carrying everyone else's bags, smiling | "Thanks for the bags!" |
| 62 | Insider | Probably Nothing | AVAX | A floating cardboard box with two glowing eyes; nobody knows what's inside | "…probably nothing." |
| 63 | Genesis | Two Pizzas of Destiny | BTC | Two glowing golden pizzas with tiny crowns, orbiting each other | "Ten thousand coins. Worth it." |
| 64 | Genesis | Number Go Up God | SOL | A giant smiling green candle with a halo and eight arrow arms, all pointing up | "Up only. Forever. Probably." |

Running gag: Priority Fee Plum (the rare tomato) desperately wants to be Lasagna Lambo (the legendary). When both are on your
base, Wenny stares at it.

## HOST AND BOTS
- **Nana Margin Call** (not collectible): a tiny furious grandma in a tracksuit with a megaphone on a rooftop. She yells
  "MARGIN CALL!" before every Crash, "YOU GOT RUGGED!" on every steal, "NEXT CYCLE!" on rebirth, and roasts players who
  fall in the wave.
- Seven bot rivals with their own bases, personalities and voice lines, who run, grab, yoink, lock, sell, swap and get
  washed away according to character: **100x Larry** (always on Send It 10x, gets liquidated constantly), **Stable Sid**
  (hides at home, "I'm just watching"), **Forever Bag Benny** (never sells, clutches burning brainrots), **Copy Cat Carl**
  (copies whoever is first, "I was doing that"), **Diamond Dan** (locks his base all the time), **Airdrop Andy** (lives
  for the Airdrop timer), **Short Sally** (roots for the Crash and robs people during panics).
- Modes: Solo vs the 7 bots (one click from the title screen), an Autopilot toggle (your degen runs sensible routes
  until you touch the controls), and **Play with friends**: "send a link and your friend is standing next to you in a
  few seconds, no login". Rooms of up to 8; bots fill empty seats; the host's browser runs the authoritative
  `src/game/` tick and a small WebSocket relay in `server/` (Node + ws) passes actions and snapshots. Stealing from a
  real friend must feel as good as stealing from a bot.

## VIRAL HOOKS IN THE GAME
- A **"YOU GOT RUGGED"** share card (thief, brainrot, loss in Wen, a funny line) and a base-value card, each one tap to
  copy or download as an image.
- Liquidations, Mega Crashes and Genesis spawns get slow motion, a camera punch-in and a big caption, so screen
  recordings make good clips.
- Limited event brainrots, the community-war board and the season board give people a reason to come back.

## JUICE AND AUDIO
- Per action: an animation, particles, camera shake and a sound (grab pop, coin tinkle, yoink sneak, lock zap, rug
  alarm, liquidation scream, wave roar, rebirth fanfare). Slow motion when you're caught by the wave. Coin fountains
  on income. A cinematic title-screen flythrough of the street.
- An original upbeat accordion-meets-trap loop and all SFX synthesised with WebAudio (no copyrighted music). Brainrot
  catchphrases appear as speech bubbles with pitched syllable blips (no robotic browser speech). A mute button.

## SCREENS
Title (with "Practice mode: no real money"), how-to-play in 3 cards, the main HUD (Wen and Wen/s, carry slots, lock
timer, next Crash timer, next listing timer, live ticker strip with real logos), the Pawn Shop, Moonswap, Upgrades, the
Next Cycle card, the Collection (8 tier tabs), leaderboards, settings (volume, quality preset, reduced motion), the
"market closed" banner, and a wave-result toast. Every coin chip shows its real logo cropped to a circle. All of it
must work and look good at 1440x900 and at 390x844.

## TECH
- Vite + TypeScript + Three.js. `npm install && npm run dev` runs it; `npm run build` makes a static site.
- A pure, deterministic rules module in `src/game/` (state, actions, tick; seedable RNG) fully separate from
  `src/render/` and `src/ui/`; the oracle client and decoder in `src/market/`; unit tests for the decoder, the economy
  (sources and sinks, rebirth timing), stealing rules and Send It liquidation.
- Save and load with localStorage. 60 fps target on a 2021 MacBook Air; a "low" quality preset that holds 30+ fps on a
  mid-range phone. No console errors.

## FINISH
When it runs, play it yourself in a headless browser (Playwright) at 1440x900 and 390x844 for 10 minutes of game time:
start a game, grab a brainrot in the Green zone, survive a Crash on high ground, place it, earn, use Send It and get
liquidated, buy an upgrade, yoink from a bot base, get robbed and chase the thief, lock your base, sell at the Pawn Shop,
Moonswap, complete a hold-to-own timer, and reach Next Cycle. Screenshot each step. Then review it like a harsh judge
(beautiful? funny? instantly understandable? addictive?), fix the five biggest problems, and test again. Finish with a
README (how to run, controls, systems, the live-oracle note, "Practice mode: no real money", credits: "Built with GPT-6.3
Astra") and a short QA report with the fps you measured and what is still weak.
