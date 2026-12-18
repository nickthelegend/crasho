**CRASHO is built and playable.** [Launch the game locally](http://127.0.0.1:5173/).

The build includes 16 modeled 3D creatures, eight bases, seven autonomous rivals, five zones, live MagicBlock prices, raids, liquidation, upgrades, Next Cycles, share cards and mobile controls.

I synchronized the latest character names while preserving the requested portrait filenames.

### Verification

- Production build passed.
- All 15 unit tests passed.
- Desktop and 390 px mobile Playwright checks passed without console errors.
- Both live oracle endpoints and automatic fallback were verified.
- 41 QA screenshots were saved.

Later gameplay scenarios used seeded test setups. Liquidation used a recorded real SOL price drop. Physical-device frame rates remain unverified because the headless tests used software WebGL.

### Deliverables

- [README and controls](game/README.md)
- [3D creature lineup](qa/toys-3d.png)
- [Gameplay screenshots](qa/)
- [Updated game design](GAME_DESIGN.md)
- [Updated art direction](art/ART_DIRECTION.md)

To restart locally:

```bash
cd game
npm install
npm run dev
```

Run `npm run build` to generate the static site in `game/dist/`.