# SCAPPA!

**Game design and build specification · Solo practice · v1**

[BRIEF.md](BRIEF.md) governs the game and its oracle. [CHARACTERS.md](CHARACTERS.md) governs the cast. Numbers below fill in open decisions. The [asset manifest](design/assets.csv) inventories future work. All examples of play are design calculations. Performance, feel and player timings still need testing in the build.

## 1 · Fantasy and tone

It’s high noon on a sun-baked Italian market street gone gloriously degen. You run a tiny family business with a tomato on your head and a very loose understanding of finance. Every block down the Corso promises a better earner, every awning looks climbable, and the man sprinting past you with three lasagnas is about to make a terrible decision. A spoon taps a balcony rail. Nonna Margin inhales. For five seconds the whole street agrees on one thing. **SCAPPA!** Come home rich or come home steaming in your socks, watch your little idiots dance to real prices and immediately spot the one you should have gone back for. Comedy comes first, especially when you lose.

### The minute in play

One click drops you beside your first earner. Run out, choose a face, carry it home and place it. The next decision is visible from the pad. Take a short trip for a missing recipe ingredient, buy enough speed for a deeper run, or wait on a roof for the market to refresh under your feet. A 60 s stock cycle and a 48 s flood cycle slip past each other, repeating their alignment every four minutes. A retreat can become a second outward leg once the tail passes. No lives, elimination, compulsory return after a wave, paid currency or win screen that ends play.

- **First 20 s** — Nonna drops a parcel onto pad 1. Light a dashed path to the closest free Verde pad, then home to pad 2. Show one contextual verb at a time. Clear each hint on success. A missing target retargets immediately.
- **First flood** — at 40 s, the home ribbon forks toward the nearest safe stairs if outside. People still in the piazza see the wave break into red confetti at the arch. After the first placement and flood, pin the first unfinished rebirth ingredient and its zone.
- **First ambition** — rebirth for ×1.5. Beyond that, finish 16 portraits, dress the base, climb past all seven rivals and complete ten family recipes. After ten, keep earning, trading, running and chasing scores indefinitely.
- **Play boundary** — one local human, seven simulated competitors, one persistent town. No wallet, wagers, accounts, remote rankings, cash-out or transferable assets. Display **“Practice mode: no real money”** on title and throughout play, including menus.

## 2 · A street you can learn by ear

### Survey and collision

All distances in metres. Use horizontal coordinates `(x,d)`, positive x to the right looking out of town, depth d increasing toward the vault, y up. Three.js maps these to `(x,y,−d)`. Ground y = 0. Depth intervals include their near edge and exclude their far edge except the end wall. Simulate the runner's foot centre. Inset outer walls by the runner radius. Arch, pads, signs, actors, hanging lines, coins and merchant props never snag a runner. Solid surfaces are the perimeter, the arch shoulders, the closed gate and the raised shelter sides. Facades, water, ovens and fish crates stay outside walking space or under solid decks.

**Piazza del Margine** is a safe 64 × 48 m rectangle, x = −32…32, d = −48…0. The only exit is the 28 m opening at d = 0, x = −14…14. A striped seam marks safety at d < 0. A flush compass mosaic at (0,−9) points to the vault. Il Banco's striped brass counter faces the runner at (0,−18), the standings board stands at (0,−32), and a bunting arch frames the rear at (0,−46). All three have walk-through footprints. A warm cream stripe leads from the arch to the player's base. There are no dead-end alleys.

| Depth of centre | West, x = −23 | East, x = +23 |
|---|---|---|
| −6 | 0 · You, blue neckerchief | 1 · Zio Leverage |
| −18 | 2 · Signora Stablecoin | 3 · Il Bagholder |
| −30 | 4 · Cugino Copytrader | 5 · Dottor Diamante |
| −42 | 6 · Bella Airdrop | 7 · Lo Shortino |

Each lot is 16 m wide along x and 10 m along d. Its home mark is at absolute x = 16.5 and row centre d, facing the arch. Spawn and recover here. In row-major order, pads 1–4 and 5–8 sit at absolute x = 20, 23, 26, 29 and row d −2, then d +2. Pad discs are 2 m across. Locked sockets have a brass cover and the next price. A ledger post at absolute x = 18, row d +3 opens management. Paint the owner's name, score and an arrow on the lintel. Only the owner can transact with inventory. Walk through other bases freely.

### Corso block plan

The Corso is 28 m wide, 264 m long including the final room. An unobstructed 8 m central lane runs between stair feet out to the gate. Each block begins with a full-width inlaid name, distance and pattern echoed on a high paired sign. Floor colours identify **places**. Rarity colours identify **creatures**. Give every tier one to five punched stars as a second cue.

| Block and depth | Floor and sign | Landmark, sound and refuge centres d | Stock by cast ID |
|---|---|---|---|
| Zona Verde · 0–60 · 60 m | Sage #92BE74, leaf | Twin fountain basins at 30, water plinks. Climb the dry rims. Flower stalls at 10, 50 | Comune 01–04 |
| Zona Gialla · 60–120 · 60 m | Lemon #F3CC51, sun | Bell tower at 90 west with matching campanile steps east. Two bronze notes. Striped fruit stalls at 70, 110 | Raro 05–08 |
| Zona Arancione · 120–180 · 60 m | Apricot #F39048, slice | Pizzeria ovens at 150, dough slap and steam. Walk onto tiled terraces. Tomato carts with roofs at 130, 170 | Epico 09–11 |
| Zona Rossa · 180–240 · 60 m | Brick #C95345, fishbone | Fish market at 210 with flapping silver catch and gulls. Blue icehouse roofs. Sailcloth canopies at 190, 230 | Leggendario 12–14 |
| Il Caveau · 240–264 · 24 m | Ink #31243C, red keyhole and brass rails | Opera balconies at 252, velvet curtains and a wordless high note. Brass end wall at 264 splits to emit the wave | Mitico 15–16 |

**Refuges.** At each of the 13 listed centres, mirror one on each side, giving 26 shelters. Each spans centre d ±3. Across that strip, walk from absolute x = 4 to 10 up a linear ramp from y = 0 to 4.6, then stand on the level deck out to x = 14. Model steps, simulate a smooth slope at full horizontal speed. Enter via the inner foot, walk or jump off any edge. No invisible railing. Top faces have cream scallops and a shield. Stripe the ramp at the current safe height. A foot marker changes from a warning triangle to a solid shield when safe. The yellow route always targets the full-height deck. Nonna has a separate inaccessible box above the west opera balcony at y = 8, plus a HUD cut-in visible everywhere.

**Escape audit.** Between normal decks the largest longitudinal gap to a ramp edge is 7 m. Inside the end room it is 9 m. Even from an outer wall beside the gap, going diagonally to the inner foot then straight up costs at most `√(10² + 9²) + 6 = 19.46 m`. At 5.32 m/s plus 0.15 s acceleration allowance that is under 3.82 s. Use the near edge of the ramp as a waypoint, with 0.4 m steering inset for AI. At the gate always choose a refuge on the current side. From the piazza the closest Verde pickup is about 19 m away. A full return trip to d = 258 at starting speed with one rider takes roughly 80 s before stops, so the safest vault route includes a roof.

**Caveau door.** Solid wall across d = 240 with a 6 m clear central opening, x = −3…3. Two flush brass plates, centres (0,234) and (0,246), radius 1.6. A grounded runner holds either for 0.60 s continuously, alone. A brass ring fills, the slab lifts for 0.30 s, then the passage is traversable for exactly 4.00 s for everyone. Display its remaining time on both faces. At expiry block entry and animate down for 0.30 s. Resolve anyone within 0.40 m of the plane to 0.41 m on the side their centre has reached, exact tie toward home. No crush damage. After closing, wait 1.50 s before accepting a fresh hold. A plate must be vacated before it can trigger again. No extensions or stored progress while busy. Either direction can reopen it. From rest, a full stack can cross in well under 2 s of open time. The inner plate and balcony remain usable with the door shut. The flood passes through the grate regardless of door state.

## 3 · Run, grab, climb, bank

### Handling and view

