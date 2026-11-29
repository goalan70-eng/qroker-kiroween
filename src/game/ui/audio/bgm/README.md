# QRoker BGM tracks

Drop `.wav` (or `.ogg` / `.mp3`) background music files into this folder.

- Vite automatically discovers every `.wav`, `.ogg`, and `.mp3` file in `src/game/ui/audio/bgm/` and bundles it into both the hosted web build (`dist/web/`) and the standalone offline file (`dist/QRoker.html`).
- All bundled tracks automatically appear in the in-game **Sound / 음향** track selector.
- Display names default to the filename (with `_` and `-` converted to spaces), or you can assign custom Korean/English names in `BGM_TRACK_LABELS` inside `src/game/ui/bgm-catalog.ts`.
- Keep license and attribution records up to date in `src/game/ui/audio/CREDITS.txt` and `docs/submission/credits.md`.
- The 7 bundled default loops (`01_the-grand-parlor-gambit.mp3` through `07_controlled-madness.mp3`) were created with Google Flow and encoded to 96 kbps MP3 from the original WAV masters so both `dist/web/` and standalone `dist/QRoker.html` stay compact.
- Tip: uncompressed `.wav` works out of the box, though `.ogg` or `.mp3` keeps `dist/QRoker.html` much smaller if you bundle multiple long loops.
