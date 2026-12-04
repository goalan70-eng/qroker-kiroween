# QRoker

> Designed and iteratively verified with **Kiro** ([specs](https://github.com/goalan70-eng/qroker-kiroween/tree/v0.3.3/.kiro/specs), [steering](https://github.com/goalan70-eng/qroker-kiroween/tree/v0.3.3/.kiro/steering), [hooks](https://github.com/goalan70-eng/qroker-kiroween/tree/v0.3.3/.kiro/hooks)).

## Elevator pitch
Four QRoker playing cards have a secret at the point where their marked corners meet. Place a card, complete the pattern, and predict the sum before anyone sees the answer.

![Four marked cards meet at the center to form one optical code. Their ranks sum to 28.](https://raw.githubusercontent.com/goalan70-eng/qroker-kiroween/v0.3.3/docs/submission/four-corners.png)

## Category
Frankenstein

## What it does
QRoker connects a tabletop pattern, a browser strategy game, and an offline Android reader. Four players share a board. Each card has fragments of a custom optical marker printed in two corners. When four fragments meet, everyone privately guesses the sum of those cards. In Normal mode the table reveals the cards and scores together. In Blind mode you can see your hand, while cards on the board stay face down. You can play solo against three AI players (**Beginner**, **Advanced**, or **Expert**) or pass one screen between people, with customizable match rules, editable scoring, and built-in or user-uploaded music.

## How we built it
The TypeScript engine tracks placement, orientation, guesses, and scores. It supplies a separate view for each seat so the shared display can hand off between players. The Android companion (`0.2.32`) reads the joined marker from a single camera capture and locks the four card IDs. You can lower your phone before entering your guess, edit the scoring table, or switch between points and error-distance display. Two codes with the same sum are still distinct, and scanning the same four cards twice does not award points twice.

## How we used Kiro

The English specification change log explains how the released game differs from the original Kiro baseline. [English specification change log](https://github.com/goalan70-eng/qroker-kiroween/blob/v0.3.4/docs/game/spec-delta.en.md)
Kiro drove QRoker’s spec-first architecture and core implementation across three specs, two steering files, and six command-only hooks, with Kiro’s task execution records preserved directly in `tasks.meta.json`:

- **Optical V1 & core game foundation (`qroker-game` & `qroker-playable-game`)**: The `qroker-game` spec (37 tasks with execution history in `tasks.meta.json`, 36 marked complete) defined the rules and built the frozen 52-card Optical V1 codebook, marker detection/decoding pipeline, and synthetic optical validation (including a 168,000-trial geometry sweep with zero false accepts and 63,024 bit-flip checks, with synthetic limits documented in `OPTICAL-STATUS.md`). The `qroker-playable-game` spec (**63 tasks with execution history** in `tasks.meta.json`; **85 marked complete** in [`tasks.md`](https://github.com/goalan70-eng/qroker-kiroween/blob/v0.3.3/.kiro/specs/qroker-playable-game/tasks.md) at `v0.3.3`; 58 with history and 76 complete at the archived `kiroween-2026-final` tag) turned those rules into browser requirements and built the pure TypeScript engine, AI opponents, headless simulation harness, versioned offline save/resume persistence, localization, UI shell, placement interaction, Playwright E2E baseline, and CI workflow. A third spec (`qroker-optical-v2`) records the Optical V2 proposal. [Specs](https://github.com/goalan70-eng/qroker-kiroween/tree/v0.3.3/.kiro/specs) · [Playable-game execution log (`tasks.meta.json`)](https://github.com/goalan70-eng/qroker-kiroween/blob/v0.3.3/.kiro/specs/qroker-playable-game/tasks.meta.json) · [Optical status](https://github.com/goalan70-eng/qroker-kiroween/blob/v0.3.3/docs/optical/OPTICAL-STATUS.md)
- **Ongoing specs, Android handoff & balance experiments**: Throughout later iterations, Kiro remained the specification and validation backbone—authoring the Android companion handoff design (sections 0–10), finalizing the Rules v4 three-card and deck-exhaustion specifications, designing and analyzing Blind-mode turn-order and AI code-completion experiments, and writing the ScreenCheck playtest checklist. [Android handoff](https://github.com/goalan70-eng/qroker-kiroween/blob/v0.3.3/docs/optical-v2/android-prototype-handoff.en.md) · [Rules v4 verification](https://github.com/goalan70-eng/qroker-kiroween/blob/v0.3.3/docs/validation/deck-exhaustion-rule-verification.md) · [AI completion study](https://github.com/goalan70-eng/qroker-kiroween/blob/v0.3.3/docs/validation/kiro-ai-completion-opportunities-results.md)
- **Steering & architecture boundaries**: The project steering file requires screens to receive a seat-specific view of the game. A boundary test enforces the import rule that keeps screens from reading the full game state. Steering also keeps private predictions out of shared views and protects the frozen V1 codebook. A separate steering file guides Optical V2 work. [Steering files](https://github.com/goalan70-eng/qroker-kiroween/tree/v0.3.3/.kiro/steering)
- **Hooks & verification.** On November 29 at 02:21 KST, Kiro's automatic `PostTaskExec` hook recorded `passed: true` after the game typecheck and game tests passed. As of November 24, the hook journal recorded 75 type checks triggered by file saves. Kiro verified all 24 prediction submission orders in the engine. In Chromium, it checked that predictions stayed private until reveal and that one placement completing two codes revealed both together and awarded 10 + 5 points. [Post-task verification report](https://github.com/goalan70-eng/qroker-kiroween/blob/v0.3.3/docs/practice-mode-p1-report.md#task-222-re-verification-run-kiro-spec-task-2026-11-29) · [Hook configurations](https://github.com/goalan70-eng/qroker-kiroween/tree/v0.3.3/.kiro/hooks) · [Kiro’s test record (English translation)](https://github.com/goalan70-eng/qroker-kiroween/blob/v0.3.3/docs/validation/kiro-private-guess-reveal-en.md)

After Kiro established the specs and core optical/web foundation, Codex handled follow-up acceptance tests, approved Rules v4 and UI/match-setting refinements (including Blind mode and looping music with intros), the offline Android scorekeeper (through `0.2.30`), and release packaging; Antigravity contributed three-tier AI (`BEGINNER`/`ADVANCED`/`EXPERT`), music and sound controls, saving user-uploaded music in the browser, seven default Google Flow music tracks, and the post-Kiroween spec delta document. Claude Code revised the English wording, ordered score tables by standing, redesigned the result screen and prepared the `v0.3.1` and `v0.3.2` releases. Claude Code added the accessibility and keyboard tests and the Expert timing record. Kiro then verified tasks 23.1, 23.3, 23.4 and 24.3 against their acceptance criteria and checked them, noting which tool implemented each. All tool contribution records are kept distinct. [Development log](https://github.com/goalan70-eng/qroker-kiroween/blob/v0.3.3/docs/kiroween-development-log.md)

## What we learned
A correct score is only half of a working turn. Showing it one action too soon gives the next player the answer. For the physical version, keeping a code locked after the phone moves matters just as much as recognizing it in the first place.

## Try it

The public `v0.3.4` browser build centers desktop standings and reveal panels. The wait for AI predictions is capped at half a second. The Android scorekeeper is version `0.2.32`.

[Play online](https://goalan70-eng.github.io/qroker-kiroween/) · [Download offline HTML](https://github.com/goalan70-eng/qroker-kiroween/releases/download/v0.3.4/QRoker.html) · [Download Android APK](https://github.com/goalan70-eng/qroker-kiroween/releases/download/v0.3.4/QRoker-Offline.apk)
Start with the default table to play against three AI opponents. Select a hand card, choose a marked square sharing an edge with a card already on the board, and press the check mark. To see a reveal in two placements, follow the two-move walkthrough (seed `1`). The Android download is for keeping one person’s score with QRoker-marked cards. [Two-move walkthrough](https://github.com/goalan70-eng/qroker-kiroween/blob/v0.3.4/docs/practice-mode.md#make-your-first-code-in-two-moves)

## Built with
Kiro, TypeScript, Vite, Java, Android Camera2, Playwright, Vitest, fast-check.

## Pre-existing materials
The traditional playing-card faces are based on Adrian Kennard’s public-domain designs. Card-handling sounds include CC0 recordings, and the seven default music tracks were created with Google Flow. [Credits](https://github.com/goalan70-eng/qroker-kiroween/blob/v0.3.3/docs/submission/credits.md)
