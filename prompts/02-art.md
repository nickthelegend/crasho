NOTE FROM THE TEAM (overrides anything earlier): the game name stays CRASHO (one word), but the creatures, the host
and the bots now have funny multi-word names. Re-read CHARACTERS.md now, update GAME_DESIGN.md to the new names first,
then do the art below using the CHARACTERS.md names and numbers in every filename (e.g. creature-01-wenny-lambo.png).

Great. Now the look. Use your built-in image generation tool. Save every image in art/concept/ with the filename
given, and append each filename with its exact prompt to art/concept/prompts.md.

Shared style for all images: surreal glossy 3D toy render, soft studio lighting with warm afternoon sunlight,
rich saturated colours (candy red, lime green, lemon yellow, sky blue, violet, cream, a hot neon-green "pump" accent),
chunky rounded proportions, big expressive eyes, playful and absurd, original designs, no text, no letters, no logos,
no real people, no existing meme characters.

Make:
1. key-art.png (1536x1024): the hero shot. A degen runner sprints down Degen Street carrying a creature on their head
   while a towering wave of molten red candlesticks rolls in behind, Nana yelling from a balcony, the bell
   tower and market stalls framing it.
2. corso-day.png (1536x1024): the street layout from a high three-quarter view showing all five zones and high ground.
3. piazza-bases.png (1536x1024): the piazza with 8 personal bases, creatures on pads printing coins.
4. One portrait per creature from CHARACTERS.md, 1024x1024, transparent background, full body, centred:
   creature-01-wenny-lambo.png ... creature-16-candle-king-of-crash.png (use the numbers and names from the table).
5. nana-margin-call.png (1024x1024, transparent).
6. ui-kit.png (1536x1024): a style sheet of buttons, panels, rarity badges and coin chips (shapes and colours only,
   no letters).

Then look at all of them together. Write art/ART_DIRECTION.md: the final palette as hex, materials, lighting, how
each creature will be built in Three.js to match its portrait (which primitives, colours, eye style, idle animation),
and anything to regenerate. Regenerate any image that has text, extra limbs, a cut-off subject or the wrong palette.
