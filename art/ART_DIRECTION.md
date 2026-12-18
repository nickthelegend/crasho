# CRASHO · Art direction

**A toy shop in the path of a market crash.** From across the street, read a blue runner, a screaming red wall and a clean white route to safety. At arm’s length, find the absurdity. The barista is spilling all eight drinks. The whale is still taking a sip. The tomato thinks it’s a sports car. Light the whole catastrophe like a new toy on its first afternoon out of the box.

## Reference board

| [Hero](concept/key-art.png) | [Degen Street](concept/corso-day.png) |
| --- | --- |
| ![Runner and tomato outrun the Crash](concept/key-art.png) | ![Five coloured blocks with paired elevated refuges](concept/corso-day.png) |
| [Eight bases](concept/piazza-bases.png) | [Interface shapes](concept/ui-kit.png) |
| ![Four pairs of garages printing Wen](concept/piazza-bases.png) | ![Pill controls, panels, stars and coins](concept/ui-kit.png) |

Use the hero for acting, the two overheads for architectural shapes and the portraits for anatomy. [CHARACTERS.md](../CHARACTERS.md) supplies current display names. Portrait filenames retain the first-wave art slugs. Use the two-digit ID to match each portrait to its current display name. For example, Priority Fee Plum uses `creature-01-wenny-lambo.png`. The host uses `nana-margin-call.png`. [GAME_DESIGN.md §2](../GAME_DESIGN.md) governs metres, clearances and placement. All art stays free of typography and branding. Add live information in the game layer.

## Colour script

These are authoring targets in **sRGB**. Use the middle colour of a lit surface as the reference. Save white for tiny highlights. Keep large areas warm cream, sky or the local paving colour so the brightest red and green still have work to do.

| Swatch | Hex | Where it belongs |
| --- | --- | --- |
| Candy red / deep cherry | `#F51E35` / `#A50932` | Tomato, megaphone, awnings, glossy button lip and shadow |
| Molten orange / hot wax | `#FF6329` / `#FFBC51` | Crest, torn droplets and backlit candle edges |
| Lime / leaf | `#A5E600` / `#548C18` | Common, active pads, piping, basil, cuffs |
| Pump | `#39FF58` | Short-lived upward glints, boot vents and positive market pulses. Keep under 5% of the frame in ordinary play |
| Lemon / Wen gold / honey | `#FFE32D` / `#FFB914` / `#BC600B` | Cap and buttons / Legendary and coin faces / coin edges |
| Sky / deep blue | `#32BFFF` / `#1876D4` | Rare, hoodie, truck bodies, deep folds |
| Violet / plum | `#A727ED` / `#571083` | Epic, tracksuit, panel rims and recesses |
| Bubblegum / raspberry | `#FF61AB` / `#C61562` | Knitwear, blush, suction cups, tongue |
| Cream / ivory / glint | `#FFE8C2` / `#FFF5E3` / `#FFFFFF` | Stone and controls / eyes, trim and teeth / specular pinpoints |
| Ink / espresso / silver | `#31243C` / `#28151D` / `#C6D4E7` | Readable UI, brows and pupils, chrome base tint |
| Gate cyan / Yoink magenta | `#53E7FF` / `#FF29AF` | Horizontal lock bars / broken chain, outline and pursuit trail |
| Lilac | `#E4CCFA` | UI proof ground and soft cool shadows |

**Rarity** uses one lime, two sky, three violet, four gold or five rainbow-red stars. For Mythic, keep a candy-red outer rim and sweep orange → lemon → pump → sky → violet across the convex centre. At small sizes keep the red edge and a single diagonal rainbow band. Pair every status colour with the corresponding silhouette, count or motion. Red paving stays distinctly duller than hot wax.

## Surface and light

Build one family of rounded, weighty objects. Aim for one broad curved reflection over the crown of each form and a narrow bright rim on the opposite side. Bevel an exposed edge by about 4% of its smaller dimension. Leave a dark crease where two soft pieces meet. Vary gloss before adding texture.

