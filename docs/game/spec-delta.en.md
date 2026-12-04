# QRoker specification baseline and changes after Kiroween

Based on `v0.3.3`, the public and submission release as of December 5, 2026. [Korean original](spec-delta.md)

The `v0.3.4` submission candidate centers standings, prediction entry, and reveals on the left side of the desktop board. The magnifier remains visible on the right during a reveal. AI prediction presentation now waits 20% of the configured time up to 500 ms, or 500 ms when prediction time is Unlimited. Placement timing follows the `v0.3.3` policy below.

## 1. How the specs are maintained

- The three specs under `.kiro/specs/` (`qroker-playable-game`, `qroker-game`, and `qroker-optical-v2`) preserve the original Kiroween submission baseline as a read-only record.
- This record and the other documents under `docs/` track post-submission specification changes, added features, implementation evidence for items without a checked box in `.kiro/`, and priorities and decisions for pending work.
- Verification records distinguish automated and synthetic tests (Node and happy-dom) from checks in a real browser, on a physical device, or with printed cards.

## 2. Approved changes and additions

| Item | Original `.kiro/specs/` baseline | Current implementation (`main`) | Decision and rationale | Main files and commits |
| :-- | :-- | :-- | :-- | :-- |
| **Beginner AI placement** | `qroker-playable-game` requirement 11.1 and `design.md` select uniformly from all legal placements. | Beginner prioritizes moves that can complete a code and falls back to random placement when no such move exists. | **Approved change.** Beginner takes obvious opportunities to complete a code. | `src/game/ai/random.ts` (`71e39b4`) |
| **Three AI difficulty levels** | The specification defines `BEGINNER`, `ADVANCED`, and `EXPERT`. | Setup offers all three levels with the original internal IDs and display labels. | **Matches the baseline.** Beginner placement follows the change above. | `src/game/ai/*`, `src/game/ui/setup-model.ts`, `src/game/i18n/strings/setup.ts` (`71e39b4`, `796178e`) |
| **Sound and music** | The original spec has no audio system. | The game has five sound effects, separate music and effects volume and mute controls, and seven built-in Google Flow tracks bundled as 96 kbps MP3s. Players can upload and remove music stored in IndexedDB (`qroker.user-bgm`, 30 MB limit). When storage is unavailable, including in some `file://` environments, uploaded tracks are available for the session. | **Approved addition.** The audio system preserves the offline and network boundaries covered by `src/game/boundaries.test.ts`. | `src/game/ui/game-audio.ts`, `src/game/ui/bgm-catalog.ts`, `src/game/ui/audio/bgm/`, `src/game/ui/user-bgm-store.ts`, `src/game/ui/audio-settings.ts`, `src/game/ui/components/audio-controls.ts` (`c307d01`, `73e4e32`, `54f46f7`) |
| **Offline play** | `qroker-playable-game` Task 25 specifies a Service Worker and PWA with `sw.js` and `manifest.webmanifest`. | `npm run build:standalone` produces the self-contained offline file `dist/QRoker.html`. | **Current distribution approach.** Task 25 can be implemented alongside standalone HTML if the hosted game needs mobile installation. | `scripts/build-standalone.mjs` |
| **Game table and results** | A basic web interface and a final scoreboard. | Live standings highlight the active seat and label the viewer's seat `You`. On desktop, the standings and prediction form share the same position and size. The results show the final rankings, scores by round, and reveal history. | **Approved addition.** Players can see standings and turn order at a glance, and the table layout stays steady when the prediction form opens. | `src/game/ui/screens/game.ts`, `table.css` (`7321b1e`, `6924062`, `7193a6e`) |
| **Turn timers** | Criterion 3 of `qroker-game` Requirement 7 calls for the AI to decide and execute within three seconds. | Human placement and prediction limits each accept 1–1000 whole seconds or Unlimited. The defaults are 20 seconds to place and 10 to predict. On timeout, the game chooses a random legal placement or submits a random prediction from 4 to 52 for each code. The AI waits 20% of the configured limit before deciding. With Unlimited, it waits 3 seconds to place or 0.6 seconds to predict. | **Approved timing policy.** The default placement wait is four seconds, which differs from the spec's three-second execution criterion. AI decision-time tests measure strategy execution. | `src/game/ui/controller.ts`, `setup-model.ts` (`7193a6e`, `008434e)), [AI timing measurements](ai-decision-time.md) |
| **First-prediction hint** | A basic prediction form. | The first prediction shows how to add the four cards in the 2×2 code and gives the values of A, J, Q, and K. Players can dismiss the hint while typing, or it closes after seven seconds. If browser storage is available, the same browser remembers that it has shown the hint. | **Approved addition.** If storage is unavailable, the hint appears once per running app instance. | `src/game/ui/screens/guess-entry.ts`, `app.ts` (`7193a6e`) |
| **Match settings** | `qroker-playable-game` OQ-16 and `qroker-game` 3.2 and 3.15 fix starting hands at three cards, the match target at five completed codes, and seat order at `P0` through `P3`. The scoring table is injected through configuration. | **Advanced settings** offers 1–10 starting cards (default 3), a target of 1–48 completed codes (default 5), editable scoring, and an editable empty-hand bonus. The separate **Play order** panel supports manual or randomized order. The original defaults and `RULES_VERSION = 4` still apply. Older saves without optional settings use the defaults. Existing 11- and 12-card saves can resume. The Android scorekeeper edits points by prediction error and records round scores. Players handle the empty-hand bonus themselves. | **Approved addition** since `v0.3.0`. The fixed-rule wording in the Kiro spec records the original baseline. | `src/game/core/types.ts`, `src/game/core/rules.ts`, `src/game/ui/screens/setup.ts`, `src/game/persistence/save-format.ts` (`b6166f5`) |
| **Physical-card companion** | `qroker-game` Requirement 9 and `qroker-optical-v2` plan integration after the web worker and Optical V2 milestones. | The standalone native Android scorekeeper is available as version `0.2.32`. | **Separate workstream.** The app demonstrates physical-card scanning and records a player's points. | [Android scorekeeper guide](../../prototypes/android-offline-companion/README.md) |

