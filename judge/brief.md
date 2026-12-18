# CRASHO brainrot humour judge (round 1)

CRASHO is a 3D brainrot heist game on Solana: players steal "brainrots" (collectible creatures) from each other's
bases while a red bear-candle lava wave (the market crash) floods the street. Every brainrot is tied to one real coin
whose live price moves it. Audience: crypto-Twitter degens and Gen-Z brainrot fans (Italian-brainrot TikTok energy:
absurd, loud, instantly quotable).

The owner's bar: every character must be **FUNNY AF**. A holder of that coin must get the joke in one second, a
non-holder should still laugh at the picture, and the name must contain the coin's name or ticker (or an obvious pun
on it). Each name must be fun to SAY out loud (rhythm, alliteration, absurdity), like Italian-brainrot names.

Inputs: `judge/roster-now.md` (all 64: tier, name, coin, look, catchphrase) and the four contact sheets
`judge/brainrots-named-1.jpg` (1-16), `-2` (17-32), `-3` (33-48), `-4` (49-64), portrait + name + coin + tier.

For EACH of the 64, score 1-10 (be harsh: 5-6 is "fine, not funny"; 8 is "I'd screenshot it"; 10 is "instant meme"):
- **Name** - funny, sayable, coin in it, not a lazy "<Coin> <Noun>" label
- **Picture** - the joke reads at thumbnail size, the image itself is funny (not just a cute mascot holding a logo)
- **Catchphrase** - punchline lands
- **Overall** - would degens screenshot/share it?

Also flag: repeated jokes (same gag used twice), names that are too long to read on a 48 px card (over ~24 chars),
anything that is an existing meme character, a real person, or offensive.

For every brainrot with Overall < 8, give ONE replacement that you'd score 9+: new name (with the coin in it),
new look (one clear visual gag readable at 48 px, glossy toy 3D, food/object + animal energy), new catchphrase.
Keep the coin and the tier. Keep good ones as they are; don't churn for its own sake.

Output a markdown table, one row per brainrot:
`# | Coin | Name | Name | Picture | Catchphrase | Overall | Problem (one line) | Replacement: name / look / catchphrase (only if < 8)`
Then 5 lines: the funniest 5, the worst 5, and the cross-cutting problems.
