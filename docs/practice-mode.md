# Run and test the QRoker browser game

[Play online](https://goalan70-eng.github.io/qroker-kiroween/) · [Download the offline HTML (`v0.3.2`)](https://github.com/goalan70-eng/qroker-kiroween/releases/download/v0.3.2/QRoker.html) · [Game rules and scoring](../PROJECT_BRIEF.md)

The online game and download are from `v0.3.2`. The timer and live standings behavior below describes the current [development branch](https://github.com/goalan70-eng/qroker-kiroween/tree/main).

## Set up a game

Choose English or Korean and one to four human players. The remaining seats use local AI (**Beginner**, **Advanced**, or **Expert**). **Normal** starts with four visible cards. **Blind** keeps every board card face down and lets you choose how much to reveal after predictions. Use the **Seed** field to enter a number or word, and repeat the seed and seat setup to start with the same deal. Set the placement and prediction timers on the setup screen. Use the play-order panel to choose manual or random order and seating. Expand **Advanced settings** to change the starting hand size (`1–10` in the development build, default `3`), completed-code target (`1–48`, default `5`), or scoring table.

Open the table **Settings** panel to switch language, board orientation, music and sound volumes and mute, seven built-in looping tracks, or your own music. Uploaded music is saved in the browser when possible and otherwise lasts for the session.

Select a hand card and a legal square in either order, or drag the card onto the square. The check mark confirms the preview. Clubs and spades can rotate 180°. Arrow keys move between board spaces and Enter or Space selects. Each player submits a private prediction from 4 to 52 for every new code. Acknowledge the reveal to continue.

In the development build, the live standings highlight the active seat. The prediction form takes the standings panel's place when you need to enter a sum. The first prediction hint explains which four cards to add and the face-card values. You can dismiss it with × or let it close after seven seconds while you type. After the final move, the results show the final ranking, scores by round, and reveal history.

When sharing a device, pass it to the named player before opening the private hand or prediction screen. The game saves accepted actions when browser storage is available. Reload in the same browser and choose **Continue** to resume. The resumed turn starts a fresh countdown with the configured limit. Keep playing if a storage warning appears, but the latest turn might not survive a reload. Private game data can be read by someone who has access to the browser's saved data.

### Turn limits on the development branch

- Set each phase independently to a whole number from **1 to 1000 seconds** or **Unlimited**. The defaults are **20 seconds** to place and **10 seconds** to predict.
- If a human runs out of time, the game places a random card in a legal space or submits a random integer from **4 to 52** for each pending code. A human timer starts after the device handoff and, for predictions, after the AI submissions.
- AI waits **20%** of the configured time for the phase, which is **4 seconds** for placement and **2 seconds** for predictions at the defaults. If that phase is unlimited, the delays are **3 seconds** and **0.6 seconds**, respectively.
- The published `v0.3.2` build lets humans complete the action after the timer reaches zero.

## Make your first code in two moves

Start a new game in **Normal**, choose **4 human players**, and enter seed `1` in the **Seed** field. You can take all four seats yourself. Set both phases to **Unlimited** if you want to follow the walkthrough at your own pace.

1. Place the **6♣ on D3** upright and confirm. No code forms, so the first player draws one card.
2. Acknowledge the handoff. Place the **4♣ on E3**, rotate it **180°** and confirm. Those two cards now form a code with D4 and E4.
3. Enter **28, 25, 27 and 30** in the order the game requests the four predictions. Acknowledge each handoff. After the fourth submission the reveal shows the answer **28** next to **Sum** (6♣ + 4♣ + Q♦ + 6♠). The four predictions earn **10, 3, 5 and 4** points respectively.

## Build from source

Use Node.js 24 and npm. These commands build the current development version. Substitute `v0.3.2` for `main` to build the published version, or `kiroween-2026-final` to build the November 28 judging snapshot.

```sh
git clone --branch main https://github.com/goalan70-eng/qroker-kiroween.git
cd qroker-kiroween
npm ci
npm run build:standalone
```

- **Offline file:** open `dist/QRoker.html` directly in a browser. All artwork, sound effects and seven built-in music tracks are embedded in the file.
- **Static site (recommended for hosting):** run `npm run build` and serve the entire `dist/web/` directory. The hosted build loads only the core JS/CSS (~0.7 MB) and card artwork up front, fetching music tracks on demand. Run `npm run preview` to open the local preview URL printed by Vite.
- **Development:** run `npm run dev` and open the local URL. The standalone game includes artwork and effects.

## Run the checks

```sh
npm run typecheck
npm run check:codebook
npm run test:ci
npx playwright install chromium
npm run test:e2e
```

Vitest covers the engine, AI simulations and synthetic optics. Playwright exercises the browser UI. For a production-page run against the split `dist/web/` build (which excludes the dev-only `placement-playground.html`), first run `npm run build`. In PowerShell, set `$env:PLAYWRIGHT_PREVIEW = '1'`, run `npx playwright test desktop-layout.spec.ts game.spec.ts keyboard.spec.ts persistence.spec.ts turn-timers.spec.ts`, then clear it with `Remove-Item Env:PLAYWRIGHT_PREVIEW`. In a POSIX shell, run `PLAYWRIGHT_PREVIEW=1 npx playwright test desktop-layout.spec.ts game.spec.ts keyboard.spec.ts persistence.spec.ts turn-timers.spec.ts`. The [browser testing guide](browser-testing.md) describes the preview setup and scope.

The [detailed Kiro test record (English)](validation/kiro-private-guess-reveal-en.md) documents how the team tested private predictions and reveal timing. The [physical-card checklist](validation/offline-reader-real-device.md) covers capture, duplicate detection and persistence with the Android app and printed cards.

## Quick reference: start, build and test

Use Node.js 24 and npm. Run all commands from the repository root. Each script name below exists in `package.json`.

| Goal | Command |
|------|---------|
| Install dependencies | `npm ci` (or `npm install`) |
| Start the dev server | `npm run dev` (Vite, default URL `http://localhost:5173/`) |
| Build the hosted game | `npm run build` (type-checks `tsconfig.game.json`, then writes `dist/web/`) |
| Preview the build | `npm run preview` (Vite, default URL `http://localhost:4173/`) |
| Serve `dist/web/` yourself | Serve the whole `dist/web/` directory with any static server, for example `npx serve dist/web`. Assets use relative paths (`base: './'`), so a sub-path works. |
| Build the offline HTML file | `npm run build:standalone` (writes `dist/QRoker.html`) |
| Full unit and property suite | `npm run test:ci` (use this, not bare `npm test`) |
| Game tests only | `npm run test:game` |
| One test file | `npx vitest run src/game/core/<file>.test.ts` |
| Browser tests | `npx playwright install chromium`, then `npx playwright test` (`npm run test:e2e` is the same) |
| Type-check, optical and tooling | `npm run typecheck` |
| Type-check, game (includes `src/game/ui` and `src/game/pwa`) | `npm run typecheck:game` |

Notes:

- Two optical tests can time out when the CPU is busy. Rerun them alone before treating the failure as real. Do not raise timeouts.
- Browser tests against the production build: run `npm run build`, then set `PLAYWRIGHT_PREVIEW=1` as described under "Run the checks".
- Game simulations read the number of seeds from `E2E_SEEDS` (default 200).

## Enter a seed

On the setup screen the **Seed** field (labelled **시드** in Korean) accepts a number or a word. The same seed with the same seats and options gives the same deal and the same AI choices for the same sequence of actions. **Random seed** fills in a new value. The seed of a running game is shown on the game screens, so a game can be replayed. An empty seed is rejected with a message.

## Game rules in this build (`RULES_VERSION = 4`)

- 52 cards, an 8×8 board, four seats. D4, E4, D5 and E5 start as neutral cards. The starting 2×2 group never scores.
- By default, each seat starts with 3 cards and the draw pile holds 36. The development setup allows 1–10 starting cards, leaving at least eight cards in the draw pile. Existing saves with 11 or 12 starting cards can still resume. A seat that places a card without forming a code draws one card, starting from the first placement.
- A placement that forms a new 2×2 code starts private predictions from all four seats, then a simultaneous reveal. Several codes from one placement are predicted and scored as one batch.
- The game ends when a code-completing placement empties the placer's hand, when a draw takes the last pile card (at once, at the current scores, no bonus), or when the target number of distinct codes is reached (**5** by default, configurable `1–48` in setup; the whole last batch is scored first). Only a player who emptied their hand by a code placement receives the hand-empty bonus.
- Ties share a rank (1, 1, 3, 4).
- Older saves omit the new optional setup fields (`startingHandSize`, `completedCodeLimit`, `turnOrder`, custom `scoring`) and continue to replay with the default rules.

## Provisional scoring notice

Score values are a development placeholder. The game shows the label **provisional scoring** (**임시 점수 규칙** in Korean) and the help screen says the point values may change. The current configuration uses the reward table `[10, 5, 4, 3, 2, 1]` by prediction error and a hand-empty bonus of 5. Both are configurable in the engine's `ScoreConfig`. No balance claim is made. Final values are decided after simulation.

## Privacy: hot-seat is an honor system

Sharing one screen between several human players is protected only by an honor system. The game shows a pass-device screen before each private hand or prediction screen. That screen does not stop a determined person who holds the device.

Saves are **not encrypted and not secret**. A save holds the seed and every accepted action, including predictions that have not been revealed. It is stored in `localStorage`, and anyone with access to the browser profile or its developer tools can read it. Do not treat a save as protected from a local user.

## Identity visibility options

| Option | Where | Effect |
|--------|-------|--------|
| `OWNER_ONLY` (**Normal**, default) | Setup | Only the player who placed a card sees it until the code containing it is revealed. After the reveal, the four cards of the code stay face up for everyone. |
| `BLIND` (**Blind**, correct sum and points) | Setup, Blind feedback list | Every board card stays face down for everyone, through the final history. After a reveal, players learn the hidden sum and the points. |
| `BLIND_SCORE_ONLY` (**Blind**, points only) | Setup, Blind feedback list | Like `BLIND`, but players learn only the points, not the sum. |
| `FACE_UP` | Engine only | All placed cards are public. It is kept for compatibility and is **not** offered on the setup screen. The development playground (`src/game/ui/dev/placement-playground.ts`) accepts `?vis=OWNER_ONLY` or `?vis=FACE_UP`, with `?seed=<n>` and `?lang=ko|en`. |

## Open Questions and provisional defaults

These come from `.kiro/specs/qroker-playable-game/requirements.md`. A provisional default is a working choice, not a final decision.

| ID | Question | Current default |
|----|----------|-----------------|
| OQ-1 | Hidden-identity handling | Setup offers Normal (`OWNER_ONLY`) and Blind. `FACE_UP` stays in the engine only. |
| OQ-2 | Orientation of the 4 neutral cards | All at 0°. |
| OQ-3 | Valid starting four cards | Closed. The starting group never scores, opens no predictions and counts zero toward the code limit. No redeal. |
| OQ-4 | First-round draw exemption | Resolved by the owner. No exemption: the draw rule applies from the first placement. |
| OQ-5 | First seat, direction, and whether the placer predicts | Defaults to `P0` first in increasing order (`P0..P3`); setup also supports manual or randomized turn order. All 4 seats predict, including the placer. |
| OQ-6 | Numbering of tied ranks | Competition ranking (1, 1, 3, 4). |
| OQ-7 | UI framework and bundler | Vite, no UI framework. |
| OQ-8 | Number of AI players | 3 AI plus 1 human by default. Setup allows 1 to 4 human seats. |
| OQ-9 | Localization | Korean and English. |
| OQ-10 | Score table and hand-empty bonus | Default `[10, 5, 4, 3, 2, 1]` and bonus 5, editable per match in setup; final balance decision still open. |
| OQ-11 | Headless DOM test environment and browser tests | `happy-dom` per test file, plus Playwright for real-browser checks. `happy-dom` is not a real browser. |
| OQ-12 | Depth of the code visualization | Schematic only. No pixel rendering through the optical module. |
| OQ-13 | Third AI tier | `BEGINNER`, `ADVANCED`, and Bayesian `EXPERT` all ship now (see [spec-delta.md](game/spec-delta.md)). |
| OQ-14 | Disclosure of prediction values after the game | Never disclosed. |
| OQ-15 | Board row direction | Row 1 at the top. |
| OQ-16 | Hand size and shared code limit | Defaults are `HAND_SIZE = 3` and `COMPLETED_CODE_LIMIT = 5` for `RULES_VERSION = 4`; the development setup allows 1–10 cards and 1–48 codes for new games. |

The design also leaves one open question for the owner: whether to hide the seed while a game is in progress. The default is to display it.
