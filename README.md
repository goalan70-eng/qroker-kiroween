# QRoker

Each QRoker card has two marked corners. Place a card so that four marked corners meet in the middle of a 2×2 square. Everyone privately predicts the sum of the four ranks. Each prediction earns points independently, so two exact guesses earn 10 points each.

> Designed and iteratively verified with **Kiro** ([specs](.kiro/specs), [steering](.kiro/steering), [hooks](.kiro/hooks), [judge summary](docs/submission/devpost-en.md#how-we-used-kiro)).

**[Play QRoker in your browser](https://goalan70-eng.github.io/qroker-kiroween/)** · [한국어 안내](README.ko.md) · [Rules and scoring](PROJECT_BRIEF.md) · [Try a code in two moves](docs/practice-mode.md#make-your-first-code-in-two-moves)

The hosted game and downloads are from [release `v0.3.2`](https://github.com/goalan70-eng/qroker-kiroween/releases/tag/v0.3.2). The [development branch](https://github.com/goalan70-eng/qroker-kiroween/tree/main) adds live standings, a one-time first-prediction hint, a streamlined final ranking, and automatic moves or predictions on timeout. With finite turn limits, AI waits 20% of the time set for the current phase.

![The 6 of clubs and rotated 4 of clubs sit above the queen of diamonds and 6 of spades. Their four inner corners form the enlarged marker. The ranks add up to 28.](docs/submission/four-corners.png)

| Choose how to play | What you need |
| --- | --- |
| [Play online](https://goalan70-eng.github.io/qroker-kiroween/) | A browser. Play solo against three local AI opponents (**Beginner**, **Advanced**, or **Expert**), or up to four people can share one device. |
| [Download the offline web game](https://github.com/goalan70-eng/qroker-kiroween/releases/download/v0.3.2/QRoker.html) | Open `QRoker.html` in Chrome or Edge. The game, artwork, sound effects and seven built-in music tracks are in the file. |
| [Install the Android scorekeeper (0.2.32)](https://github.com/goalan70-eng/qroker-kiroween/releases/download/v0.3.2/QRoker-Offline.apk) | Android 8 or later and a four-card QRoker marker. Includes editable scoring and points/distance display. If updating an archive-signed installation, use the [archive update APK](https://github.com/goalan70-eng/qroker-kiroween/releases/download/v0.3.2/QRoker-Offline-ArchiveUpdate.apk) to keep your scores. |

## Your first turn

1. Select **Start game** for the default table with three AI opponents. In setup, choose AI difficulty and turn limits. Use the play-order panel to change the order and **Advanced settings** to change the starting hand size, code target, or scoring.
2. Select a card and a marked square next to an existing card. Clubs and spades can turn 180°. Press the check mark to place it. If it makes no new code, you draw a card.
3. When four corners complete a code, each player predicts a sum from **4 to 52**. In **Normal**, the four cards and their sum appear after the last prediction. In **Blind**, the board stays face down. Choose whether to show the correct sum with the points or just the points.

The web game opens in English on first use and runs without an account or a phone. Open the table **Settings** panel to switch language, board layout, music and sound volumes, built-in tracks, or your own music. At a physical table, the Android app keeps one player's scores. Tap **Scan code**, center the four-card marker, then tap **Lock code**. You can lower the phone before entering your guess. [Android installation and first scan](prototypes/android-offline-companion/README.md)

## Build from source

These commands build the latest development version from `main`. To reproduce the public release, substitute `v0.3.2` for `main`. The November 28 judging snapshot is available at [`kiroween-2026-final`](https://github.com/goalan70-eng/qroker-kiroween/tree/kiroween-2026-final).

```sh
git clone --branch main https://github.com/goalan70-eng/qroker-kiroween.git
cd qroker-kiroween
npm ci
npm run build:standalone
```

Use Node.js 24 and npm. Open `dist/QRoker.html` for single-file offline play, or run `npm run build` to generate the split static site in `dist/web/` (recommended for web hosting so music tracks load on demand). The public source includes the game's 52 marked card faces. [Running and testing the game](docs/practice-mode.md)

## Built with Kiro and credits

Kiro drove QRoker's spec-first design and core foundation across three specifications ([`.kiro/specs/`](.kiro/specs)), workspace steering rules ([`.kiro/steering/`](.kiro/steering)), and six command-only hooks ([`.kiro/hooks/`](.kiro/hooks)):

- **Core specs and implementation (`tasks.meta.json`)**: Kiro's `qroker-game` spec (37 tasks with execution history, 36 marked complete) built the frozen 52-card Optical V1 codebook, marker detection/decoding pipeline, and synthetic optical validation (including a 168,000-trial geometry sweep with zero false accepts and 63,024 bit-flip checks, documented with limits in [`OPTICAL-STATUS.md`](docs/optical/OPTICAL-STATUS.md)). Its `qroker-playable-game` spec (**63 tasks with execution history** in `tasks.meta.json`; **85 marked complete** in [`tasks.md`](.kiro/specs/qroker-playable-game/tasks.md) at `v0.3.2`; 58 with history and 76 complete at the archived `kiroween-2026-final` tag) built the pure TypeScript game engine, AI opponents, headless simulation harness, versioned offline save/resume persistence, localization, UI shell, placement interaction, Playwright E2E baseline, and CI workflow. A third spec (`qroker-optical-v2`) documents the Optical V2 proposal.
- **Ongoing Kiro specs, handoff, balance experiments, and verification**: Even during later iterations, Kiro authored the [Android companion handoff specification (sections 0–10)](docs/optical-v2/android-prototype-handoff.en.md), finalized the Rules v4 three-card and [deck-exhaustion specifications](docs/validation/deck-exhaustion-rule-verification.md), ran [Blind-mode and AI balance experiments](docs/validation/kiro-ai-completion-opportunities-results.md), and drafted the ScreenCheck playtest checklist. Project steering enforces seat-specific views (`boundaries.test.ts`), keeps private predictions out of shared views, and protects the frozen V1 codebook. On November 29 at 02:21 KST, Kiro's automatic `PostTaskExec` hook recorded `passed: true` after `typecheck:game` and `test:game` passed ([post-task verification report](docs/practice-mode-p1-report.md#task-222-re-verification-run-kiro-spec-task-2026-11-29)). Kiro also verified player handoffs, reveal timing, all 24 prediction submission orders at the engine level, and simultaneous multi-code scoring in Chromium, keeping engine and browser evidence separate.
- **Follow-up work with Codex, Antigravity and Claude Code**: Codex contributed follow-up acceptance tests, owner-approved rule and UI updates (Rules v4, Blind mode, match/scoring settings, unified settings, looping music with intros), the offline Android scorekeeper (through `0.2.30`), and release packaging. Antigravity contributed the three-tier AI (`BEGINNER`/`ADVANCED`/`EXPERT`), BGM/SFX controls, IndexedDB user-BGM persistence, seven default Google Flow BGM tracks, and post-Kiroween spec delta documentation. Claude Code revised the English wording, ordered score tables by standing, redesigned the result screen and prepared the `v0.3.1` and `v0.3.2` releases. Claude Code added the accessibility and keyboard tests and the Expert timing record. Kiro then verified tasks 23.1, 23.3, 23.4 and 24.3 against their acceptance criteria and checked them, noting which tool implemented each. Contribution records for each tool are kept distinct in the [development log](docs/kiroween-development-log.md).

[Kiro specs](.kiro/specs) · [Steering](.kiro/steering) · [Hooks](.kiro/hooks) · [Kiro judge summary](docs/submission/devpost-en.md#how-we-used-kiro) · [Post-task hook report](docs/practice-mode-p1-report.md#task-222-re-verification-run-kiro-spec-task-2026-11-29) · [Detailed Kiro test record (English)](docs/validation/kiro-private-guess-reveal-en.md) · [Development log](docs/kiroween-development-log.md) · [Post-Kiroween spec delta](docs/game/spec-delta.md)

The software is licensed under the GNU AGPL-3.0-only. Card illustrations, help artwork and sounds have their own credits. [Software license](LICENSE) · [Artwork and sound credits](docs/submission/credits.md)