| Parameter | Shipping value |
|---|---|
| Runner | 1.65 m tall, upright capsule radius 0.35 m, no runner-to-runner collision. Movement relative to camera yaw. Opposing keys cancel, clamp vector length to 1, analog dead zone 0.15 rescaled to 0–1 |
| Run | Automatic sprint at 7.0 m/s initially. Approach desired horizontal velocity by 32 m/s² on ground, brake at 42 m/s² on released input, 14 m/s² in air. No stamina. Turn mesh at up to 720°/s. Wall slide removes inward velocity |
| Jump | 7.0 m/s launch, gravity 22 m/s², terminal fall 24 m/s. Approx. 1.1 m rise, 0.64 s level flight. 100 ms coyote time and 120 ms jump buffer, one per press, no air jump. No fall damage. High ground requires stairs |
| Load | 1, 2, 3 riders multiply speed by 0.92, 0.84, 0.76 respectively, applied once after upgrades. No jump penalty. Carry 1 initially. No throwing, theft, shove, stamina or manual discard |
| Camera | Third person, initial yaw toward arch, aim 1.25 m up plus 0.6 m forward. Desktop boom 6.4 m, pitch 22° down, 58° vertical FOV. Portrait boom 7.4 m, pitch 28°, 65°. Add 0.35 m boom and 0.15 m aim height per rider. Near/far 0.08/340 m |
| Tracking | Target half-life 75 ms. Horizontal drag right looks right, up looks up. Mouse 0.18°/CSS px, touch 0.24°, stick 165°/s. Pitch 8°–58° down. Unlimited yaw. Recenter behind facing in 0.25 s on command. No forced turns while running home. Sphere sweep radius 0.22 m shortens boom immediately to min 0.65 m, restores with 140 ms half-life. Fade intervening awnings and local stack to 25% if they cover the reticle |
| Readability | Head stack rests at 1.90, 2.68, 3.46 m above feet, 0.72 m max body size, newest on top. A projected ground ring and home arrow remain visible under the stack. Only feet determine ground and flood contact |

### Stock and custody

- **44 shared discs**, 1.6 m diameter at x = ±2.5. In each street block add d = 6, 18, 30, 42, 54 to its start, paired left and right. In the vault use d = 248 and 258. No stock on plates or stairs. A creature belongs to its listed zone only.
- **Nuovo Mercato** fills every disc at t = 0 and replaces all remaining street stock and empties at each positive multiple of 60 active seconds, even during floods. Shuffle full copies of each zone's ID list independently, concatenate and trim to slot count. Deal near to far, west first. Every species appears at least twice per cycle. Each slot's marginal chances are 25%, 25%, ⅓, ⅓ and 50% per eligible species respectively by zone. No rarity mixing. Pulse the rim at 5 s. A picked disc stays empty until refresh. A flood passes over stock harmlessly.
- **Grab** on a fresh interact press within 1.80 m horizontally and 0.65 m vertically of a stocked disc. Require grounded feet, available capacity and no intervening wall. Nearest wins, then smallest disc ID. Show the exact target's outline, face, tier, coin and current rate. Acquisition is immediate. Apply 0.25 s interaction cooldown. Concurrent claims resolve by rotating priority in §10. Losing the race costs nothing and shows the next free disc. No pickup by walking over one.
- **Home** — cross into your own lot with cargo to light empty pads and show *Place all*. Interact anywhere on the lot to fill the lowest empty numbers in pickup order. At a highlighted empty pad within 1.8 m, start there, then use the lowest others. Overflow goes to the **Credenza**, an unlimited non-earning home cupboard grouped by ID. Always show the split before placement. Crossing the piazza alone never deposits. A swept rider is destroyed and its original disc stays empty.
- **Ownership** — a discovery occurs on first secure deposit, gift receipt or successful trade output, even in the cupboard. A street encounter or lost rider leaves the silhouette intact. Store duplicate counts and distinct acquisition IDs. From the home ledger, move, swap, store, or place owned creatures instantly for free. In a species stack use the oldest eligible copy first. The active card auto-marks the required number of owned copies with a ribbon, preferring stored copies. Selling/trading those needs a second explicit confirmation showing the missing ingredient. Ribbons never block placement.
- **No stranded inventory** — remember discovered faces permanently. Show owned, earning and carried counts separately. Only placed copies earn. Only secured copies can be sold, exchanged or spent. First placement starts credit next simulation interval. Incoming gifts fill an empty pad then the cupboard without interrupting movement. No occupant can be displaced automatically by a gift.

## 4 · Liquidazione and the real market

### Wave clock

Wave n starts at `T = 45 + 48 × (n − 1)` seconds, n starting at 1. At T − 5 freeze the latest **eligible** SOL volatility for this wave, show height and speed, and have Nonna Margin bang her wooden spoon and yell **“LIQUIDAZIONE!”**. Five one-second siren beats, numerals 5 to 1, a red horizon and a refuge arrow precede launch. A market change or outage after the shout cannot move the goalposts.

For each second of the last minute use 61 consecutive, fresh SOL closes ending at the warning sample. Define `rᵢ = ln(Pᵢ / Pᵢ₋₁)` and `RV₆₀ = √Σᵢ₌₁…₆₀ rᵢ²`. No annualisation or sign. Normalise `v = clamp(RV₆₀ / 0.006, 0, 1)`. No complete window means v = 0 for hazard sizing, with no displayed invented market value.

| SOL realised move | v | Height H = 2.10 × (1 + v) m | Speed S = 14 × (1 + 0.5v) m/s | Front reaches arch after launch |
|---|---|---|---|---|
| 0 or baseline hazard | 0 | 2.10 | 14.0 | 18.86 s |
| 0.30% | 0.5 | 3.15 | 17.5 | 15.09 s |
| ≥0.60% | 1 | 4.20 | 21.0 | 12.57 s |

- A continuous wall of red wax with wicks advances from d = 264 toward home. For d ≥ 0 the danger interval is `[T + (264 − d)/S, T + (264 − d)/S + 2.50 s)`. Clip to the street. Check swept movement across the band each tick, including runners heading toward it. Safe if foot y ≥ H at contact or already at d < 0. Jumping from flat ground cannot clear even the smallest wave. Stepping off a roof into the tail still loses. The last 0.5 s of foam remains dangerous until the shield reads **Clear**. Never use decorative spray as a hitbox.
- **Swept** — atomically erase all riders, record IDs for the report, cancel holds, disable control for 1.20 s and return to the home mark facing out. Keep cash, pads, book, upgrades and score. No floor loot or second hit from the same wave. Autopilot replans after recovery. **Saved** — record a save only on first surviving contact outside, payable when the wave ends if never swept. Count protected cargo at first contact. **Home** — stayed clear of the band, no survival farming.
- End at trailing edge past d = 0, award once, show results for 3 s without stealing input. In play, show local time to arrival or local clear countdown, then mark the receding band behind anyone already clear. The outgoing end can be dry while the arch still floods.

### Oracle contract

Read the 12 accounts in exactly the order and spelling of the table in [BRIEF.md](BRIEF.md), SOL, BTC, ETH, BONK, WIF, PENGU, JUP, DOGE, PEPE, HYPE, FARTCOIN, USELESS. Maintain one immutable account manifest in `src/market/` copied from that table. All SOL characters share one feed, likewise BTC and ETH. Only the browser oracle adapter touches the network.

1. While the town is active, issue one batched JSON-RPC POST per wall-clock second, `getMultipleAccounts`, all addresses and `{"encoding":"base64"}`, to `https://devnet-tee.magicblock.app`. Timeout 900 ms. On failure use `https://mainnet-tee.magicblock.app` on the next beat. Alternate on continued failure. Stay on healthy fallback for 30 s, then probe primary in place of one poll. Ignore late responses by sequence. Never block Play or a tick on I/O.
2. Require the matching result index, base64 data, 144 decoded bytes. Skip discriminator bytes 0–7 and authority 8–39. Tag at 40 is 0 for Partial with an extra signature-count byte, 1 for Full without it. Reject other tags. Feed ID starts at F = 42 or 41 respectively and spans 32 bytes. From F+32 read signed i64 price, unsigned u64 confidence at F+40, signed i32 exponent at F+48 and signed i64 publish time at F+52, little-endian. Ignore trailing padding. Use integer mantissas. **Price = raw × 10^(−exponent)**. SOL 5534500112 / 10⁸ = 55.34500112, BONK 19054 / 10¹⁰ = 0.0000019054. Preserve precision before display rounding.
3. Reject missing accounts, nonpositive price, exponent outside 0–18, older-than-3-s or more-than-2-s-future publish times against receipt UTC, and backwards publish times within a feed. A repeated fresh publication is still a genuine observation. Keep the last accepted observation for each successful one-second poll slot. Never backfill, interpolate, use a random walk or display cached quotes as live. A missed or invalid slot breaks that feed's continuous window. Clear windows on suspend, endpoint change or page restore.
4. **Unavailable** on a failed batch or no successful response for 3 s. Immediately set all moods to ×1, blank stale values to em dashes and show **“Mercato chiuso: live prices unavailable, retrying”**. Isolated bad accounts get the same treatment per affected coin plus its symbol on the banner. Keep other valid feeds live. New valid samples restore prices immediately. Show *Building 60 s history* and ×1 for each incomplete window. The first valid minute can affect income and the next unfrozen wave. No price history in the save is authoritative.
5. For each complete window use `Δ = 100 × (Pnow / P60sAgo − 1)` in percent. Compare unrounded integer ratios. **Pumping** above +0.20% pays ×1.5 with a dance and green sparks. **Flat** from −0.20% through +0.20% inclusive pays ×1. **Dumping** below −0.20% pays ×0.7 with a sulk and tiny personal rain cloud. Clamp final mood to [0.5, 2.0]. Re-evaluate once per accepted second. No stacking. Change reaction only on a state transition.
6. Supply game rules with tick-stamped validated decimal observations and availability, never asynchronous callbacks. Quantise v to nearest 0.0001 before locking the wave. Store this integer decision in the replay with the observations. Display a sign, arrow, 2-decimal percent and full precision on inspect. Ticker prices use USD with grouping, 2 decimals for ≥1 and 4 significant digits for smaller amounts. Never round a positive quote to zero. Game currency always uses a stamped **L** for lire, never a dollar sign.