| Surface | Three.js roughness / metalness | Treatment |
| --- | --- | --- |
| Cast vinyl, trainers, hard candy and buttons | 0.23 / 0 | Smooth normals, two bevel steps, light upper lip, darker underside |
| Food, pastry and produce | 0.32 / 0 | Warm vertex colour in seams. Concentrate pores, seeds and crumbs near the silhouette. Use 0.18 on fresh sauce |
| Ice cream, knit, suit and fleece | 0.65 / 0 | Broad fill and shallow repeating relief. Keep facial features clean and glossy |
| Chrome and gold | 0.20 / 0.80 | Cool upper and warm lower reflections. Leave a dark band between them to describe curvature |
| Eyes, lacquered wax and jewels | 0.14 / 0 | Dark pupil dome with two fixed glints. Facet jewels with alternating cool faces and a white corner. Paint wax depth into the edge gradient |
| Painted masonry / pavement | 0.58 / 0 and 0.78 / 0 | Cream bevels, restrained grain, soft contact darkening. Keep the sprint lane quiet |

Use MeshStandardMaterial families with vertex colours and a shared PMREM environment. Make the reflection source from a broad ivory rectangle high left, a thin sky strip at right and a warm floor. No live reflections or refraction passes. Author colour textures in sRGB, masks and normals in linear space. Use linear working light, Neutral tone mapping, exposure 1.0 and sRGB output. Tune against the cream panel and red tomato together so both retain shading.

- **Portrait bench.** Face +Z toward the camera. Place one warm sun at (−4, 6, 3), tint `#FFE0AD`, intensity 2.4. Hemisphere sky `#C1E7FF`, ground `#FFCA9F`, intensity 1.25. Start environment intensity at 0.65. Let the reflection strip pick out dark ears and violet shoulders. Keep eyes clear of the brightest reflection. Use an orthographic camera 8° above eye level with 8% breathing room around the widest animated pose.
- **Street.** Hold that light direction fixed in world space. Turn the rig once so the sun sits high left looking toward the Rug Vault. Fade the distant skyline toward `#A8DFFF` from 90 to 310 m. Leave wayfinding and warning overlays crisp. Use an instanced oval plum contact shadow at 22% opacity under feet and pads. Shrink and soften it as a toy jumps. High desktop can add one 1024² near shadow map. Use blobs alone on phones.
- **Effects.** Animate the shape first. Draw a hard, readable wick, then a soft orange edge and a few escaping drops. Reserve unlit materials for hot edges, catchlights and timed glints. Avoid full-screen bloom. A still frame must show which side of the Crash is dangerous.

## Stage and cast leads

**Hero shot.** Keep the low camera, huge near sneaker, curls under a backwards lemon cap, cream drawstrings, sky hoodie and charcoal shorts. Use a tapered capsule torso, round hood, separate shoe soles and slightly oversized mitten fists. Drive the opposite arm and knee forward. The runner sees the exit, the rider sees the wave, Nana sees the idiot. Keep sky between all three heads. The blank bell clock balances Nana’s balcony across the frame.

**[Nana Margin Call](concept/nana-margin-call.png).** Give half her height to the head and swept silver bun. Stack curved tapered hair lobes around a lime tie. Curve two thick white brows down over large espresso pupils and low gold wire torus glasses. Stretch the dark mouth vertically around a bright tongue and one upper tooth band. Use violet puffed sleeves, lime zip and piping, cream shoes and a lathed red megaphone with an ivory throat on the viewer’s left. Raise the opposite fist. Every 2.4 s she shifts onto the forward shoe, checks the street and tightens her grip. For a call, inflate the cheeks for 0.12 s, snap forward 12° and let the bun recoil two frames late at 60 fps. Preserve horn, brow and bun in the warning cut-in.

**Degen Street.** Cream arches, bulb finials, striped awnings and pillowy trees frame a long vanishing point. Keep the central 8 m open. Move the fountain bowl into the side refuges and repeat the overhead’s stair language on both sides at all 13 refuge pairs. White chevrons climb the ramps, ending in a solid shield. Oversized rooftop animals are decorative sculptures only. Keep them behind the playable edge and less saturated than pickups.

| Depth | Floor | Landmark and high-ground read |
| --- | --- | --- |
| 0–60 m | Green `#79CB66` | Blue fountain spray between fruit stands, scalloped awnings below white deck edges |
| 60–120 m | Yellow `#F3CC51` | Blank clock, swinging gold bell and red dome on the left, blue food truck roofs |
| 120–180 m | Orange `#F39048` | Chunky scaffold uprights, violet cross braces and amber cloth, raised market stands |
| 180–240 m | Red `#C95345` | Broad bridge arches, billboard catwalks, Nana on the west rooftop |
| 240–264 m | Rug Vault `#31243C` | Violet housing, round gold mechanism on a lifting slab, brass pressure rings, silver service roofs |

