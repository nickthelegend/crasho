You are an award-winning game designer, creative director and technical artist. We are going to build an exceptionally
polished, fully playable 3D browser game called "SCAPPA!" together, in steps. This first step is design only.

Read BRIEF.md and CHARACTERS.md in full. They are the source of truth for the concept, the live market data, the
cast and every rule.

Do not write game code yet and do not generate images yet. Write GAME_DESIGN.md: a complete, concrete design
document a developer could build from without asking questions. Make creative decisions independently; do not ask me
anything. Cover:
1. The fantasy and tone in one paragraph (a sun-baked Italian market street gone gloriously degen; comedy first).
2. The map: the piazza with 8 bases, the Corso with its five zones, exact lengths in metres, where high ground is,
   how the Caveau door works, landmarks per zone (fountain, bell tower, pizzeria, fish market, opera balcony).
3. Every system with exact numbers: movement and camera, carrying, spawns and re-roll timer, wave timing and the
   volatility formula, income per rarity, mood multipliers, upgrade cost curves, rebirth requirements for rebirths 1-10,
   Il Banco prices and trade-up odds, gift odds, score per action, skin unlock thresholds. Tune for a first rebirth
   in about 8-12 minutes and a satisfying "one more run" feel.
4. The 7 bots: personality, route logic, risk appetite, how they lose to waves, how they make the piazza feel alive.
5. Every screen and HUD element (title, how-to-play, main HUD, Il Banco, upgrades, rebirth card, Collezione,
   leaderboard, settings, offline/oracle-unavailable banner, results of a wave), for desktop and a 390 px phone.
6. Juice: per action, the animation, particles, camera shake, sound and voice line.
7. Audio direction: an original upbeat Italian-accordion-meets-trap loop (synthesised with WebAudio, no copyrighted
   music), SFX list, and how each creature's catchphrase is voiced (WebAudio pitch-shifted syllables or captions; no
   robotic browser speech).
8. Technical plan: Vite + TypeScript + Three.js; a pure deterministic `src/game/` rules module (state, actions, tick)
   fully separate from `src/render/` and `src/ui/`; the oracle client in `src/market/`; performance budget (60 fps on a
   2021 MacBook Air, 30+ fps on a mid-range phone); how creatures are modelled in 3D from primitives and lathe/extrude
   geometry in a chunky glossy toy style matching the concept art we will make next.
9. Acceptance checklist for the final build.