## 5 · Lire, recipes and bragging rights

### What pays

Start at L 0, rebirth count R = 0, Speed 0, Carry 1 and three open pads. Placed copies each earn **1 L/s × rarity factor × 1.5ᴿ × mood**. Sum before rounding. Pay continuously in active simulation time, including time spent standing still or browsing a menu. Pop coins once per second. They are receipts, never pickups. No cap or interest. Display whole spendable lire rounded down, plus total rate to two decimals. Retain fractions on every purchase and save. Only a rebirth clears the remainder.

| Tier, stars and badge | Factor | Dump / flat / pump L/s at R = 0 | Fixed Il Banco sale per copy | Delivery points per copy |
|---|---:|---:|---:|---:|
| Comune ★ · grey-green #839E87 | 1 | 0.7 / 1 / 1.5 | 12 | 20 |
| Raro ★★ · sky blue #60BFF5 | 3 | 2.1 / 3 / 4.5 | 36 | 45 |
| Epico ★★★ · violet #A574F5 | 7 | 4.9 / 7 / 10.5 | 84 | 95 |
| Leggendario ★★★★ · gold #F4BC36 | 15 | 10.5 / 15 / 22.5 | 180 | 190 |
| Mitico ★★★★★ · rainbow rim, red #F43745 | 32 | 22.4 / 32 / 48 | 384 | 400 |

**Il Banco.** Within 2.2 m of the counter, browse all secured copies with pad/cupboard badges and projected rate loss. Sell one at the listed price, independent of mood or R. No sell-all. Exchange exactly three different instances of one tier, duplicates allowed, for exactly one from the next tier, no fee and 100% success. Comune → 05–08 at 25% each, Raro → 09–11 at ⅓ each, Epico → 12–14 at ⅓ each, Leggendario → 15–16 at 50% each. Mitico is sell-only. No trade down or direct purchase. Explain the cost in lost production before confirming. Removed earners stop immediately. Fill the lowest empty pad with the output, else store it. Commit inputs and result together before a skippable 1.5 s three-reel flourish. Show the actual result once, no near-miss tease, reroll or second charge on reload.

**Regalo di Nonna.** Automatic first parcel per new profile at t = 0, then a free gift every 300 active seconds across sessions and rebirths. First parcel odds in tier order are **80 / 20 / 0 / 0 / 0%**. Recurring odds are **52 / 28 / 14 / 5 / 1%**. Roll tier on 100 equal tickets, then uniformly within tier. Display the odds and countdown. No streak modifiers. A receipt persists in the ledger until seen. Gifts can be ingredients immediately. Seven bots receive independent rolls on the same cadence.

### Upgrades and reset

Buy one step at a time on your own lot. Display cost, before/after and remaining balance. No refunds, credit or timed boosts. Prices are fixed in lire. Only pad capacity is rebuilt after each rebirth.

| Track | Exact successive costs | Effect |
|---|---|---|
| Speed 0 → 6 | 90, 240, 600, 1,450, 3,500, 8,400 | +0.7 m/s per rank. 7.0, 7.7, 8.4, 9.1, 9.8, 10.5, 11.2. Permanent |
| Carry 1 → 3 | 750, 4,500 | One extra rider per step. Permanent |
| Base pads 3 → 8 | 180, 540, 1,620, 4,860, 14,580 | One earning socket per step. Price to add pad k is 180 × 3^(k−4) |

**Rebirth card.** At home, empty-handed, own each indicated copy simultaneously and have at least the listed spendable balance. Book entries alone do not count. Names below use the IDs in §8, with ×2 meaning two actual copies. Show portraits and full names in play. One recipe in order, no substitutes.

| Rebirth | Lire required | Secured ingredients | New multiplier, displayed |
|---:|---:|---|---:|
| 1 | 16,000 | 01 Pumpino, 05 Pinguino, 09 Gassolino | ×1.50 |
| 2 | 39,000 | 02 Bonkarello, 06 Mozzarellone, 10 Polpo, 12 Hodlino | ×2.25 |
| 3 | 81,000 | 03 Cappellone, 07 Peperone, 11 Giovanni, 13 Lambo | ×3.38 |
| 4 | 155,500 | 04 Pernacchio, 08 Inutilino, 09 Gassolino, 14 Nonno | ×5.06 |
| 5 | 283,500 | 10 Polpo, 11 Giovanni, 12 Hodlino, 15 Il Rugatore | ×7.59 |
| 6 | 501,000 | 05 Pinguino ×2, 13 Lambo, 14 Nonno, 16 Re Liquidatore | ×11.39 |
| 7 | 865,500 | 09 Gassolino ×2, 10 Polpo ×2, 15 Il Rugatore, 16 Re Liquidatore | ×17.09 |
| 8 | 1,469,500 | 12 Hodlino ×2, 13 Lambo ×2, 14 Nonno, 15 Il Rugatore | ×25.63 |
| 9 | 2,460,500 | 11 Giovanni ×2, 14 Nonno ×2, 15 Il Rugatore, 16 Re Liquidatore ×2 | ×38.44 |
| 10 | 4,075,000 | 12 Hodlino, 13 Lambo, 14 Nonno, 15 Il Rugatore ×2, 16 Re Liquidatore ×2 | ×57.67 |

Hold **Rebirth** for 1 s after seeing the itemised reset summary. Release, leave the lot or lose focus to cancel. Revalidate at commit. Clear **all** cash, all secured copies including cupboard surplus, and pad openings above three. Keep Speed, Carry, score, skin, discoveries, gift clock and world state. Increment R and calculate the exact multiplier as `3ᴿ / 2ᴿ`. Nonna shouts **“Mangia!”** and points at the first lit Verde disc. No extra starter gift, no wave reset. Even at zero income a runner can always fetch a free creature. At R = 10 replace the button with **Famiglia completa**, a replayable ten-stamp card and a next-missing-discovery pin.

### Economy check for the first rebirth

Neutral reference route, first gift Comune, no sales, no paid skips, no requirement for a specific gift, vault visit or favourable quote. Pick 01, 05 and 09 on their first relevant outings and keep them in the cupboard when replacing. Later gifts stay stored for this deliberately conservative calculation. Each timestamp is active seconds after Play. Between rows, previous rate × elapsed time gives additional gross lire.

| t | Action on return | Pad factors after action | L/s | Gross L | Cumulative spend L |
|---:|---|---|---:|---:|---:|
| 0 | First parcel | 1 | 1 | 0 | 0 |
| 15 | Bring in 01 | 1,1 | 2 | 15 | 0 |
| 45 | Place 05 | 1,1,3 | 5 | 75 | 0 |
| 90 | Buy Speed 1 and pad 4, add another Raro | 1,1,3,3 | 8 | 300 | 270 |
| 145 | Replace a Comune with 09 | 1,7,3,3 | 14 | 740 | 270 |
| 200 | Buy pad 5 and Speed 2, add Epico | 1,7,3,3,7 | 21 | 1,510 | 1,050 |
| 255 | Buy Carry 2, replace one Raro with Epico | 1,7,7,3,7 | 25 | 2,665 | 1,800 |
| 310 | Replace the other Raro with Leggendario | 1,7,7,15,7 | 37 | 4,040 | 1,800 |
| 380 | Replace Epico with Leggendario | 1,15,7,15,7 | 45 | 6,630 | 1,800 |
| 450 | Replace Comune with Leggendario | 15,15,7,15,7 | 59 | 9,780 | 1,800 |
| 520 | Replace Epico with Leggendario | 15,15,15,15,7 | 67 | 13,910 | 1,800 |

At 520 s the balance is L 12,110. Another 3,890 / 67 = 58.06 s puts the card at **9 min 38 s**, before the confirmation hold. A missed late delivery delaying the last increase by 60 s costs L 480, about 7 more seconds if earlier earners remain placed. An extra 60 s spent learning before any income shifts the whole route to about 10 min 38 s. These are pacing estimates, not playtest results. Validate the median across fresh players, including ingredient search and menu time. A skilled two-rider route or early Mitico can beat the target.

### Score and sessions

Session score starts at zero on entering the town from title. Lifetime points are the sum of awarded points across sessions, including the current one. All eight follow the same awards. Use integer points.