**The Crash.** Curl the spray like the hero’s breaking wave. Build the playable wall from two staggered rows of instanced rounded rectangular candles with thinner axial wicks. Join the bases with one continuous opaque skirt. Keep the front, tail and solid crest on the rule boundaries, including double height in Mega Crash. Only flame tips and stray sparks may cross them. Let hotter edges catch the player’s shoe and hood without flooding their face red.

**Plaza.** Four opposed pairs of ribbed canopy garages sit on pale tile with grass beyond. Keep the concept’s colour rhythm, lime discs and short coin arcs. Rotate entrances inward and place the cyan bars across each individual door, leaving the middle free for a chase. Each lot has twelve sockets, four initially open. Put the timer above each canopy. Send one blank gold disc from each visible active pad to its owner’s stack over 0.65 s each second. Distinguish a stolen toy with a magenta contour and broken chain even against red roofs.

**Interface.** Use the [shape sheet](concept/ui-kit.png) as a construction guide. A raised pill has a 6 px lower lip, 2 px top glint and a soft 4 px contact shadow at 48 px height. On press, drop the face 4 px in 70 ms and reveal the inset shadow from row two. Release over 130 ms. Stretch the middle of the cream panels, preserving 22 px corners, violet rim and four lime studs. Centre ink labels on a flat central field and use ivory on deep plum. Keep a 48 px touch target at 390 px width. Render stars and Wen chips from simple beveled profiles. Keep the coin face blank at every angle.

## Building the toys

Work in metres. Place the bottom pivot at zero, front toward +Z. A normal pad toy fits a 1.20 m cube. The car, whale and rug can span 1.55 m. Scale riders to 0.72 m maximum, retaining their silhouettes and face spacing. Use one model across pad, carry, inspection and thumbnail views. Render the model into a small portrait for the HUD. Keep the large reference PNGs out of the initial game payload.

Use squashed spheres, capsules and rounded boxes first. Lathe 8–12 profile points around 16–24 segments for helmets, cups and boots. Extrude closed shapes 0.04–0.14 m deep with two bevel steps. Use tapered TubeGeometry along short curves for soft appendages. Merge by pivot and material, instance repeated parts and bake fixed small detail into vertex colours or a shared atlas. Keep moving parts on local pivots. Use real silhouettes in the world.

Set each eye to roughly 18–24% of head width. Seat an ivory shell in the face, float a dark pupil just above it, then add an upper-left pearl and a smaller pin light. Animate the lids independently of the pupils. Start with a ±3% breath over 1.8 s and a 0.11 s blink every 2.8–5 s. Offset phases across a full base. The individual beats below sit over that motion. Blend to market reactions in 0.30 s, repeating every 3 s. Pump lifts 0.20 m with five green glints. Dump settles 0.12 m with three drops. Keep planted parts above the pad by compressing the body. Poses never move the gameplay bounds.

### Common

**[01 · Priority Fee Plum](concept/creature-01-wenny-lambo.png) · SOL**<br>
Fuse five overlapping red lobes under a swept lime leaf star. Seat two short legs in lathed chrome jets with yellow bands, sky fins, violet soles and pump vents. Angle mahogany brows into a V over inward pupils, a broad ivory grin and pink tongue. Rock the forward boot every 0.65 s and spit a small bead from the other. The two red fists pop out only in the hero’s terrified carry pose and retract flush at rest. Pump blasts two short juice trails. Dump freezes the toy in mid-stride. With 13 on the same base, turn the pupils toward the car, copy its wheel angle and attempt a 0.4 s rev every 12 s. One sad drop comes out.

**[02 · Sir Bonkalot](concept/creature-02-sir-bonkalot.png) · BONK**<br>
Sweep a tapered curved club from a narrow crust handle into a bulbous golden head, `#DA751F`. Cut in three diagonal cream scores, scatter a few sesame ovals and cap it with a tilted silver half-dome, slotted visor and red plume. No limbs. Offset the two googly eyes in both height and size, then add two square buck teeth. Balance on the tip, wobble 9° every 1.5 s and let the small pupil arrive late. Pump swings at empty air. Dump drops the visor onto its own face.

**[03 · Hat Wif No Dog](concept/creature-03-hat-wif-no-dog.png) · WIF**<br>
Lathe a bubblegum dome above a broad raspberry cuff. Alternate raised braided strands and flat channels, top with a clustered pom and fit two violet stubs into pink trainers with sky collars, cream soles and lemon laces. Sink two narrowed eyes and a tiny lopsided grin directly into the cuff. March in place every 0.48 s with a delayed pom bounce. Pump spins once. Dump unrolls the cuff over both eyes.

