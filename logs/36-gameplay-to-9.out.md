Implemented all 10 judge priorities and the four Round 22 fixes across Practice and online gameplay.

**All six requested checks passed.** Rust passed 93 tests with one existing ignored test, backend passed 49, and game passed 107.

[Round 25 report](qa/round25/REPORT.md) includes the changes, test evidence, 29 screenshots totaling 3.5 MB, shared-file edits and Claude’s deployment instructions.

**Hosted verification remains blocked.** The rollup rejected room starts at 1,241 bytes against its 1,232-byte limit. Online gameplay was verified through local Rust account data rendered in the production HUD. A fresh hosted judge score remains outstanding.

Nothing was deployed or committed. All processes I started have stopped.