| Successful action | Points and guard |
|---|---|
| Street grab | +5 once per unique stock instance, kept even on loss |
| Secure a street rider | +20 / 45 / 95 / 190 / 400 by tier, including overflow. Never on rearrangement |
| First discovery | +100 once per ID per profile from any secure source. +1,000 once for all 16 |
| Trigger a gate opening | +20 to the triggering runner, at most once per market cycle |
| Survive contact | +35 plus 15 per rider protected at first contact, once on clear |
| Sell / trade / gift | +10 per sold copy, +60 per completed trade, +15 per parcel |
| Buy Speed / Carry / pad | +30 / 75 / 50 per purchased step |
| Earn on pads | +1 per 100 whole cumulative L of passive production. Carry remainder across rebirths. Sales excluded |
| Rebirth | +1,000 × new R, once per recipe |
| Travel, jumps, menus, cosmetic changes, automation, repeated inputs, failures, being swept or staying in town | 0. No point deductions |

**Base wardrobe.** Sun-bleached stucco at 0 lifetime points, Carrara marble at 500, terracotta at 1,500, neon pizzeria at 4,000, gold vault at 10,000. Preview, then equip at home. Surfaces, awnings, coins and lintels change. Geometry, stats and collision stay identical. Persistent, no purchases or random locks.

**Standings.** In-match ranks by session points descending, secured street copies descending, then lower seat ID. All-time local ranks the best 50 completed human sessions on this browser, one entry per session ID, ties by more deliveries then earlier completion sequence. Show fixed local alias *Tu*, session duration, points, deliveries, highest R reached, date and Auto badge if ever used. The live attempt appears separately as a projected place. Return to title banks a session with at least one scored action and starts a new match next Play, retaining permanent and current economic progress for all seats. A reload resumes the exact unfinished session. Do not duplicate a score on refresh. No reset of town clocks, runner positions or rivals by visiting the title.

## 6 · Seven neighbours with bad financial advice

### Shared runner brain

Bots move through the real world. Same speed, wallets, pickups, door, collision, score, waves, gifts, stock and loss rules. No teleport except recovery. Decide every 0.20 s with seat offsets of two ticks. Stagger initial exits by 0.35 s × seat ID. Perceive public stock, the launch clock, announced H and S, gate state and visible runners. Before the warning, plan against S = 21 and H = 4.20. No access to future draws or market samples.

- Plan shortest horizontal paths on a graph of home marks, arch centre, pads, stair feet, deck centres, plate centres, threshold and Banco. Connect unobstructed same-floor sight lines and explicit stair/door links. Account for the plate hold, opening delay and cooldown, use predicted loaded speed after pickups, add 0.25 s per stop. Replan at empty targets, refresh, door state changes, load changes and shouts. Ties prefer lower pad ID. A bot never reserves stock.
- For each threatened path, compare the time to reach a dry deck or piazza against the earliest moving-front intersection along that route. **Margin** is seconds left after reaching safety. For the next pickup include the detour and subsequent escape. A bot rejects a plan below its minimum margin and climbs immediately, except the explicit gambles below. Wait for the actual tail plus 0.25 s, then resume. When caught, show its lost stack popping free, send it home for the same 1.20 s and choose a fresh target. Never fake a wipe.
- Normal priority is missing current ingredients in the bot's allowed zones, then its personality target. Fill unused capacity if the extra stop costs ≤4 s and passes the risk test, else return. If depleted, try the next nearer allowed block, then home until refresh. Deposit at home, rank secured copies by actual rate, then rarity, then ID. Fill the best open pads. Keep recipe copies. Spend on the first affordable entry in the repeating list Speed, pad, Carry, skipping capped steps. Stop buying at 70% of card balance, rebirth when eligible. Once per 60 s, visit Banco if the personality specifies a transaction and no recipe copy is needed for it. With no eligible surplus skip the visit. Bots without special rules trade the lowest available surplus triple. At R10 resume spending.
- Show nameplate and score at ≤24 m, face and cargo at ≤40 m. One nearby speech bubble at a time, 2 s each, global 8 s chatter cooldown, none during a warning. At home allow 0.8 s to perform the signature gesture. A returning runner can wave back in stride. A proud parade of wet losers is the piazza's wave report.

| Rival | Route, risk and how they fare | In the piazza |
|---|---|---|
| **Zio Leverage** | Always targets the deepest stocked vault disc, then farthest Rossa if the room is empty. Margin −1.5 s. Finishes a plate hold and takes one last grab within 5 m even on a shout. Often swept at the grate | Gold open collar. Counts empty hands after a wipe. “Ancora uno!” |
| **Signora Stablecoin** | Verde only, nearest available. Margin +5 s. Hard rule to leave the street at T−8 and wait in town until the arch clears. Even the farthest Verde point is within 62 m of safety with ≥17.7 s before first possible contact there. Never dies. Sells one cheapest surplus | Mint visor. Neatly aligns coins with her purse. “Con calma.” |
| **Il Bagholder** | Nearest unowned ID through Arancione, then maximises stack size. Margin +0.25 s. Waits up to 3 s for refresh if one slot is free, interruptible only on the next decision. Short margins and a heavy third rider can cost him the lot. Never sells or trades | Overstuffed satchel. Hugs the cupboard. “Tengo tutto!” |
| **Cugino Copytrader** | Follows the highest-scoring other runner's trail with 1.0 s delay. Targets the closest free pad in that runner's block. If leader stays home 4 s, use Gialla. Margin +0.5 s calculated on the delayed trail, so a copied last-second dash can fail | Mirrored shades. Repeats the leader's last emote one beat late. “Uguale!” |
| **Dottor Diamante** | Rossa first, chooses Hodlino over all others. Uses Arancione when depleted. Margin +2.0 s. Shelters early, but can get cut off if a shared opening closes. Trades surplus Epici first | Diamond cufflinks. Polishes a fork lance. “Certificato!” |
| **Bella Airdrop** | Nearest undiscovered through Arancione, then missing recipe ID anywhere. Heads home 12 s before a gift. Margin +1.25 s, reduced to −0.5 s for a final missing face. Loses the occasional collector's gamble | Ribbon braids. Throws paper petals for a new face. “Per me?” |
| **Lo Shortino** | Hunts highest-tier dumping coin through Rossa, else nearest Epico. Heads outward behind a passing tail. Margin +0.75 s. At an announced pump reverses once per wave for a Raro within 6 m even if below margin, risking the tail. Sells one highest-tier unneeded copy | Red braces. Draws a downward line in the air. “Lo sapevo!” |

**Autopilot.** A visible toggle, off by default. Adopt a carried stack, use +2.0 s margin and the shared graph. Prioritise the nearest missing ingredient, then highest flat factor per estimated round-trip second among available discs. Take a second or third within 4 s, return, deposit and wait 0.5 s. If empty, wait at home for refresh. May use the door, shelter and place, never sell, swap out an earner, spend, trade, confirm or rebirth. Show destination and **Auto · touch to steer**. Any deliberate keyboard, pointer-down, touch, gamepad button or stick beyond dead zone cancels before applying that input, including opening a panel. The enabling press itself is exempt. Cancel also on focus loss. Score normally.

## 7 · Screens, controls and legibility

The interface looks like a market receipt pinned to striped canvas. Warm paper #FFF2D7, espresso ink #291B26, ocean blue #155782 for action, vermilion #B52625 for danger. Heavy rounded system sans for headers, tabular system digits for clocks and prices, hand-cut lettering only for the wordmark. Aim for ≥4.5:1 text contrast. Pair every colour with words, shape or motion. English instructions, Italian names and exact bilingual lines from the cast. Externalise strings, number formatting and input glyphs. No hover-only detail.

**Desktop reference 1440 × 900 CSS px**, 24 px gutters, 16 px body, 24 px panel headings, 32 px numbers. **Portrait reference 390 × 844**, all distances measured inside safe-area insets, 12 px gutters, 15 px body, 13 px minimum auxiliary text, 22 px headings, 26 px numbers. Minimum target 44 × 44 px with 8 px gaps on touch. Down to 320 px or under 700 px tall, keep controls and hazard text, collapse goal to a pin and minimise the ticker to one tappable quote. At 768 px and up use desktop panels. Short landscape uses a compact top strip, controls at bottom corners and a scrolling side sheet. No forced rotation.

### Controls

| Intent | Desktop | Phone | Standard gamepad |
|---|---|---|---|
| Move / look | Physical WASD or arrows / drag empty world with primary button | Floating stick anchored at first touch in lower-left region, radius 52 px / drag unoccupied right half | Left / right stick |
| Jump / interact | Space / E | 60 px Jump / 74 px contextual hand | South / west |
| Recenter / Auto | Q / T or HUD | Compass / Auto chip | Right stick click / left stick click |
| Ledger and upgrades / card | U / R | Home / stamped card | D-pad up / right |
| Book / scores | C / Tab | Book / rank | D-pad left / down |
| Market / menu | M / Escape | Ticker / ≡ | View / Menu |
| Navigate, change tab, confirm, back | Arrows or Tab, brackets, Enter, Escape | Tap, swipe list, tap labelled buttons, close chevron | D-pad, shoulders, south, east |

