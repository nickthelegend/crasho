MASCOT CHANGE (Nick): NO GRANDMA, and still no snail. Nana Margin Call is OUT as the brand mascot, the logo, the icon,
the title screen and the loading screen. (She may stay as the small in-game siren voice only if removing her there
breaks things; otherwise remove her there too and let the Crash Bear own the siren.)

The new CRASHO mascot is **the Crash Bear**: a chunky, round, glossy RED bear made of melting candle wax (wax drips
on his ears and belly, a wick sticking out of the top of his head like a tuft, glowing orange lava cracks), grinning
a big cocky grin with one gold tooth, SURFING the lava wave on a red bear candlestick used as a surfboard, one paw
throwing a shaka. He IS the crash: the villain everyone runs from, but loveable. Same glossy toy-3D quality as the
brainrot portraits. He must not look like any existing brand bear (no teddy-bear brand, no sports-team bear).

Regenerate with your image tool and replace in place:
- art/brand/logo-source.png: keep the previous wordmark's lettering exactly (chunky orange-gold bubble letters
  spelling C-R-A-S-H-O, cracked and melting into red lava, small red bear candles dripping below, the green bull
  candle beside the H); the Crash Bear surfs a lava wave curling over the top of the word from the left. Transparent,
  ~2048 px wide. Check the spelling.
- art/brand/icon-source.png: the Crash Bear's head and grin, wick tuft, on a red-lava / green-candle split, 1024.
- favicon and every derived size in art/brand and game/public/brand; update art/brand/README.md prompts.

Title screen: the Crash Bear is the star: he surfs in on a lava wave and the logo lands behind him; on idle he bobs on
his board and drips wax; on the attract beat he rides the small wave up the street and the brainrots flee up a green
candle; on the loading screen his wave fills as progress; at the in-game siren his silhouette rides the wave front
with "MARGIN CALL!" kept as the siren text. Remove Nana's art references from the opening code and CSS.

Write access: /Volumes/Extreme SSD/Projects/grokbot/projects/scappa-v2. Same rules as before: no edits under
backend/programs or backend/server, never deploy, never touch .keys, stop every process you start, do not commit.
Re-shoot qa/round5/title-1440.png, title-390.png, attract-1440.png and loading with the bear; `npm run build` and
`npm test` in game/ must pass with no console errors.

Final answer: what changed, links to the new logo, icon and title screenshots, honest gaps.