## 3. Implementation evidence and task status

This record preserves evidence for completed work alongside its checkbox status in `.kiro/`.

### `qroker-playable-game` Task 23 (`EXPERT` AI)

| Task | Implementation and evidence | Status as of December 1, 2026 |
| :-- | :-- | :-- |
| `23.1` Inference model and `EXPERT` strategy | `ai/unseen.ts`, `ai/bayesian.ts`, and `ai/bayesian.test.ts` (Antigravity) | Kiro verified and checked the task. |
| `23.2` Tuning parameters and ranking record | `ai/params.ts` | **Pending.** `ADVANCED` does not accept tuning parameters. The 200-game win-rate tests and results table for difficulty combinations are pending. |
| `23.3` `EXPERT` verification tests | Comparison tests by Antigravity. Claude Code added timing tests and the [measurement record](ai-decision-time.md). | Kiro verified and checked the task (`0df8f99`). |
| `23.4` Setup screen availability | `ui/screens/setup.ts` and `ui/smoke-expert.test.ts` (Antigravity) | Kiro verified and checked the task. |

- **Related commits** `71e39b4` and `796178e`.
- **Evidence** Automated tests in Node and happy-dom. Manual browser and physical-device verification are outside the scope of these records.

### `qroker-playable-game` Task 24.3 (Accessibility tests)

- **Implementation (Claude Code, December 1, 2026).** `ui/styles/tokens.test.ts` checks color contrast in the style tokens (4.5:1 for text and 3:1 for markers and boundaries). `ui/a11y-keyboard.test.ts` covers setup navigation order, arrow keys, Enter to confirm placement, Escape to close, a keyboard-only game, and English and Korean accessible names. The test helper `ui/testing/mount.ts` gained an `audio` option. This work changed test code only.
- **Status.** Kiro verified and checked Task 24.3 (`0df8f99`). Parent Task 24 remains open with Tasks 24.1, 24.2, and 24.4 pending.
- **Limits.** The contrast tests measure the values declared in `tokens.css`. Colors written directly in other stylesheets are outside their coverage. The keyboard and accessible-name checks run in happy-dom, where Tab navigation and Enter activation on buttons are simulated. Screen readers and physical devices were outside the test scope.

## 4. Pending work

### A. Browser game (`qroker-playable-game` P2 and P3)

1. **First priority — Task 24 (polish, accessibility, and responsive layout)**
   - `24.1` **Schematic Code View.** Show an SVG diagram of how the four card corners meet when a code is revealed (`core/schematic.ts`, `ui/components/code-overlay.ts`).
   - `24.2` **Toasts, motion, and mobile board zoom.** Add `toast.ts`, `motion.css`, and a 48 px board zoom control.
   - `24.4` **Automated responsive tests and checklist.** Add `responsive.test.ts` and `docs/responsive-checklist.md`. Task 24.3 is covered above.
2. **Second priority (optional) — Task 27 (simulation runner CLI and scoring decision)**
   - `sim/runner.ts`, `scripts/simulate.ts`, and `docs/simulation-plan.md`.
   - The default scoring table (`[10, 5, 4, 3, 2, 1]` with an empty-hand bonus of `5`) is marked `provisional: true` in code. The scoring decision is whether to tune the values after large simulation runs or finalize the current values.
3. **Third priority (depends on distribution) — Task 25 (Service Worker and PWA)**
   - `manifest.webmanifest`, `sw.js`, `scripts/build-sw.ts`, `pwa-register.ts`, `strings/pwa.ts`, and `docs/offline-checklist.md`.
   - Implement when the hosted game needs mobile home screen installation and offline cache updates. It can coexist with `dist/QRoker.html`.

### B. Physical cards and optics (`qroker-game` and `qroker-optical-v2`)

- **`qroker-game` (eight remaining Optical V1 items)**
  - `7.3–7.4` Degradation determinism and false-identification count tests.
  - `8.1–8.4` V1 print-sheet script (`scripts/render-print-sheet.ts`), physical camera protocol (`docs/optical/physical-test-protocol.md`), and physical verification.
- **`qroker-optical-v2` (planning draft, 0 of 62 tasks checked)**
  - The spec is a `PLANNING DRAFT`. Separate branches named `codex/issue-16-v2-m1~m3` hold the V2-M1 through M3 research records.
  - Optical V2 follows its own milestones, separate from the browser game feature branch (`feat/ai-three-tiers`).