Remap gameplay keys and controller buttons with conflict swap in Settings. In menus Tab moves focus. Suppress browser shortcuts only for bound gameplay inputs with game focus. Context priority is **Place all → Grab → Banco → ledger post → standings → inspect own pad**. Plates operate with feet. While a sheet is open, consume movement and isolate focus. Close restores focus, with a fresh press required for held actions. Capture each pointer separately until release or cancellation. A thumb sliding across another control never fires it. Support running, looking and jumping or grabbing together.

### Screen inventory

| Surface | Desktop | 390 px phone |
|---|---|---|
| Title / return | Animated in-engine arch view, wordmark upper left, Nonna peering over it. One primary **Gioca!** or **Resume**, next ingredient and last rate, How to play, Settings, practice label and sound state. No account gate | Wordmark at top, framed runner at centre, 366 × 60 Play above two links and practice line. Keep Play enabled during oracle startup |
| How to play | Three illustrated panels using frozen in-engine poses. **Grab** a face, **Climb** above the red line, **Place** at home. Show controls, five-second warning, pad income, gift clock, recipes and Auto. Play/Back always visible | One step per page, 1/3 progress, Next and Skip to play. Final page links Controls. From play, Back returns to town. New players get in-world hints without being forced through this screen |
| Main HUD | Upper left wallet, L/s, R and multiplier. Centre wave clock over refresh clock and five-segment depth ruler with home, you and front. Right rank/8, points, gift, settings. Left pinned ingredient with zone and distance. Right Auto and menu rail. Bottom centre cargo slots, verb and ticker. Practice label lower left | See measured layout below. Show the same decisions with one pinned goal, a combined rank/points target and single quote. Expand detail by tap |
| Mercato | Bottom strip shows four quote cells, advance one every 3 s. Open panel lists 12 rows with face group, symbol, USD, 60 s %, state, multiplier and freshness. SOL row also shows RV and next hazard estimate | One 366 px swipeable cell, automatic 3 s advance. Tap for scrolling list, 56 px rows. Cycle grouped faces on shared coins every 1 s. Never hide a negative sign by truncation |
| Offline / warming | Amber strip directly under clocks with exact unavailable message in §4, affected symbols when partial, automatic retry indicator. Cold start shows history progress n/60 in ticker | Two-line 366 px strip beneath timers, full wording, moves goal down. During siren move it below the hazard cue. Tapping shows affected feeds and age. No blocking dialog |
| Il Banco | 760 px counter with Sell and 3→1 tabs, sortable tier/ID inventory, three sockets, rate delta, exact sale amount or all possible outputs and odds, confirm, Back. Reveal folds into receipt | Full-height sheet. Two sticky tabs, three 64 px sockets, two-column inventory and sticky quote/confirm footer. Tap selected copy to remove. State “Need 2 more Raro” or “Mitico is the highest tier” |
| Home, Credenza, upgrades and skins | 780 px ledger with 2 × 4 board, cupboard counts, pad rates, Place/Swap/Store. Upgrade tab shows three tracks, rank, next effect and cost. Skin tab previews five finishes, lifetime bar and Equip | Full sheet, 4 × 2 board above scroll list. Select source then socket, no dragging required. Three stacked purchase rows. Skin carousel with threshold and explicit Equip. Out of lot shows distance home and disables writes |
| Rebirth | 600 px recipe paper with L progress, named portraits, owned/required counts, zone pin, next multiplier, exact losses and keeps, 1 s hold. Show deficits in words | One column, two portraits per row, sticky cost and hold footer. Second view summarises irreversible losses before hold. Pin swaps current goal. Completed recipes get a tomato stamp |
| Collezione | 4 × 4 index, 16 progress count, tier filters and selected rotating model. Undiscovered page shows silhouette, tier, zone, question marks and pin. Found page shows name, coin, catchphrase, replay voice, reactions, current rate and copy counts | Three columns of 104 px tiles, detail opens over grid. Swipe or use previous/next buttons, close restores scroll and selected face. No 17th tile for Nonna |
| Leaderboard | Match tab with eight rows, seat colours, names, score, deliveries, rebirth and active/sheltered/swept icons. Local tab with top 50 and personal projection. Explain ties | Sticky tabs, rank/name/points rows, tap for details, pin your row when offscreen. Empty local tab says “Finish a session to post a score here” |
| Settings / session | Master, music, effects, voice 0–100 sliders, captions, reduce motion, shake, flashes, contrast, text scale 100/125/150%, invert Y, look sensitivity 0.5–2×, bindings, graphics Auto/High/Low, How to play, Resume, Return to title with score preview | Full sheet in sections, mirrored stick toggle and touch button size 100/115%. Restore defaults per section. Keep status and Resume visible. No destructive profile reset in this build |
| Regalo / discovery / unlock | Parcel badge shows countdown and odds, 2.4 s receipt names result, tier, destination and New flag. Book/wardrobe badges stay until seen | One nonblocking toast below goal. Tap gift for odds, latest receipt and destination. Queue behind warnings. No unclaimed reward left in the street |
| Warning / gate | 5 s cut-in above centre, caption, H, local ETA, refuge arrow and safe crest. Gate plate ring and open clock in world. On a deck show **Stay until clear** | Replace goal with big numeral and direction/distance, shield and local ETA. Small Nonna inset. Gate countdown projects above the opening away from Jump. Never take the camera |
| Wave result / recovery | Immediate loss strip with rider faces crossed out and home countdown. At wave end show **Salvo!**, **A casa** or **Liquidato!**, kept/lost faces, points gained, survivors and next warning. Last report remains in scores | 3 s compact receipt, tap to expand last report. Keep steering active throughout except the 1.20 s sweep. No dismissal required |
| Pause, load and error | On blur, hidden tab, lost controller in use or lost WebGL context freeze the town, clear input and mute. Show Resume or Restoring. Failed save shows persistent “Progress not saved on this device” and Retry. Graphics failure offers Retry low quality | Same sheet with large Resume, gesture reopens audio. On interrupted load keep last valid save. During world preparation show wordmark and progress, no fake market ticker |

**Phone placement.** Top y = 0–44 holds wallet/rate (146 px), R/multiplier (72), rank/score (80) and menu (44), with three 8 px gaps. y = 48–104 holds wave and refresh clocks side by side and the depth ruler. y = 108–152 holds the ticker. Next row holds goal, gift and Auto, shifted down by 48 px if offline. Centre stays clear for the runner. Bottom-left stick defaults to (88, height−136), bottom-right hand to (338, height−142) and Jump to (261, height−95). Put three carry portraits at centre, height−214. Bottom 64 px holds Home, Card, Book and compass with the practice label below. Layout mirrors controls for left-handed use. With expanded text, move secondary stats into their detail panels and let sheets scroll vertically. Never shrink touch targets.

**Time and interruption.** The world runs under in-town menus. Opening a panel while exposed shows a live hazard strip. Close nonessential panels automatically at the shout if in the street. During the warning or active band, a new street panel is read-only and collapses to a chip immediately if local contact is within 5 s. Dismiss on sweep. In the safe piazza keep transactions open and display a compact warning. Title, actual suspension and restore freeze simulation, income, gift and stock clocks. There are no offline catch-up payments. Resume clears inputs and starts fresh quote history. A present, idle player earns normally.

## 8 · Motion, cast and sound

### Action score

Times are real visual seconds. Shake notation is peak CSS pixels / milliseconds at 900 px height, scaled by viewport height up to 1×. Apply damped, zero-mean camera offsets after collision. A dash means intentional silence, no particles or no shake. Text in quotation marks without a speaker is a caption. Feedback begins on the first rendered frame of a successful action. The rules clock never waits for animation.