**[04 · Tooty Liquidation](concept/creature-04-tooty-liquidation.png) · FARTCOIN**<br>
Flatten a lime sphere into a round cushion, ripple its crimped perimeter and flare a short lathed nozzle at upper left. Two sweeping espresso tubes form the moustache. Angle violet cat-eye shades low enough to see both raised brows and bright pupils. Show a single wide row of teeth. Inflate by 6% over 2 s, then flick the moustache ends. Pump scoots in a tiny circle on the pad. Dump collapses the centre and folds the nozzle with a squeak.

### Rare

**[05 · Brain Freeze Huddle](concept/creature-05-brain-freeze-huddle.png) · PENGU**<br>
Stack three irregular scoops, violet above sky above strawberry pink. Scallop the melting seams, add sprinkle capsules and set orange feet under the bottom scoop. Wrap two navy flippers around a lemon heart biscuit. Place round, wide pupils inside a heart-shaped ivory mask with pink cheeks and a small open orange beak. Squeeze the heart every 2.2 s, compressing the middle scoop. Pump opens for a hug and scatters sprinkles. Dump slumps the bottom scoop into a pink skirt.

**[06 · Waiting For A Tweet Cheese](concept/creature-06-cheesy-bagholder.png) · DOGE**<br>
Join a lemon-cheese head and rump with a stretchy tapered tube. Carve round holes, hang thin cheese bridges underneath and attach four bulb paws, a curled tail and two mango ears in `#FF921E`. Big oval eyes, black button nose and a loose pink tongue all crowd the front. The forepaws land first, then the rear catches up over a 1.1 s bounding loop. Pump lengthens the bridge skyward. Dump spreads it into a puddle with ears on top.

**[07 · Ultra Rare Pepper](concept/creature-07-hop-the-dip.png) · PEPE**<br>
Build a tall four-lobed candy-red pepper with a crooked leaf-green stem. Fit two short legs into violet trainers with lemon lightning inlays. A thin black frame rides below half-lidded eyes. Raise one brow and pull that corner of the mouth up. Hop 0.07 m every 1.25 s, leading with one shoe. Pump doubles the hop and vents steam around the stem. Dump lets the shades slip to the floor and the pupils follow them.

**[08 · Sir Uselessalot](concept/creature-08-sir-uselessalot.png) · USELESS**<br>
Extrude a silver teardrop bowl with five circular holes, one high, two lateral and two low. Dish the vertices and roll the rim. Taper the handle to a red inset with lime and lemon chevrons. Frame the viewer-right eye in a gold torus with a short chain. Keep one brow arched, both lids low and the smile tiny. Pivot 7° on the handle every 2.6 s while the chain catches up. Pump bows. Dump lets five soup drops fall straight through.

### Epic

**[09 · Foundation Sold Noodles](concept/creature-09-noodle-fees.png) · ETH**<br>
Bevel a red fuel can with a hollow grip and an open lime cap. Sweep three pearly cream noodles upward from the neck, tinting the edges peach and sky. Nest the eyes and a deep oval shout between coils. Curl two dark brows toward the nose. Give the ghost two noodle arms, one waving and one gripping a blank serrated receipt. Roll a twist upward over 1.6 s while the can stays planted. Pump brightens and accelerates it. Dump knots the coils around the face.

**[10 · Octo Leverage](concept/creature-10-octo-leverage.png) · HYPE**<br>
Pair a glossy violet dome with a flared lime apron and two lemon buttons. Fan exactly four curved tentacles to either side. Dot their undersides with pink cups and hook each tip through one cream pitcher handle. Red scallops and a single caramel drop distinguish the eight spouts. Pull the inner lids down over furious pupils and open the mouth into a round yell. Tilt one opposing pitcher pair every 0.3 s. Pump halves that interval. Dump tips all eight at once. Keep clear gaps between arms at thumbnail size.

**[11 · Jupuary Jellyroll](concept/creature-11-pastry-of-wen.png) · JUP**<br>
Glaze a honey-gold sphere with a caramel drip cap. Wrap it in a thick twisted ivory torus at a 17° tilt with scattered candy sprinkles. Perch a miniature astronaut on top using white capsules, sky cuffs and a black visor with gold trim. Put four-point gold stars inside the planet’s pupils, blush under each eye and a tongue in the smile. Turn the ring once in 8 s while the astronaut rocks both arms. Pump spins it up. Dump sends the astronaut tumbling behind the ring and back to its seat.

### Legendary