| Event | Pose and duration | Particles | Shake | Sound and voice |
|---|---|---|---|---|
| Play / respawn | Arch push-in 0.45, runner snaps neckerchief | 6 dust puffs | — | Two accordion notes, “Andiamo!” caption |
| Run / stop / turn | 2.0 m stride cycle, lean 9°, 0.12 heel skid on reversal | 2 dust flecks per foot at speed | — | Alternating sandal taps, cloth flap. No voice |
| Jump / land | 0.08 squash layered over launch, boot tuck, 0.13 rebound | 4 dust up, 7 on land | 1/70 on hard land | Slide whistle up, cork thud down |
| Aim / denied / menu | Outline in 0.08, blocked control nudges 4 px twice, paper unfolds 0.16 | — | — | Wood tick / muted plonk / paper flick. Caption gives reason and remedy |
| Grab / ride | Arc 0.24 to head, 1.12× overshoot. Stack trails turns by 80 ms per layer, ±12° wobble | 8 tier stars | 1/65 | Suction pop, ascending tier note, exact line below |
| Enter zone / refresh | Enamel sign rocks 0.35. Empty discs flip and new faces spring up 0.32 | 4 punched tickets per visible disc | — | Landmark cue / register roll, “Nuovo Mercato!” |
| Plate / open / close | Ring fills 0.60, cogs counter-rotate on slab travel | 6 brass filings on latch | 2/100 | Ratchet, bolt and bass clunk. “Aperto!” |
| Warning / launch | Spoon hits rail, box curtain snaps open. Wicks ignite over 0.35 | 12 sparks at source, crest sprays locally | 2/140 at launch | Five siren beats, **Nonna “LIQUIDAZIONE!”**, rolling wax roar |
| Climb / safe / clear | Feet track stairs, shield locks 0.12, tail unrolls a green check 0.2 | 4 cream glints | — | Two rising glass pings, then relieved breath. “Salvo!” |
| Swept / recover | Slip 0.18, riders tumble into wax, iris to home by 0.85, wring sleeves until 1.20 | 18 red droplets, 4 smoke rings | 6/220 | Bass splash, falling trombone, “Mamma mia!” caption |
| Deposit / store / swap | Riders hop to pads 0.32 each with 0.08 stagger, cupboard lid waves | 10 coins per placed copy, 3 dust stars on store | 1/80 batch | Porcelain clack and cash trill, “A casa!” |
| Income / mood | Coin rises 0.65 each second. Change pose over 0.3, repeat reaction every 3 s | 1 coin per near pad, 5 green glints or 3 raindrops | — | Single pooled soft coin every 2 s near home, up/down reed interval on change |
| Sell / trade | Receipt stamps 0.2. Three reels brake at 0.7, 1.0, 1.3 and reveal at 1.5 | 6 paper slips / 16 stars | 2/90 reveal | Drawer snap / ratchet accelerando, winner's line |
| Upgrade / skin | Speed shoe streak, Carry hat extends or socket flips 0.4. Fabric sweeps base 0.55 | 10 brass nuts or 8 cloth strips | 1/90 | Triple wrench tick / mandolin sweep, “Fatto!” |
| Gift / discovery | Bow unties 0.45, portrait prints 0.3, new stamp tilts 8° | 14 paper petals | 1/80 | Ribbon rip, four-note fanfare, recipient creature's line |
| Rebirth | 1 s seal fill, spoon strikes, plates fold like dominoes over 0.8, arch relights 0.5 | 36 tomato petals and 10 gold stars | 4/180 | Bell chord, **Nonna “Mangia!”**, new multiplier sings up |
| Auto / rank / unlock | Compass needle settles 0.16, score rolls 0.25, bunting opens 0.4 | 6 paper diamonds only on unlock | — | Compass click / tiny snare / bright chord. Label new state |
| Oracle lost / restored | Ticker crossfade 0.2, return to idle poses or resume on eligible sample | — | — | Quiet down/up tick once per transition, exact status text |

Cap at 240 pooled particles on desktop and 96 on phone, culling distant repeats before critical cues. One simultaneous shake envelope, strongest wins. Reduced motion disables shake, zooms, reel spin, streaks, wobble and parallax. Substitute still poses and 0.12 s dissolves. Flashes off replaces spark blooms with solid stars. No full-screen strobe. Follow system reduced-motion preference initially.

### Cast production sheet and voice direction

IDs are stable across saves, recipes, models and audio. Rarity follows the block table. Each row specifies the shape that must read at 48 px, the two market poses in pump / dump order, the **literal** bubble and book line, and the vocal performance. Pitch offsets are semitones relative to an original human syllable take. No real-person impressions.

| ID · name · coin | Hero construction and reaction pair | Exact line | Performance |
|---|---|---|---|
| 01 Pumpino Pomodorino · SOL | Lobed red tomato, leaf quiff, two chrome lathed rocket boots. Hover on jets / sputter and sit | “Solo su! Solo su!” | +5, two identical rising calls, second faster |
| 02 Bonkarello · BONK | Tapered grissino club, googly eyes, tiny chef toque. Bonk air / bend like soft bread | “BONK la bolla!” | −3, chesty attack on BONK, bounce on both Ls |
| 03 Cappellone Senzacane · WIF | Pink ribbed knit beanie, two stub legs, empty inside. Spin / pull cuff over eyes | “Dov'è il cane?!” | +7, alarmed breath, pitch curls up on cane |
| 04 Pernacchio · FARTCOIN | Inflated green cushion with nozzle and curled moustache. Puff proudly / collapse squeaking | “Prrrrofitto!” | −2, lip trill for 0.32 s then leap up a fifth |
| 05 Pinguino Gelatino · PENGU | Three penguin gelato scoops on waffle cone. Sprinkle burst / melt down cone | “Freddo come il mercato” | +3, shiver the first vowel, deadpan finish |
| 06 Mozzarellone Bau · DOGE | Mozzarella puppy ball with folded cheese ears. Stretch tall / spread into puddle | “Bau bau, to the moon-a!” | +6, two clipped barks, long gliding moon |
| 07 Peperone Saltarello · PEPE | Lobed red bell pepper in tiny dark glasses. Hop and steam / glasses slide off | “Piccante!” | +4, short pickup, explosive middle syllable |
| 08 Inutilino · USELESS | Proud silver spoon with pierced bowl. Bow / leak soup through holes | “Non servo a niente. Compra!” | −4, sigh, 0.22 s silence, sudden sales shout |
| 09 Gassolino Etereo · ETH | Ghostly glowing spaghetti tubes from a vintage gas can. Swirl bright / knot together | “Le gas fee, mamma mia!” | +2, airy octave double at −16 dB, flutter on mia |
| 10 Polpo Iperliquido · HYPE | Barista octopus, eight articulated arms and demitasses. Pour faster / spill all eight | “Leva cinquanta, un caffè!” | −1, rapid patter, stop sharply on è |
| 11 Giovanni Giove · JUP | Cannolo planet with ricotta rings and tiny astronaut. Rings spin / wobble loose | “Swap-a-cannolo!” | +1, syncopated, short filtered echo on lo |
| 12 Hodlino Diamantino · BTC | Meatball knight, faceted diamond armour, shield and fork lance. Sparkle / brace motionless | “Mai vendere!” | −6, long first vowel then two firm beats |
| 13 Lambo Lasagnino · SOL | Layered lasagna supercar, meatball wheels, basil spoiler. Rev and drift / stall smoking | “Vroom vroom, gm!” | −2, two accelerating trills, bright “gee-em” |
| 14 Nonno Balena · BTC | Old whale, three-piece suit, hat and tiny espresso. Tip hat / smirk and buy dip | “Compro il tuo panico.” | −5, unhurried low murmur with a sip |
| 15 Il Rugatore · SOL | Flying Persian rug with sly face, curled moustache and tassels. Loop / roll up and hide | “Arrivederci, liquidità!” | +3, lilting farewell, pitch falls away on final à |
| 16 Re Liquidatore · ETH | Molten red candlestick king with pizza-cutter sceptre. Stretch and drip gold / cool to black wax | “Tutti liquidati!” | −7, regal downbeats, quiet unison double |

**Nonna Margin** is the tiny furious host in a black shawl, never a collectible. Give her a hooked wooden spoon silhouette and an enormous preparatory inhale. Use original performed syllables at +1 semitone. Stretch the ZIO of “LIQUIDAZIONE!” across the first siren beat and bark “Mangia!” in two beats. Keep her brighter and closer than any rider.

### Original WebAudio score

- **“Cinque secondi”**, 120 BPM, 4/4, 16 bars = 32 s, D minor. Chords, one bar each, Dm · Gm · A7 · Dm / F · C · Gm · A7 / Dm · B♭ · Gm · Dm / B♭ · Gm · A7 · Dm. Original two-bar accordion hook in eighths, **D5 F5 A5 rest G5 F5 E5 C♯5 / D5 rest A4 D5 F5 E5 D5 rest**. Bars 3–4 answer on chord tones, bars 5–8 drop the lead for plucked replies, bars 9–12 repeat the hook with octave grace notes, bars 13–16 thin to bass and a spoon pickup. Resolve the seam on D. No commercial melodies, samples or existing recordings.
- Synthesize the accordion with two band-limited saw reeds detuned ±6 cents, triangle subvoice, low-pass 2.4 kHz, 24 ms attack, 110 ms release and 5.2 Hz gentle bellows modulation. Offbeat chord chops. Plucks use a short filtered noise delay. Trap kick sine 145→48 Hz over 75 ms on beats 1, 2-and and 4-and, snare noise plus 185 Hz body on 3, high-passed hats on eighths with 56% swing and sixteenth rolls every fourth bar. Tuned sine 808 follows roots, 70 ms glide into bar 1.
- Start or unlock AudioContext on Play. Schedule with audio time 100 ms ahead, refill every 25 ms. Crossfade an extra hats stem by depth over 0.5 s. Drop bass and duck music 9 dB during warnings, restore over 0.45 s after launch. SFX library is the action table plus fountain, bells, ovens, gulls, opera vowel, soft piazza chatter and cupboard squeak. Synthesize with envelopes, filtered noise, pitched oscillators and short delays. Place world cues in stereo within 24 m. Warning and local confirmations remain centred.
- Master/music/effects/voice defaults 80/55/75/85%. Master compressor with −1 dB peak ceiling. At most 16 concurrent effect voices on desktop, 10 on phone. Coalesce coin and footstep events. Priority Nonna → local creature → nearby rival. One speaking line at a time. Cut lower priority with 40 ms fade. Do not let a skipped reveal cut off a warning.
- Assemble short original human syllable clips with WebAudio buffer playback rate `2^(semitones/12)` and 12 ms crossfades. If a performance is missing use its exact caption and a two-note character chirp. No browser speech synthesis. Show the full bubble on grab for 2.4 s, replay on portrait tap and rotate one rider quip every 18 s while travelling. Minimum 6 s between incidental lines. Captions default on, remain available when muted, and critical warning words are permanent HUD information.

## 9 · Art direction and production plan

**Style formula.** Sun-bleached Italian market diorama, chunky glossy toy silhouettes, oversized expressive eyes, tactile food textures, soft bevels, warm directional light, cool blue fill, bold hand-painted signs and a single absurd detail readable at 48 px.

From the arch the street should read as a rising sequence of rooflines, with the campanile breaking the left skyline and the vault's keyhole framing the vanishing point. Keep the lane pale and quiet, the rarest faces saturated and the wave unambiguously hotter than the floor. Cocoa contact shadows, pale stone and striped awnings unify the blocks. Reserve molten red emissive motion for the hazard and Re Liquidatore. A gold safety stripe, solid shield and stair arrows must survive grayscale. Never copy another game's map, interface, character or art. No real logos, meme characters or likenesses. PEPE is represented only by the pepper. The lasagna car has its own exaggerated pasta shape, no real marque.

### Making the toys in Three.js

1. **Block out the contour.** Model in local metres with bottom pivot at zero, face toward local +Z. Fit a typical pad creature into a 1.20 m cube, up to 1.55 m across for whale, rug and car. Compose one large readable shape, one secondary gag and two dominant eyes. Eyes 18–24% of head width each, ivory shells, inset pupils and a fixed highlight. Test black silhouettes and the actual lit face at 48 × 48 before any surface detailing.
2. **Build reusable shapes.** Squashed spheres, capsules, cones, rounded boxes and low-segment tori make the bulk. Revolve 8–12 point profiles with 16–24 segments for boots, cups, scoops, cannon-like cannolo shell and crown wax. Extrude closed 2D outlines 0.04–0.14 m with two bevel steps for leaves, pasta layers, glasses, fork tines, shawl and armour. Use real contour holes for the spoon. Use short tapered tube splines for moustaches, tentacles and spaghetti. A segmented curved strip with five bone pivots rolls the rug. No flat character cards in the playable space.
3. **Finish and pose.** Vertex colours plus shared physically based material families. Food roughness 0.32, enamel 0.23, cloth 0.65, metal 0.20 with metalness 0.8. Fake diamond refractions with flat facets and rim tint. One hemisphere fill and one warm sun, small generated reflection environment, instanced contact blobs. No expensive transmission. Merge rigid parts per material and pivot. Animate root, eyes, accessory and appendage pivots with local curves. Flat idle breath ±3% over 1.8 s, blink 0.11 s every 2.8–5 s with cosmetic phase. Pump adds 0.20 m bounce, dump lowers root 0.12 m, then apply the species-specific pose in §8. No pose affects simulation bounds.
4. **Match the next art pass.** For every cast ID compare front, three-quarter and silhouette views with the future approved art. Lock proportions, colour swatches, signature prop and eye spacing before refining small detail. Use the same model for pad, ride, book and ticker portrait. Bake tiny portrait thumbnails from the model at load or on demand. The design needs no generated image to run its rules.
5. **Stage the flood.** Instance a two-row irregular wall of extruded wax candles across the entire width with bright wicks, darker trailing wax and a clean continuous leading skirt. Keep the solid crest exactly at H. Offset flame tips only. The tail's last visible edge must coincide with the damage boundary. Use an opaque warm gradient and sparse additive sparks. Preserve the player's outline and shield above spray.

### Asset manifest index

[design/assets.csv](design/assets.csv) is the detailed inventory for future production. IDs C01–C16 and V01–V16 pair toys and performances. H, P and B identify host, player and rivals. SET, LOT, PROP and FX cover the street, skins, interactables and pooled effects. UI, MUS, SFX and VO cover interface, original score, sound and Nonna. Modular sets are reused across instances. All listed files are planned work. Only the design and its inventory are authored in this step.

## 10 · Technical contract

### Boundaries and data flow

Use **Vite + strict TypeScript + Three.js**, a single WebGL2 canvas with an accessible HTML/CSS overlay and WebAudio. One authoritative local simulation is driven by commands. It emits immutable render snapshots and ordered one-shot events. The first build ships only solo practice.

| Boundary | Owns | Excludes |
|---|---|---|
| `src/game/` | Versioned config, map geometry, cast IDs, pure state initialisation, action validation, movement, gate, waves, economy, custody, RNG, bot and Auto intent, rankings and fixed tick | DOM, browser timers, wall clock, storage, network, audio, Three.js, camera or UI references |
| `src/market/` | Account manifest, RPC batching, byte parsing, freshness, ordered poll slots and validated feed events | Wallets, invented data, direct state writes or income decisions |
| `src/render/` | Three scene, model factories, animation, materials, camera, interpolation, culling, particles, portraits, quality control | Hit testing for rules, random loot and simulation authority |
| `src/ui/` | HTML views, focus, responsive HUD, input mapping, captions, settings, formatted selectors and action requests | Awarding anything, hiding state changes behind animation callbacks |
| `src/audio/` | Gesture unlock, synthesis, clips, scheduling and mix from events | Game clocks or blocking waits |
| `src/app/` | Vite entry, local session driver, fixed-step accumulator, input and oracle queues, save adapter, pause lifecycle, replay recorder, subscriptions | Independent copies of rules |

**State.** Persist schema and balance versions, seed and stream states, town tick, cycle and stock instance IDs, next unique ID, gate phase/plate holds, wave snapshot and per-seat outcomes. Each seat has quantised position, velocity, grounded status, jump buffers, facing, recovery and cooldowns, ordered riders, eight pad references, cupboard, cash remainder, passive-production points remainder, Speed, Carry, pad count, R, discovery bits, pins, lifetime and match counters, gift deadlines, skin and AI plan. Also track current session ID, Auto usage, last receipt and top 50. Feed windows and availability are runtime state with a cold-start event on restore. Settings and visual state are local preferences.

**Actions.** A command contains target tick, seat, monotonically increasing sequence, kind, payload and referenced entity IDs/revisions. Movement supplies a world-space quantised vector and a jump edge. Other requests cover interact, assign/store/swap, sell, trade, upgrade, hold/cancel rebirth, Auto, equip, pin and end session. Oracle observations, unavailability and lifecycle changes are separate system inputs. Return typed refusal reasons for stale targets, missing copies, insufficient funds, locked slots, duplicate commands, out-of-range or busy actors. Never spend on a rejected request. No client command supplies its own reward.

### Deterministic tick and saves