**[12 · Laser Eyes Meatballs](concept/creature-12-diamond-meatballs.png) · BTC**<br>
Nest one textured `#A74120` meatball in a gold slotted helmet with a swept red plume. Overlap extruded breastplates and skirt plates above two boots. Set faceted sky diamonds in the armour, a silver three-tine fork on the viewer’s left and a round violet shield with a gold rim on the right. Point thick brown brows down at round eyes and pinch the mouth shut. Stamp the fork butt every 2.8 s. Pump sends a moving glint across the facets. Dump plants both boots and raises the shield.

**[13 · Lasagna Lambo](concept/creature-13-lasagna-lambo.png) · SOL**<br>
Stack wavy extruded pasta sheets around red sauce and ivory filling on a low wedge chassis. Drip yellow cheese over four dark tyres with violet rims and lime hubs. Add basil leaves, a blue cabin and a second lasagna slice on two spoiler struts. Set tall ivory eyes and assertive brows in the windshield, with an open smile in the grille. Dip the suspension twice every 2 s, then let the cheese settle. Pump revs into a short sideways drift within the pad. Dump shudders to a stop in a puff of smoke.

**[14 · Still Early Whale](concept/creature-14-whale-of-the-dip.png) · BTC**<br>
Shape a broad `#3676CE` whale head above a ribbed cream jaw and a navy `#202653` pinstripe suit. Sweep the tail up behind the viewer-right shoulder. Add a plum bowler, red tie, lime pocket square and gold chain. One flipper holds a tiny espresso cup, the other a netted gold bag. Float silver brows over half-lidded eyes and low round spectacles. Lift the cup for a calm 0.8 s sip every 3.6 s. Pump tips the hat. Dump raises one corner of the smile and lets a coin drop into the bag.

### Mythic

**[15 · Rugzilla](concept/creature-15-rugzilla.png) · SOL**<br>
Bend a thick two-sided strip into a deep S with five spine pivots. Curl the two upper corners like eyebrows. Lay turquoise `#13D0CF`, gold and cream diamonds over a cherry field. Loop gold fringe along both short ends. Build a face into the forward fold with violet wedge lids, side-glancing pupils and a strip of exposed teeth. Pass a travelling ripple down the strip every 2 s. Occasionally curl toward a neighbour without moving it. Pump loops the rug end over end. Dump rolls the face inside and leaves the fringe poking out.

**[16 · Candle King of Crash](concept/creature-16-candle-king-of-crash.png) · ETH**<br>
Start with a rounded red wax column, a scalloped melting rim and a lobed puddle in place of legs. Connect the gold crown to a short central wick and top three lime-set points with orange flame shapes. Drape a dark cherry cape with violet lining and pearl-cream trim over two arms braced on hips. Keep the small rising-arrow clasp purely geometric. Thick red brows cut across the eyes above a two-fang grin. Float the crown 0.04 m every 1.9 s as one wax bead slides down the temple. Pump stretches the column and drips gold. Dump cools the wax to `#271B30`, keeping eyes and fangs bright.

## Review and handoff

The selected set contains four 1536 × 1024 landscape PNGs and seventeen 1024 × 1024 transparent portraits including the host. The [prompt log](concept/prompts.md) preserves all 23 requests in generation order as recorded. The latest entry for each filename is the selected version.

| Review | Disposition |
| --- | --- |
| Plaza, first pass | Replaced. The near roofs touched the frame and one miniature had an extra booster. The wider second pass holds all eight garages, their pads and their coin piles inside the shot. |
| Nana, first pass | Replaced. An unrelated flotation ring hid the tracksuit. The second pass restores the braced stance, lime trim, horn and raised fist from the hero. |
| Full lineup | Accepted. Checked the cast together for silhouette, palette, accidental writing, duplicate appendages and clipped edges. The spoon holes show the background, the invoice is blank, and the barista has eight separate pitchers. No further regeneration is queued. |

**Model review for the next step.** Compare front, three-quarter and solid-black silhouettes at 48 px, then inspect the full-size model against its linked portrait on cream and plum. Preserve the eye direction and signature prop before surface detail. Budget 4,500 triangles per close toy, 1,100 at 12–30 m and 240 farther out. Collapse knit stitches, links, sprinkles and individual fringe loops first. Retain the nozzle, perforated spoon contour, eight-arm fan, fork, spoiler, rug bend and crown. Check that three stacked riders leave the ground marker visible, and that a cyan gate, magenta Yoink and red Crash can all be read in the same phone frame.