- **60 Hz** simulation, integer ticks, one 1/60 s step regardless of display refresh. Quantise position and velocity to signed millionths of a metre and m/s after each step, round half away from zero. Use integer tick deadlines, normalised fixed input axes and deterministic geometry tests. Express money in **614,400 units per L** so one tick at any mood through R10 is exactly representable, since 614,400 = 60 × 10 × 2¹⁰. Use arbitrary-precision integers for totals, serialise as decimal strings. Classify mood by integer cross-products. For reproducible RV use a single specified numeric implementation in the pure rules, record the quantised v at each lock and verify it on replay. Avoid platform-dependent near-threshold logs by using the same deterministic math implementation across targets.
- **Randomness.** One recorded nonzero 32-bit town seed. Use xorshift32 with unsigned shifts 13 left, 17 right, 5 left and unsigned reduction after each operation. Derive independent nonzero stream seeds with FNV-1a 32-bit over UTF-8 decimal seed, slash and stream label. Replace zero with 1. Labels are stock/zone number, gift/seat number and trade/seat number. Use rejection sampling on the generator's 1…2³²−1 range for unbiased bounded integers and Fisher–Yates for bags. Visual timing has a separate seed and cannot consume a rules draw.
- **Boundary order.** At t = 0 initialise lots, stock and gifts once. At each next tick first credit the elapsed interval using prior pad and mood state. Ingest ordered feed events, expire timers, reroll stock, pay due gifts and lock/launch scheduled waves. Apply manual override and AI intentions. Advance movement and plate holds, then resolve swept band contact before pickup or deposit. Process valid interactions and economy commands, then finalise results, score, unlocks and emitted events. A grab on a refresh tick must target the new instance. A runner hit on a grab tick cannot take the disc. At gate closure resolve the doorway before further movement.
- **Contention.** Rotate first seat each tick by `tick mod 8`, then wrap in ascending seat order, then by sequence per seat. First valid claim consumes the unique instance. Score opening to the first qualifying plate holder. Deduplicate by seat and sequence. Count one copy in exactly one location. UI subscribes to event IDs and never pays twice. Hash canonical state in stable ID order every 60 ticks for replay checks.
- **Frame and lifecycle.** Interpolate between the last two completed snapshots, never extrapolate rewards. Allow up to six catch-up steps per render and retain backlog. Above 250 ms of accumulated delay pause and resynchronise on Resume without skipping simulation ticks. On focus loss clear held inputs, save and suspend. Resume with cold feed history. Movement commands use resolved world vectors so camera differences cannot alter a replay.
- **Storage.** Versioned IndexedDB snapshot every 5 active seconds, on page hide, and immediately on custody, gift, purchase, trade, rebirth or session commit. Write changed state and receipt together in a transaction before presenting a permanent success. Keep the last valid generation, verify schema and checksum, migrate known versions, never overwrite an unreadable save with a blank one. When writes fail keep the town playable in memory with the unsaved banner and Retry. Single active writer per profile via a browser lock, second tab shows “Town open in another tab” with Retry. Save a pending committed result independently of its presentation. Reload restores its receipt without another roll.
- **Future seam.** A session driver can later exchange tick-stamped intents and snapshots with an authoritative room. Abstract custody commits and bounded random draws behind serialisable input contracts. Later work can replace local control with Ephemeral Rollups, VRF draws, Private ER vault state, session keys, cranks and Magic Actions settlement. No multiplayer, transactions, real ownership or blockchain writes in this release.

### Performance contract

Measure a production build after 30 s warm-up, including a full market refresh, all eight runners, 64 earning pads, a fully loaded camera, a maximal wave and an open book. Test the densest piazza and vault views separately. Targets are sustained, not peak.

| Budget | 2021 MacBook Air class, 1440 × 900 CSS | Mid-range phone, 390 × 844 CSS target |
|---|---|---|
| Frame pacing over 5 min | 60 fps target, median ≤16.7 ms, p95 ≤20 ms | ≥30 fps, median ≤33.3 ms, p95 ≤38 ms |
| CPU main thread / GPU p95 | ≤7 / 13 ms | ≤12 / 27 ms |
| Visible triangles / draw calls incl. effects | ≤420k / 155 | ≤180k / 90 |
| Active pixel ratio, min–max | 0.8–1.5 | 0.70–1.25 |
| Texture allocation / JS heap after warm-up | ≤128 / 160 MiB | ≤64 / 96 MiB |
| Initial compressed payload / first input | ≤4 MiB / ≤4 s on 10 Mbps, 100 ms RTT, cached fonts local | Same payload, ≤5 s on same link |

- Target ≤4,500 triangles per close toy, 1,100 at 12–30 m, 240 beyond 30 m. Far figures retain silhouette, props and eyes. Use shared geometries, material atlases, instanced rigid parts and merged street chunks per 20 m. Batch by visible chunk and material. Update only visible animated pivots. Culling and LOD never change availability or timing. Use contact blobs, optional single 1024² near shadow map on High desktop, no real-time shadows on mobile, no full-screen bloom.
- Pool scratch vectors, particles, event buffers and character rigs. Avoid allocations in the hot loop. Update HUD digits on value change, countdown tenths at 10 Hz only in the last 5 s, oracle rows at 1 Hz. Lazy-load optional vocal takes and wardrobe detail after input works. One audio graph, one animation loop, clean up listeners on hot reload and restore.
- Auto quality lowers pixel ratio in 0.1 increments after two consecutive 2 s windows above budget, then removes shadows, halves cosmetic particles and moves far LOD inward 25%. Restore one step after 10 s below 80% of budget. Never reduce simulation frequency, reaction time, hazard readability or touch area. A development overlay records frame percentiles, CPU/GPU, draw calls, triangles, heap, tick, seed, current feed age and state hash. Save replay traces for failures.

## 11 · Final build acceptance

Each box is a release test. Leave it open until observed in the playable build.

### Play and progression

- [ ] Fresh browser, one Play press, all eight named seats, one free gift per seat, three open pads, L 0 before the first income interval, clear practice label. Keyboard, touch and controller can each complete a run without switching devices.
- [ ] Traverse the five measured zones and recognise all five landmarks. Check every refuge from both edges at initial Speed with three riders. Starting at the warning and steering promptly reaches safety before contact. A flat jump fails, the highest deck survives maximum H and an early step down loses.
- [ ] Verify 44 discs at 0, 60 and 120 s, correct tier bags, no single-disc refill, no stolen carried copy, simultaneous claim resolves once. A full stack and full base give clear, recoverable outcomes. All 16 silhouettes unlock only on secure ownership.
- [ ] Walk both directions through the vault with one and three riders. Verify 0.60 s hold, 0.30 s lift, 4 s passage, closing tie, lockout and inside reopening. Another runner can follow. Closed door never stops the wave.
- [ ] First warning at 40 s, launch at 45 s and next launch at 93 s. Confirm both speed extremes, 2.50 s tail, first contact, no duplicate survival awards and complete loss of carried copies only. Check announcements when refresh or gift coincides.
- [ ] Reconcile the §5 ledger at each timestamp, including L 12,110 at 520 s. Observe at least 12 fresh first-time runs, six per desktop and phone, neutral income via unavailable feeds, no Auto or coached route. Median time to confirmed first rebirth should be 8–12 min. Record route, missed ingredients, wipes, idle/menu time and device. Repeat with live quotes and report separately. Tune first-card cost only after diagnosing deviations.
- [ ] Complete recipes 1–10 in order with valid duplicates and verify exact multipliers, reset/keep lists, hold cancellation, zero-earner recovery and R10 end state. For every upgrade try one L short, exact funds and capped rank. Equip all skins at their exact thresholds without changing collision.
- [ ] Test every sale value and trade tier, protected-copy warning, invalid triples, capacity overflow, first and 300 s gifts, odds boundaries and result recovery after reload. Audit deterministic draws across ≥100,000 samples per distribution against expected probabilities within five binomial standard deviations.
- [ ] Score every award once. Test all ties, a 51st local session, mid-session reload, no fabricated remote scores, lifetime skins and distinct session scores. Verify seven independent rivals across ten waves. Signora stays safe, Zio takes genuine risks, Bagholder never sells and Copytrader retargets. Auto yields on the first manual input without spending.

### Oracle, presentation and resilience

- [ ] Inspect browser requests for exactly the 12 source accounts, one batch per second, correct fallback and return. Decode both verification variants, signed fields and both source examples. Check live publish ages and cross-check displayed prices with decoded payloads. No simulated data in production.
- [ ] Unit-test exact ±0.20% boundaries and just beyond, incomplete windows, rejected values, partial outages, timeout, offline boot, resume and reconnection. Confirm exact banner, neutral affected income, no false zero prices, baseline new waves and unchanged locked wave. Validate the three RV rows and equal response to opposite log returns using test-only arithmetic fixtures.
- [ ] At 1440 × 900 and 390 × 844, inspect every §7 surface, maximum text scale, safe areas, landscape, left-handed control, long names, very small prices and large balances. No clipped critical text, hidden buttons, overlapping joystick or input leaks. Confirm simultaneous movement/look/action and that warnings remain playable over menus.
- [ ] Review the 16 toy silhouettes at 48 px against approved original art, both market reactions per ID, literal book text and bubbles, Nonna's two lines, all action cues and the seamless 32 s music loop. With audio muted, reduced motion and grayscale, identify the hazard, direction, remaining time, safe height and result.
- [ ] Replay identical seed, tick-stamped inputs and oracle history under 30, 60 and 120 Hz rendering. Match all per-second hashes, rewards, AI choices and endings. Stress simultaneous purchases, focus changes, lost context, repeated reconnects, stale inputs, two tabs, interrupted writes and unavailable storage.
- [ ] Run the five-minute performance scene on both hardware classes and a 30-minute soak. Meet §10 budgets without sustained memory growth, WebGL errors or uncaught exceptions. Verify no browser speech, copied music, third-party marks, real-money flow or wallet prompt.
