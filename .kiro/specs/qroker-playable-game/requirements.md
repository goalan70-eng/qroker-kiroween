# Requirements Document

## Introduction

This spec covers the QRoker game engine and the browser Practice Mode as a playable product: one human (or several hot-seat humans) plus offline AI opponents play a complete game on an 8×8 Board, from seeded dealing to final ranking, in a mobile-friendly, offline-capable web app.

It is a NEW spec that sits beside `.kiro/specs/qroker-game/`. It does not copy or change the approved gameplay rules. Where a rule is restated, the text cites the approved source as "qroker-game Requirement N.M". The approved requirements that this spec implements are qroker-game Requirements 1–4, 6–8, 10 and 11. Requirement 9 (Scoring Companion) is deferred. Requirements 5 and 12–16 (optical marker system) are out of scope and the optical module `src/optical/**` is not a dependency of this spec.

Score values are undecided (docs/open-decisions.md item 7). This spec therefore defines a clearly labelled development placeholder `ScoreConfig` and makes no balance claim. Where the approved documents are silent or inconsistent, this spec records an Open Question with a provisional default (see the end of this document) and never decides silently.

Scope, in priority order:

1. 52-card deck and deterministic seeded dealing.
2. 8×8 Board and legal placements.
3. Card orientation and Composite Code detection with duplicate prevention.
4. Turn management and drawing rules.
5. Private Guess collection and simultaneous reveal.
6. Configurable scoring (injected) and game termination.
7. Three offline AI opponents with information isolation.
8. Complete playable browser UI.
9. Mobile responsiveness, offline support (Service Worker, PWA basics) and save/resume.

---


## Amendment 3 (2026-12-04): alignment with the implementation on `main` at `4e2589c`

Documentation only. The Kiroween text below is kept as written; where it differs from the current browser game, the statements in this section supersede it for the current implementation and each superseded criterion carries a pointer here. Edit by Kiro with the owner's authorization; implementation by Codex, Claude Code and Antigravity (attribution per item is in `docs/kiroween-development-log.md` and the commit labels, not in this section). Released references: `v0.3.2` is the last published build (online game, `QRoker.html`, Android `0.2.32`); `kiroween-2026-final` is the November judging snapshot. Both are historical release references. The numbered items are `A3-1` to `A3-8`. Evidence classes: "code" means the source was read; "Node/happy-dom test" and "Playwright (Chromium)" name the automated test layer that covers the behavior. No item below was verified on a real phone, a printed card or a screen reader.

**A3-1. AI timing (supersedes 11.6; clarifies 11.5).**
- The 3000 ms limit of 11.5 bounds the computation of one AI decision. The test is `AI decision time` in `src/game/ai/ai.properties.test.ts`: it calls `performance.now()` around one `choosePlacement` or `chooseGuesses` call of every registered tier (BEGINNER, ADVANCED, EXPERT) in headless Node, on 80 or 81 sampled decisions per tier, outside the DOM, the controller and any scheduler. `bayesian.test.ts` adds 508 timed EXPERT decisions from 12 complete games. Measurements are in `docs/game/ai-decision-time.md` (largest single decision 3.1 ms, synthetic, one development machine). They say nothing about a browser or a phone.
- The presentation pause is a separate policy, set in `ui/controller.ts` (`scheduleNext`, `AI_DELAY_MS`, `AI_TURN_TIME_FRACTION = 0.2`, `AI_FOLLOW_UP_DELAY_MS = 600`). Before an AI Seat places a card the controller waits 20% of the configured placement limit; before AI predictions it waits 20% of the configured prediction limit. At the defaults (20 s and 10 s) that is 4 s and 2 s. If the placement phase is Unlimited the wait is 3 s (`AI_DELAY_MS`); if the prediction phase is Unlimited it is 0.6 s. Any other AI step (for example the automatic acknowledgement of a game with no human Seat) waits 0.6 s. The pause is not capped at 1 s and decision time plus pause is not kept within 3 s. Evidence: Node/happy-dom `ui/controller.test.ts` (delays 4000, 2000, 3000 and 600 ms); commits `6924062`, `008434e`.
- Conflict with `qroker-game` Requirement 7.3 read literally ("decide and execute ... within 3 seconds"): recorded as OQ-18 for the owner.

**A3-2. Human turn limits (new behavior; no earlier requirement).**
- The setup screen has two independent limits, placement and prediction. Each accepts a whole number of seconds from 1 to 1000 or Unlimited (`MAX_TURN_SECONDS = 1000`, `validTurnSeconds` in `ui/setup-model.ts`). The defaults are 20 s (placement) and 10 s (prediction). The two values are setup preferences (`placementSeconds`, `predictionSeconds`), not game configuration, so they are not in the replay envelope of a save and do not change `RULES_VERSION`.
- When a human clock reaches zero the controller acts for that seat (`syncHumanTimeout` in `ui/controller.ts`): it places a random card from the seat's hand on a random legal cell at 0°, or it submits the random-strategy prediction, an integer from 4 to 52 for every pending code, through the normal `dispatchHuman` path. A timeout therefore produces the same accepted `PLACE` or `SUBMIT_GUESSES` Action as manual input. The random choices use the seat's decision seed, so they are reproducible from the log.
- When the clock starts: for placement, when it is the viewer's turn and no Pass_Device_Gate is shown (a gate stops the clock until the next player takes the device); for prediction, when the viewer is still to submit, no gate is shown and no AI Seat still has to submit, so the human clock starts after the AI predictions. The countdown is shown beside the score or on the prediction form.
- Resume limitation (existing): a save holds the Seed and the accepted Action log only. After "Continue" the log is replayed and the resumed human turn gets a fresh countdown with the configured limit. The remaining time of the interrupted turn is not stored.
- Evidence: Node/happy-dom `ui/controller.test.ts`, `ui/setup-model.test.ts`; Playwright (Chromium) `e2e/turn-timers.spec.ts` (input limit to 1000, per-seat clock after handoff, expiry places one legal card, Unlimited per phase). The published `v0.3.2` build still lets a human act after the timer reaches zero; the behavior above is on `main` only (commits `7193a6e`, `4e2589c`).

**A3-3. BEGINNER placement (supersedes the BEGINNER row of design "AI strategies" and tasks 12.2).** BEGINNER chooses uniformly at random within the highest-priority non-empty pool of legal placements: (1) placements that definitely complete a 2×2 code, meaning all four cards are visible to the AI and fit their slots; (2) otherwise placements that potentially complete a code, meaning the three other cells are filled, the visible cards fit, and every hidden member has at least one compatible unseen card; (3) otherwise every legal placement. One draw of the seeded decision generator makes the choice. BEGINNER predictions stay uniformly random integers from 4 to 52 per code. Evidence: code, `src/game/ai/random.ts` header and `classifyQuad`; commit `71e39b4`; recorded in `docs/game/spec-delta.md` as an approved change.

**A3-4. Match configuration (supersedes the "fixed rules" text of OQ-16 and the setup list of 15.1).**
- Setup offers two expandable panels in addition to the main controls. The separate **Play order** panel (`details.setup-order-panel`) sets the turn order: default `P0` to `P3`, manual selection, or randomized order and seating. The **Advanced settings** panel (`details.setup-advanced`) sets starting hand size 1 to 10 (default 3; the browser setup cap is 10, enforced by `SETUP_LIMITS.startingHandSize.max = 10` in `ui/setup-model.ts`; the engine and save format still accept up to 12 for legacy saves), completed-code target 1 to 48 (default 5), and an editable score table and empty-hand bonus. Validation: `STARTING_HAND_RANGE`, `COMPLETED_CODE_RANGE` in `core/types.ts`; `SETUP_LIMITS` in `ui/setup-model.ts`; `validateGameConfig` in `core/rules.ts`; the setup screen in `ui/screens/setup.ts`.
- `RULES_VERSION` stays 4. `startingHandSize`, `completedCodeLimit` and `turnOrder` are optional keys of the game configuration and of the save envelope (`persistence/save-format.ts`, `readConfig`); an absent key means 3 cards, 5 codes and order `P0` to `P3`. A save written without the keys therefore replays under the same defaults (code reading; no old-save replay was run for this amendment). Saves of rules versions 3 and earlier remain in their own storage keys and are not resumed (`docs/game/save-format.md`).
- The rules themselves are unchanged for every setting: the same draw rule from the first placement, no draw after a code placement, the game ends when a code-completing placement empties the placer's hand, when a draw takes the last card of the draw pile (at once, current scores, no bonus), or when the shared count of distinct codes reaches the target (the whole last batch is scored first, so the count can pass the target), and only the player who emptied their hand by a code placement gets the bonus, once. Engine evidence: `core/engine.ts` steps 6 to 9 (`endsGame`, no-code hand-empty end, `deck.length === 0` end). Initial draw pile size is `52 − 4 − 4 × hand size` (36 at the default hand size of 3; 8 at the browser-setup maximum of 10). The default configuration is still the approved `RULES_VERSION = 4` game.

**A3-5. Browser table and final screen (supersedes 14.7 and 14.8 as written; clarifies 15.3).**
- Live standings: during a game the table shows a standings table (seat name and kind, cumulative score, hand count) built from the `PlayerView`. The active seat is highlighted in `PLACEMENT` with a text marker and the class `is-active`, and the viewer's own row is labelled `You` (`ui/components/scoreboard.ts`, `ui/screens/game.ts`, `standings: { viewer }`). Commit `6924062`.
- Shared region: the standings and the prediction form are mounted in the same slot (`playInfoSlot`) of the game screen; the form replaces the standings while a human enters a sum and the standings return afterwards (`ui/screens/game.ts`). The Playwright spec `e2e/desktop-layout.spec.ts` checks the frame, the board, the hand, the seat rows and the toolbar controls at 1024×576, 1280×800 and 1920×800. It does not compare the box of the standings with the box of the form, so the claim "same position and size" rests on the shared slot and on the CSS, not on a measured assertion (`docs/game/spec-delta.md` states it as approved).
- Scoreboard on every game screen (14.7): the scoreboard component is shown during placement, waiting, prediction and reveal. It is removed on the final screen, which instead shows the ranking and final scores. 14.7 is not met on the final screen as written; the final screen's content is the replacement.
- Final screen: final ranking with shared ranks, the scores by round (`ui/components/round-scores.ts`) and the full reveal history (`ui/screens/end.ts`). Commit `7321b1e`.
- Provisional-scoring banner (14.8): the banner component still renders from `rules.scoreConfig.provisional`, which is `true` for the default and any edited table, but the game screen's banner slot is hidden by CSS (`.game-banner-slot { display: none }` in `ui/styles/table.css`) and `e2e/desktop-layout.spec.ts` asserts it hidden at desktop sizes. A visible banner on every game screen is therefore not what a player sees today. The help overlay receives the same flag. Recorded as OQ-19 for the owner.
- First-prediction hint: before a human's first prediction ever, the form shows a hint that explains which four cards to add and the values of A, J, Q and K (`guess.firstTip`). It closes with the × button or by itself after 7 seconds (`FIRST_TIP_DURATION_MS = 7000`), including while the player is typing; the input stays usable. Once shown it is not shown again. With browser storage the "seen" mark is stored under `qroker.practice.first-guess-tip-seen`, so it is shown once per browser. Without usable storage the mark is kept in the running app instance, so the hint appears once per page load. Evidence: code (`ui/app.ts` `claim`, `ui/screens/guess-entry.ts`); Node/happy-dom `ui/screens/guess-entry.test.ts`. Commit `7193a6e`.

**A3-6. Offline and distribution (clarifies Requirement 19; Task 25 stays pending).** The current offline route is a single self-contained file, `dist/QRoker.html`, built by `npm run build:standalone` (`scripts/build-standalone.mjs`), with artwork, sound effects and seven built-in music tracks embedded. The hosted build (`npm run build`, `dist/web/`) loads assets over the network and fetches music on demand. There is no web app manifest, no `sw.js`, no `scripts/build-sw.ts`, and no `src/game/pwa/`, so the Requirement 19 criteria on a Service_Worker, caching, update prompt and installation (19.1 to 19.6) are not implemented. The static no-network scan (19.7) is the boundary test in `src/game/boundaries.test.ts`. Tasks 25.1 to 25.4 remain unchecked.

**A3-7. Physical play and optics (separate track; no change to this spec's scope).** The Android companion (`prototypes/android-offline-companion`, published as `0.2.32`) locks the identities of four marked cards, takes one player's prediction and records that player's round points on the device. It does not run the game, does not enforce turns or the end of the game, and does not record the empty-hand bonus. The five printed-card checks of `docs/validation/offline-reader-real-device.md` have not been run on a real device with `0.2.32`, `0.2.31`, `0.2.30` or `0.2.27`; the optical results are synthetic-image results. `src/optical/codebook.v1.json` is unchanged. Optical V2 (`.kiro/specs/qroker-optical-v2/`) is a planning draft with no completed tasks.

**A3-8. Pending work that this amendment does not close.** AI tuning hooks and tier win-rate record (task 23.2), the schematic code view (24.1), toast, motion and zoom (24.2), responsive verification assets (24.4), the simulation runner and score-table decision (task 27), the Service Worker and PWA (task 25), P2 acceptance (26.1) and the physical-card and Optical V2 work stay open. Current implementation of one feature does not complete a broader task.

## Glossary

- **Game_Engine**: The pure, DOM-independent TypeScript module under `src/game/core/` that holds all rules. Its main entry points are `newGame` and `reduce`.
- **Game_State**: The complete, sealed state of one game, including hands, deck order, pending Guess values and Hidden_Sum values. It is never handed to AI_Player or to screen components.
- **Action**: A request to change the Game_State. The kinds are `PLACE`, `SUBMIT_GUESSES` and `ACK_REVEAL`.
- **Action_Log**: The ordered list of all accepted Actions of one game.
- **Result**: The outcome of an engine operation, either `{ ok: true, value }` or `{ ok: false, error }`, where `error.code` is a member of the closed Error_Code set.
- **Error_Code**: One of the engine rejection codes defined in the design (for example `OUT_OF_BOUNDS`, `OCCUPIED`, `NOT_ADJACENT`, `INVALID_ORIENTATION`, `CARD_NOT_IN_HAND`, `GUESS_OUT_OF_RANGE`).
- **Seed**: An unsigned 32-bit integer that fully determines shuffle and dealing, and with the Action_Log fully determines a game.
- **Seeded_Random**: The engine's own deterministic pseudo-random number generator (PRNG). It is the only source of randomness in `core/` and `ai/`.
- **CardId**: A string of the form `<Suit>-<Rank>`, for example `H-7`, `S-10`, `D-A`. Suit is one of `H`, `D`, `C`, `S`. Rank is one of `A`, `2`–`10`, `J`, `Q`, `K`. The convention matches the card keys used by the optical module, but the engine defines its own type and does not import that module.
- **Seat**: One of the 4 player positions `P0`–`P3`. Each Seat is a human Seat or an AI Seat.
- **Hand**: The cards held privately by one Seat. Each Seat starts with 3 cards (owner decision on the three-card rules).
- **Completed_Code_Count**: The number of distinct, eligible Composite_Codes completed on the table so far, shared by all Seats, equal to the length of `scoredGroups` (qroker-game Glossary). The starting neutral group is not counted. Guess submissions and Prediction_Batches do not change it.
- **Neutral_Card**: One of the 4 cards placed on D4, E4, D5, E5 at the start. Neutral_Cards have no owner.
- **Quad_Key**: The public identifier of a 2×2 group, equal to the notation of its top-left cell (for example `D4`). It contains no card identity.
- **Group_Id**: The internal identifier of a Quad_Group, the sorted set of its 4 CardIds serialized as in qroker-game Requirement 4.3. It is sealed and never part of a Player_View while cards are hidden.
- **Prediction_Batch**: The set of all Composite_Codes newly formed by one placement. All Seats submit a Guess for every code of the batch, and the batch is revealed once (qroker-game Requirement 6.5).
- **Player_View**: The per-Seat projection used for game decisions. It includes the viewer's Hand and the information permitted by the active visibility mode. The renderer also receives card-back artwork as described in 10.1.
- **View_Projector**: The function `viewFor(state, viewer)` that derives a Player_View from a Game_State.
- **Identity_Visibility**: Normal (`OWNER_ONLY`) and Blind are the two setup modes. Blind offers `BLIND` (sum and scores) and `BLIND_SCORE_ONLY` (scores only). The engine also supports `FACE_UP` for compatibility.
- **ScoreConfig**: The injected configuration `{ rewardByError: number[]; handEmptyBonus: number }` (qroker-game design, ScoreEngine).
- **DEV_PLACEHOLDER_SCORE_CONFIG**: The single named constant holding the provisional development ScoreConfig. It carries the flag `provisional: true`. Its numeric values are not a balance claim.
- **Reveal_Result**: The result of a scored Prediction_Batch as projected for display. Each code has a Quad_Key. Its visible cards and sum depend on Identity_Visibility (10.4–10.5). Earned and cumulative scores are public per Seat for the batch. Guess values are private.
- **Pass_Device_Gate**: A full-screen interstitial shown before the screen of a human Seat is displayed to that Seat, so that the previous human Seat's private information is not visible.
- **Browser_Practice_Mode**: The complete browser game defined by this spec (qroker-game Requirement 8).
- **Practice_UI**: The DOM-based user interface layer under `src/game/ui/`.
- **AI_Player**: A non-human Seat driven by an offline strategy (qroker-game Requirement 7).
- **Difficulty_Label**: The user-visible name of an AI strategy tier: `BEGINNER`, `ADVANCED`, `EXPERT`.
- **Work_Budget**: A deterministic cap, expressed as a count of evaluated candidates, on the computation of one AI decision.
- **Save_Envelope**: The versioned JSON document written to `localStorage` for one in-progress game.
- **Localizer**: The string-table module that maps string keys to Korean or English text.
- **Service_Worker**: The browser caching mechanism for offline access (qroker-game Glossary).
- **Simulation_Runner**: The component that plays many headless games with an injected ScoreConfig and reports statistics (qroker-game design, GameSimulator).
- **Milestone_P1**: The minimal end-to-end playable milestone defined in tasks.md.
- **Schematic_Code_View**: A rule-level drawing of a Composite_Code that shows which corner of each card carries a fragment and which corner is the Inward_Corner. It does not draw optical pixel patterns.
- **Placement_Draft**: The temporary, UI-only record of the unconfirmed placement choice of the active human Seat. It holds a target cell (or none), a card of that Seat's own Hand (or none), and a draft orientation of 0 or 180. It is not part of the Game_State and not part of the Action_Log until the placement is confirmed.
- **Drag_Gesture**: A pointer movement that starts on a Hand card of the active human Seat and moves farther than the movement threshold defined in the design, so that the interaction is a drag and not a tap.
- **Edge_Adjacent_Cell**: A cell inside the 8×8 grid that is empty and shares at least one full grid edge with a cell that holds a card. The Edge_Adjacent_Cells of a Board are the cells that `legalCellsFor(view)` lists and that the Placement_Validator accepts (Requirement 3 Criterion 2).
- **Rotation_Control**: The control labelled "180° rotation" (Korean "180° 회전") that switches the draft orientation of a Placement_Draft between 0 and 180.
- **Meaningful_Rotation**: The property of a card identity that rotating the card by 180° changes its printed fragment-corner arrangement in the Fragment_Layout. It is true for clubs and spades and false for hearts and diamonds (Requirement 4 Criterion 2).

Terms defined in qroker-game (Board, Card, Card_Value, Quad_Group, Composite_Code, Hidden_Sum, Guess, Score, Placement_Action, Card_Orientation, Inward_Corner, Suit_Group, Fragment_Layout, Draw_Rule, Hand_Empty_End, Code_Limit_End) keep their approved meaning, as amended by the owner's three-card rules (qroker-game requirements, Amendment).

---

## Requirements

### Requirement 1: Card Catalog and Card Identifiers

**User Story:** As a developer, I want a single canonical 52-card catalog with stable string identifiers, so that dealing, hands, the Board and later optical integration all refer to the same card names.

#### Acceptance Criteria

1. THE Game_Engine SHALL define the deck as exactly 52 distinct cards, the 13 ranks A, 2–10, J, Q, K in each of the 4 suits H, D, C, S, with no jokers (qroker-game Requirements 1.1 and 1.3).
2. THE Game_Engine SHALL represent each card by a CardId string of the form `<Suit>-<Rank>`, such that the 52 CardIds are pairwise distinct.
3. THE Game_Engine SHALL map Card_Value as A=1, 2–10=face value, J=11, Q=12, K=13 (qroker-game Requirement 1.1).
4. WHEN a string is parsed as a CardId, THE Game_Engine SHALL accept the string if and only if the string equals one of the 52 CardIds, and SHALL otherwise return the Error_Code `INVALID_CARD_ID`.
5. FOR ALL 52 CardIds, formatting the parsed suit and rank SHALL reproduce the original CardId string (round-trip property).
6. THE Game_Engine SHALL expose the 52 cards in one fixed canonical order (suits H, D, C, S; ranks A through K), and the order SHALL NOT change between releases without a rules-version increment.

---

### Requirement 2: Deterministic Seeded Dealing

**User Story:** As a player and as a tester, I want every game to be reproducible from a seed, so that I can replay interesting games and so that automated tests are stable.

#### Acceptance Criteria

1. THE Seeded_Random SHALL produce an identical sequence of values for an identical Seed, and SHALL be implemented inside `src/game/core/` without importing `src/optical`.
2. WHEN `newGame` is called with a Seed and a game configuration, THE Game_Engine SHALL shuffle the 52 cards with a Fisher–Yates shuffle that consumes only Seeded_Random, place 4 Neutral_Cards on D4, E4, D5 and E5, deal 3 Hand cards to each of the 4 Seats, and keep the remaining 36 cards as the deck (draw pile) (qroker-game Requirements 3.1 and 3.2).
3. FOR ALL Seeds, THE Game_Engine SHALL deal 16 pairwise-distinct cards (4 neutral plus 12 Hand cards) and 36 deck cards, and the union of the three zones SHALL equal the 52-card catalog (qroker-game design Property 7).
4. FOR ALL game configurations, calling `newGame` twice with the same Seed and configuration SHALL return deeply equal Game_State values.
5. WHEN the user supplies seed text, THE Seed_Parser SHALL map a decimal integer in the range 0 to 4294967295 to that integer, SHALL map any other non-empty text to an unsigned 32-bit integer by a documented, deterministic hash, and SHALL map text that is empty or whitespace only to the Error_Code `SEED_EMPTY`.
6. THE Game_Engine and the AI_Player modules SHALL NOT call `Math.random`, `Date`, `performance.now` or `crypto`, so that all randomness derives from the Seed.
7. WHEN the Practice_UI starts a game without a user-supplied seed, THE Practice_UI SHALL draw a Seed from the browser's cryptographic random source, display the Seed on the game screen, and pass the Seed to `newGame`.
8. THE Game_Engine SHALL include a golden test fixture that records the full initial deal for at least one fixed Seed, so that an accidental change of shuffle, order or deal sequence fails a test.

---

### Requirement 3: Board and Legal Placement

**User Story:** As a player, I want the Board to enforce the placement rules exactly, so that no illegal move can occur.

#### Acceptance Criteria

1. THE Board SHALL be an 8×8 grid with columns A–H and rows 1–8, with row 1 displayed at the top, and the Game_Engine SHALL convert between notation (for example `D4`) and zero-based coordinates without loss (qroker-game Requirement 3.1).
2. WHEN a `PLACE` Action is processed, THE Placement_Validator SHALL verify that the target cell is within A1–H8, is empty, and is orthogonally adjacent to at least one already placed card, and SHALL reject the Action with the Error_Code `OUT_OF_BOUNDS`, `OCCUPIED` or `NOT_ADJACENT` respectively when the corresponding condition fails (qroker-game Requirement 3.3).
3. WHEN a `PLACE` Action names an orientation other than 0 or 180, THE Placement_Validator SHALL reject the Action with the Error_Code `INVALID_ORIENTATION` (qroker-game Requirement 3.11c).
4. WHEN a `PLACE` Action names a card that is not in the acting Seat's Hand, THE Game_Engine SHALL reject the Action with the Error_Code `CARD_NOT_IN_HAND`.
5. THE Game_Engine SHALL NOT provide any Action that swaps, moves or removes a card already on the Board (qroker-game Requirement 3.4).
6. WHEN the Game_Engine rejects an Action, THE Game_Engine SHALL return an error Result, SHALL leave the input Game_State unmodified, and SHALL NOT produce a next state.
7. FOR ALL accepted `PLACE` Actions, the number of cards on the Board after the Action SHALL equal the number before plus 1 (qroker-game Requirement 3.10).
8. THE Placement_Validator SHALL provide a function that lists all legal target cells for the current Board, and the set of listed cells SHALL equal the set of cells for which the validation of Criterion 2 succeeds.
9. WHILE the number of cards on the Board is less than 64, THE Placement_Validator SHALL list at least one legal target cell, so that a Seat that holds at least one card always has a legal Action.

---

### Requirement 4: Card Orientation and Fragment Slot Rules

**User Story:** As a player, I want orientation (0° or 180°) and suit symmetry to determine whether a card can take part in a Composite Code exactly as the approved rules say, so that the game rules and the later physical cards agree.

#### Acceptance Criteria

1. THE Game_Engine SHALL record the Card_Orientation (0 or 180) of every placed card together with the placement (qroker-game Requirement 3.11).
2. THE Game_Engine SHALL define the Fragment_Layout as data: H at 0° = TL+BR and at 180° = TL+BR; D at 0° = TR+BL and at 180° = TR+BL; C at 0° = TR+BR and at 180° = TL+BL; S at 0° = TL+BL and at 180° = TR+BR (qroker-game Requirements 14.1, 14.5 and 14.6, restated from the approved design Core Types).
3. THE Game_Engine SHALL define the Inward_Corner by slot as TL→BR, TR→BL, BL→TR, BR→TL (qroker-game Requirement 14.3).
4. WHEN a card with a given orientation occupies a slot of a 2×2 group, THE Game_Engine SHALL treat the card as a valid member of a Composite_Code if and only if the card's Fragment_Layout corner set for that orientation contains the Inward_Corner of the slot (qroker-game Requirements 3.12 and 14.4).
5. FOR ALL H and D cards, THE Game_Engine SHALL return the same member validity for orientation 0 and orientation 180 (qroker-game Requirement 3.11a).
6. THE Game_Engine SHALL keep its Fragment_Layout table in a module that does not import `src/optical`, and a test-only parity test SHALL assert that the table equals the corner sets implied by `src/optical/fragments.ts`.

---

### Requirement 5: Composite Code Detection and Duplicate Prevention

**User Story:** As a game engine developer, I want each newly formed Composite Code detected exactly once with a correct Hidden_Sum, so that scoring is fair and never duplicated.

#### Acceptance Criteria

1. WHEN a card is placed, THE Composite_Code_Detector SHALL examine only the 2×2 regions that contain the placed cell, at most 4 regions (qroker-game Requirement 4.1).
2. WHEN all 4 cells of an examined 2×2 region are occupied, THE Composite_Code_Detector SHALL classify the region as a Quad_Group, and SHALL classify the Quad_Group as a Composite_Code if and only if all 4 members are valid under Requirement 4 Criterion 4. Occupancy alone SHALL NOT make a Composite_Code (qroker-game Requirements 3.12 and 4.2).
3. THE Composite_Code_Detector SHALL compute the Hidden_Sum of a Composite_Code as the sum of the 4 Card_Values, which is an integer from 4 to 52, and SHALL return the same Hidden_Sum for the same 4 cards regardless of cell arrangement or placement order (qroker-game Requirements 1.2, 1.4 and 1.5).
4. THE Composite_Code_Detector SHALL derive the Group_Id from the sorted set of the 4 CardIds, and SHALL record the Group_Id of every code that enters a Prediction_Batch in a scored-groups record (qroker-game Requirement 4.3).
5. THE Composite_Code_Detector SHALL grant scoring eligibility only when the Composite_Code is formed, is newly formed by the current placement, and its Group_Id is not in the scored-groups record (qroker-game Requirement 4.4).
6. FOR ALL Board states, running the detector repeatedly on the same Board state and the same scored-groups record SHALL not return any additional eligible code after the first run has recorded its results (qroker-game Requirement 4.5).
7. THE Game_Engine SHALL NOT make the 2×2 group of the 4 Neutral_Cards eligible for scoring, because that group is not newly formed by a placement (qroker-game Requirement 4.4b; Open Question OQ-3, closed). The starting group earns no points, opens no guesses and counts zero toward the Completed_Code_Count; there is no redeal. Later codes that include Neutral_Cards score normally.
8. THE Game_Engine SHALL identify each Composite_Code in every public structure by its Quad_Key and SHALL NOT place the Group_Id or any CardId of a hidden card in a public structure before the code is revealed.

---

### Requirement 6: Turn Management and Drawing

**User Story:** As a player, I want turns and drawing to follow the approved rules (the same draw rule from the first placement), so that hand sizes and the game length are predictable.

#### Acceptance Criteria

1. THE Turn_Manager SHALL give the turn to Seat `P0` first and then to the Seats in increasing order `P0`, `P1`, `P2`, `P3`, `P0`, and so on (Open Question OQ-5).
2. WHILE the phase is `PLACEMENT`, THE Game_Engine SHALL accept a `PLACE` Action only from the Seat whose turn it is, and SHALL reject any other Action or Seat with the Error_Code `NOT_YOUR_TURN` or `WRONG_PHASE`.
3. WHEN a placement completes no new Composite_Code, THE Draw_Manager SHALL draw 1 card from the top of the deck into the Seat's Hand if the deck holds a card, for every placement including the very first placement of each Seat (qroker-game Requirement 3.5). A Seat that holds 3 cards and makes its first placement without a code therefore holds 3 cards afterwards.
4. THE Draw_Manager SHALL NOT exempt any placement from Criterion 3: there is no first-placement exemption and the Game_State holds no record of first placements (qroker-game Requirement 3.5; Open Question OQ-4, resolved by the owner). The check of whether the placing Seat's Hand is empty (Requirement 9 Criterion 1) is made AFTER the draw of this placement has been resolved.
5. WHEN a placement completes one or more new Composite_Codes, THE Draw_Manager SHALL NOT draw (qroker-game Requirement 3.6).
6. WHEN a draw takes the last card of the draw pile, THE Draw_Manager SHALL give that card to the drawing Seat and THE Game_Engine SHALL end the game at once at the current scores (Requirement 9 Criterion 3; qroker-game Requirement 3.8). No bonus is awarded. A draw cannot be requested on an empty draw pile, because the game has already ended.
7. FOR ALL reachable Game_States, the number of deck cards plus Board cards plus the sum of all Hand sizes SHALL equal 52, all those cards SHALL be pairwise distinct, and the number of Board cards SHALL equal the number of accepted `PLACE` Actions plus 4 (qroker-game Requirements 3.2 and 3.10; design GameStateManager invariants).

---

### Requirement 7: Private Guess Collection and Simultaneous Reveal

**User Story:** As a player, I want to enter my Guess privately and see all results at once, so that nobody's Guess influences anybody else's.

#### Acceptance Criteria

1. WHEN a placement newly forms one or more Composite_Codes, THE Game_Engine SHALL move to the phase `GUESS_COLLECT` with one Prediction_Batch that contains all those codes, and SHALL require every one of the 4 Seats, including the placing Seat, to submit one Guess per code (qroker-game Requirements 6.1 and 6.5; Open Question OQ-5). This applies without exception to the batch of the placement that ends the game, including when that batch takes the Completed_Code_Count past five (Requirement 9 Criterion 8).
2. WHEN a `SUBMIT_GUESSES` Action contains a Guess that is not an integer or is outside 4 to 52 inclusive, THE Game_Engine SHALL reject the Action with the Error_Code `GUESS_NOT_INTEGER` or `GUESS_OUT_OF_RANGE` and SHALL keep the Seat's submission pending (qroker-game Requirements 2.8 and 11.3).
3. IF a Seat submits a second `SUBMIT_GUESSES` Action for the same Prediction_Batch, THEN THE Game_Engine SHALL reject the second Action with the Error_Code `DUPLICATE_SUBMISSION` and SHALL keep the first submission.
4. IF a `SUBMIT_GUESSES` Action does not contain exactly one Guess for each Quad_Key of the Prediction_Batch, THEN THE Game_Engine SHALL reject the Action with the Error_Code `GUESS_KEYS_MISMATCH`.
5. WHILE a Prediction_Batch is not fully collected, THE View_Projector SHALL NOT include the Hidden_Sum of any code of the batch, and SHALL NOT include any Guess value of any Seat other than the viewer, in any Player_View (qroker-game Requirements 6.1 and 6.3).
6. WHEN the last Seat submits, THE Game_Engine SHALL score all codes in the batch together and record each Quad_Key, its four cards and Hidden_Sum internally. THE View_Projector SHALL publish the batch scores and only the code details permitted by 10.4–10.5, without Guess values.
7. FOR ALL Prediction_Batches and ALL orders in which the 4 Seats submit, the resulting Reveal_Result SHALL be identical (confluence).
8. THE Game_Engine SHALL NOT expose any Seat's Guess value to any other Seat during the game, and SHALL NOT expose any Guess value in any Player_View or Reveal_Result at any time, including after the game has ended (qroker-game Requirement 6.3; Open Question OQ-14).
9. WHEN a placement completes no Composite_Code, THE Game_Engine SHALL NOT enter `GUESS_COLLECT` and SHALL move the turn to the next Seat.

---

### Requirement 8: Configurable Scoring and Provisional Placeholder

**User Story:** As a game designer, I want all numeric score values to come from an injected configuration, so that simulation can decide them later without code changes.

#### Acceptance Criteria

1. WHEN a Guess is scored, THE Score_Engine SHALL compute the error e as the absolute difference between the Guess and the Hidden_Sum, and SHALL return `rewardByError[e]` when e is less than the table length and 0 otherwise (qroker-game Requirements 2.1–2.3).
2. THE Score_Engine SHALL return the same score for Guess = Hidden_Sum + e and Guess = Hidden_Sum − e, and SHALL return a score that does not increase as e increases (qroker-game Requirements 2.1 and 2.2).
3. WHEN a ScoreConfig is supplied to `newGame`, THE Score_Engine SHALL reject the configuration with the Error_Code `INVALID_SCORE_CONFIG` if the table is empty, if any value is negative or not finite, if `rewardByError[0]` is not greater than 0, if the table increases anywhere, or if `handEmptyBonus` is negative or not finite (qroker-game Requirement 2.4).
4. THE Game_Engine SHALL receive the ScoreConfig only through its configuration input, and no numeric score value SHALL be written in engine code outside the constant DEV_PLACEHOLDER_SCORE_CONFIG and test files (qroker-game Requirement 2.4).
5. THE Game_Engine SHALL provide DEV_PLACEHOLDER_SCORE_CONFIG with `provisional: true`, a non-increasing table that awards the highest value at e=0, and a comment stating that the values are a development placeholder, chosen only to make scoring visible during development, and that no balance claim is made (docs/open-decisions.md item 7).
6. THE Game_Engine SHALL NOT award a completion bonus for forming a Composite_Code (qroker-game Requirement 2.5).
7. THE Score_Engine SHALL compute a prediction score only from the Guess and Hidden_Sum of the current Prediction_Batch (qroker-game Requirement 2.6).
8. WHEN a code-completing placement leaves a Seat's Hand empty, THE Game_Engine SHALL add `handEmptyBonus` to that Seat's cumulative Score exactly once, after the batch of that placement has been scored (qroker-game Requirement 2.9). A game that ends only because the Completed_Code_Count reached five, or because a draw took the last card of the draw pile (Deck_Exhaustion_End), SHALL award no `handEmptyBonus`, so a finished game does not always have a bonus recipient. The reward table and `handEmptyBonus` stay configurable and provisional; the current new-game configuration uses `rewardByError` `[10, 5, 4, 3, 2, 1]` and `handEmptyBonus` 5.

---

### Requirement 9: Game End, Ranking and Termination

**User Story:** As a player, I want the game to end at the approved moment with a clear ranking, so that every game has a result.

#### Acceptance Criteria

1. WHEN a code-completing placement leaves the placing Seat's Hand empty, THE Game_Engine SHALL finish the scoring and Guess collection that belong to that placement, apply the hand-empty bonus, and then set the phase to `ENDED` (qroker-game Requirement 3.7). A placement without a code draws one card while the draw pile has a card, so it never leaves the placing Seat with no cards; if its draw takes the last card of the draw pile, Criterion 3 ends the game instead.
2. WHILE the phase is `ENDED`, THE Game_Engine SHALL reject every Action with the Error_Code `GAME_ENDED`.
3. WHEN a draw takes the last card of the draw pile, THE Game_Engine SHALL end the game at once at the current scores, without a bonus and without any further placement, guess collection or reveal (Deck_Exhaustion_End; qroker-game Requirement 3.8).
4. WHEN the game ends, THE Ranking_Function SHALL rank Seats by descending final Score, assign the same rank to Seats with equal Scores, and apply no further tiebreak (qroker-game Requirement 3.9; Open Question OQ-6).
5. FOR ALL final score distributions, Seats with equal Scores SHALL have equal ranks, a Seat with a higher Score SHALL have a lower rank number, and at least one Seat SHALL have rank 1 (qroker-game design Property 19).
6. FOR ALL Seeds and ALL combinations of AI strategies, THE Game_Engine SHALL reach the phase `ENDED` after at most 48 accepted `PLACE` Actions (52 cards minus 4 Neutral_Cards), with every placement succeeding from a legal cell.
7. WHEN the phase is `ENDED`, THE View_Projector SHALL provide every scored batch in order, with its Quad_Keys and per-Seat earned and cumulative scores. The same card and sum visibility rules apply to history and to the live reveal (10.4–10.5).
8. WHEN a placement takes the Completed_Code_Count to five or more, THE Game_Engine SHALL collect the Guesses of all 4 Seats for EVERY code created by that placement, score and reveal the entire Prediction_Batch, and then set the phase to `ENDED` (qroker-game Requirement 3.13). The batch SHALL NOT be truncated at five. For example, with four previous codes and a placement that creates two more, both new codes are scored and the game ends with six codes. The code limit value is `COMPLETED_CODE_LIMIT = 5` in `src/game/core/rules.ts` (Open Question OQ-16).
9. THE Game_Engine SHALL count each newly completed, eligible Composite_Code once toward the Completed_Code_Count, including two codes formed by the same placement, SHALL NOT count the starting neutral group, and SHALL NOT change the count on `SUBMIT_GUESSES`, `ACK_REVEAL` or scoring (qroker-game Requirement 3.14). The count is shared by all Seats and belongs to the shared game; it is not a limit on any personal score record of a Scoring_Companion.
10. WHEN the game ends only because the Completed_Code_Count reached five and the placing Seat still holds cards, THE Game_Engine SHALL award no `handEmptyBonus`. WHEN the same placement both empties the placing Seat's Hand after the draw and reaches the code limit, THE Game_Engine SHALL score the entire batch and award `handEmptyBonus` once, to that Seat (qroker-game Requirement 3.15).
11. WHEN no code is completed and no Seat's Hand is empty after the draw, THE Game_Engine SHALL NOT end the game, however many cards remain in the deck.

---

### Requirement 10: Information Isolation by Player View

**User Story:** As a player, I want a structural guarantee that AI opponents and other seats cannot see my private information, so that the inference game is fair.

#### Acceptance Criteria

1. THE AI_Player SHALL receive game information through Player_View. Screen components SHALL receive projected game data. For display the controller may also supply card-specific back artwork for the Board, seat hands and top of the deck. Artwork and its lookup table SHALL stay outside the AI decision input.
2. THE Player_View SHALL contain the viewer's own Hand, the public Board, the Hand sizes of all Seats, the deck size, the cumulative Scores, the per-Seat flag whether a Guess was submitted, the viewer's own submitted Guesses, the phase, the active Seat, and the revealed history (qroker-game design PlayerView).
3. THE Player_View SHALL NOT contain the Hand of any other Seat, the contents or order of the deck, any Guess of another Seat, any not-yet-revealed Hidden_Sum, or the identity of any card that is hidden from the viewer.
4. WHERE Identity_Visibility is `OWNER_ONLY`, the four central Neutral_Cards SHALL start face up. A placed card SHALL be visible to its owner. After all Seats submit, all four cards of each scored code and its Hidden_Sum SHALL be public, and those cards SHALL remain visible on the Board.
5. In either Blind setting, THE View_Projector SHALL expose the viewer's own Hand and each occupied cell's owner and orientation. Every Board identity SHALL remain hidden, including Neutral_Cards and the viewer's own placements. Live and historical reveals SHALL omit card identities in both settings. `BLIND` SHALL disclose each scored sum and `BLIND_SCORE_ONLY` SHALL withhold it. Legacy `FACE_UP` SHALL expose all placed cards and scored sums.
6. FOR ALL pairs of Game_States that are identical in everything a given viewer is allowed to see and differ only in information hidden from that viewer, THE View_Projector SHALL return deeply equal Player_Views for that viewer (non-interference).
7. FOR ALL AI strategies and ALL pairs of Game_States that give a viewer equal Player_Views and equal seeds, THE AI_Player SHALL return equal decisions.
8. THE Practice_UI documentation SHALL state that hot-seat privacy is an honor-system protection on a shared screen, that `localStorage` content is readable through browser developer tools, and that no protection against a determined local user is claimed.

---

### Requirement 11: Offline AI Opponents

**User Story:** As a single player, I want three distinct AI opponents that play offline within a short time, so that I can practice without a network or a paid API.

#### Acceptance Criteria

1. THE Game_Engine SHALL provide 3 distinct AI strategies that run in the local browser without any network access or external API: `BEGINNER` (see Amendment 3 A3-3; in the current implementation: code-completion-first placement, random otherwise; random Guess), `ADVANCED` (heuristic placement that maximizes the likelihood of completing a Quad_Group, and Guess from visible cards plus the mean of the unseen cards), and `EXPERT` (placement heuristic plus a Guess that maximizes expected score under the injected ScoreConfig from a posterior over unseen cards) (qroker-game Requirements 7.1 and 7.5).
2. THE AI_Player SHALL return only `PLACE` and `SUBMIT_GUESSES` Actions that the Game_Engine accepts, for every Player_View in which the AI Seat is the acting Seat (qroker-game Requirements 7.2; design Property 17).
3. THE AI_Player SHALL derive its decisions only from the Player_View, the injected ScoreConfig from the public rules, and a seed value, and SHALL return the same decision for the same Player_View and seed (qroker-game Requirement 7.4).
4. THE AI_Player SHALL bound the computation of one decision by a Work_Budget of evaluated candidates that is a named, documented constant per strategy.
5. WHEN a test measures the elapsed time of one AI decision on the test machine, THE test SHALL record the elapsed time and SHALL fail if one decision takes longer than 3000 ms (qroker-game Requirement 7.3).
6. WHEN the Practice_UI applies an AI Action, THE Practice_UI SHALL add a presentation delay of at most 1000 ms, so that decision time plus delay stays within the 3-second limit of qroker-game Requirement 7.3. *(Superseded by Amendment 3 A3-1: the pause is 20% of the configured phase limit and can exceed 1 s. Decision time plus pause is not guaranteed to stay within 3 s. OQ-18.)*
7. THE Game_Engine SHALL provide a registry that maps each Difficulty_Label to a strategy, with Korean and English display names for each label.
8. THE AI_Player modules SHALL import from the engine only the Player_View types, the geometry and rule helpers, and the Seeded_Random, and a boundary test SHALL fail if an AI module imports the Game_State type or any engine state module.

---

### Requirement 12: Engine Architecture and Deterministic Replay

**User Story:** As a developer, I want the engine to be a pure reducer that runs headless in Node, so that it is simple to test and replay.

#### Acceptance Criteria

1. THE Game_Engine SHALL expose `newGame(options) → Result<Game_State>` and `reduce(state, action) → Result<Game_State>` as pure functions that do not mutate their inputs and perform no I/O.
2. THE Game_Engine SHALL NOT reference DOM globals, `window`, `document`, `localStorage` or any `node:` module, so that the same code runs in Node and in the browser.
3. THE Game_Engine, the AI_Player modules, the persistence layer and the Practice_UI SHALL NOT import any module under `src/optical` at runtime, except one test-only parity test named in Requirement 4 Criterion 6.
4. WHEN `replay(seed, configuration, actionLog)` is called, THE Game_Engine SHALL return a Game_State deeply equal to the state reached by applying the same Actions one by one to `newGame(seed, configuration)`, and SHALL return an error identifying the index of the first rejected Action.
5. THE Game_Engine SHALL include the AI_Players' Actions in the Action_Log, so that replay needs no AI computation.
6. THE Game_Engine SHALL define a `RULES_VERSION` integer constant that is part of every configuration and every Save_Envelope, and that SHALL be incremented whenever a change alters the outcome of replaying an existing Action_Log. The approved three-card rules (3-card Hands, 36-card deck, draw from the first placement, five-code limit, bonus only for an empty hand) were `RULES_VERSION = 3` and are `RULES_VERSION = 4` in the current implementation (by Codex; version 4 adds the deck-exhaustion ending), so a save or configuration of an earlier rules version is incompatible. Earlier saves stay untouched in their own slot and are never resumed by the current build (Requirement 18 Criterion 9).
7. THE Game_Engine SHALL report every rejection as an Error_Code from one closed enumeration, so that each code has exactly one Korean and one English message.

---

### Requirement 13: Playable Board, Hand and Placement Interface

**User Story:** As a human player, I want to see the Board and my Hand and place a card either by dragging it onto the Board or by choosing a position first and a card second, so that I can play complete turns by mouse, touch or keyboard without reading documentation.

#### Acceptance Criteria

1. THE Practice_UI SHALL render the Board as an 8×8 grid of 64 focusable button elements, with column labels A–H and row labels 1–8, using DOM elements and CSS (Design Decision D2).
2. THE Practice_UI SHALL display, for the active human Seat, the Hand cards as selectable buttons, and SHALL NOT display the Hand of any other Seat.
3. WHEN the human Seat selects a Hand card or a legal empty cell, THE Practice_UI SHALL store the selection in the Placement_Draft in either order of selection and SHALL highlight all legal target cells obtained from `legalCellsFor(view)`, which lists the same cells as the Placement_Validator (Requirement 3 Criterion 8).
4. WHEN the Placement_Draft holds both a target cell and a card of the active human Seat's own Hand, THE Practice_UI SHALL show a preview of the card at that cell with the draft orientation, SHALL show the "Confirm placement" ("배치 확정") and "Cancel" ("취소") controls, and SHALL send the `PLACE` Action only when the confirm control is activated.
5. WHEN the human Seat taps or clicks a cell that is not legal, THE Practice_UI SHALL show the localized message for the corresponding Error_Code and SHALL NOT change the Game_State.
6. WHILE an AI Seat is the active Seat, THE Practice_UI SHALL disable the placement controls and SHALL display a status that names the active AI Seat.
7. THE Practice_UI SHALL render each visible card as its rank and suit symbol (♥ ♦ ♣ ♠), with the suit shown by shape and not by color alone, an indicator of the orientation, and the owner of the card.
8. WHERE a placed card is hidden from the viewer, THE Practice_UI SHALL render the card as a face-down card that shows the owner and the orientation but not the rank or suit.
9. WHEN a Composite_Code has been formed, THE Practice_UI SHALL mark its 2×2 region on the Board, and WHERE the Schematic_Code_View is available, THE Practice_UI SHALL show it for the marked region (qroker-game Requirement 8.3; Open Question OQ-12).
10. WHEN the active human Seat starts a Drag_Gesture on a card of that Seat's own Hand during the `PLACEMENT` turn of that Seat, THE Practice_UI SHALL run the gesture as follows (owner-directed update, see IC-11):
    - a. WHILE the Drag_Gesture is active, THE Practice_UI SHALL highlight every legal empty target cell listed by `legalCellsFor(view)`.
    - b. WHEN the Drag_Gesture ends over a legal empty cell, THE Practice_UI SHALL snap the preview to that exact cell, SHALL set the Placement_Draft to that cell and the dragged card (the orientation rule of Criterion 11 item a applies when the card differs from the previous draft card), and SHALL show the preview, the "Confirm placement" ("배치 확정") control and the "Cancel" ("취소") control, and the Rotation_Control where Criterion 12 applies.
    - c. WHEN the Drag_Gesture ends, THE Practice_UI SHALL NOT send a `PLACE` Action, SHALL NOT remove the card from the real Hand, and SHALL NOT change a Score, draw a card or advance the turn.
    - d. IF the Drag_Gesture ends outside the Board or over a cell that is not legal, THEN THE Practice_UI SHALL create no placement and SHALL NOT move the drop to a nearby legal cell (the message of Criterion 5 applies to a drop on a cell that is not legal).
    - e. THE Practice_UI SHALL make no card draggable other than the cards of the active human Seat's own Hand.
11. WHEN the human Seat selects a legal empty cell while the Placement_Draft holds no card, THE Practice_UI SHALL keep that cell selected as the draft target while the Seat chooses a Hand card, and SHALL create the preview at that target when the Seat selects a card:
    - a. WHEN the Seat selects a different Hand card while a target is set, THE Practice_UI SHALL keep the target if the target is still legal in the latest PlayerView (and otherwise clear the target), and SHALL reset the draft orientation to 0°.
    - b. WHEN the Seat selects a different legal target while a card is drafted, THE Practice_UI SHALL move the draft target to the new cell and SHALL keep the drafted card and the draft orientation.
    - c. WHEN the Seat activates the "Cancel" control, THE Practice_UI SHALL clear the Placement_Draft without changing the Game_State.
    - d. THE Practice_UI SHALL make the position-first path fully usable without a Drag_Gesture, including by keyboard alone.
    - e. WHERE the Seat selects a Hand card before any target (card-first selection), THE Practice_UI SHALL accept the selection, SHALL highlight the legal cells, and SHALL apply Criterion 4 as soon as the Seat chooses a legal target; card-first selection is allowed and is not required.
12. THE Practice_UI SHALL offer the Rotation_Control for the drafted card as follows:
    - a. WHERE the drafted card has Meaningful_Rotation (a club or a spade), THE Practice_UI SHALL show the Rotation_Control with an accessible name.
    - b. IF the drafted card does not have Meaningful_Rotation (a heart or a diamond), THEN THE Practice_UI SHALL show no Rotation_Control and SHALL keep the draft orientation at 0°.
    - c. WHEN the Rotation_Control is activated, THE Practice_UI SHALL switch the draft orientation between 0° and 180° only, SHALL rotate only the preview of the Placement_Draft (a rotation, not a card flip), SHALL keep the draft target unchanged, and SHALL NOT select an orientation automatically.
    - d. THE Practice_UI SHALL derive Meaningful_Rotation only from the identity of a card in the viewer's own Hand, delivered as safe metadata by the trusted controller, and SHALL show no Rotation_Control for the cards of other Seats or for committed Board cards.
    - e. WHEN a Placement_Draft is confirmed, THE Practice_UI SHALL send the draft orientation as the orientation of the `PLACE` Action, while the Game_Engine, the AI_Player modules and the replay of stored Action_Logs SHALL keep the orientations 0 and 180 valid for every card (Requirement 3 Criterion 3; Requirement 4 Criterion 5).
13. THE Practice_UI SHALL accept a placement target by grid snapping only, as follows:
    - a. THE Practice_UI SHALL treat a cell as a legal target if and only if `legalCellsFor(view)` lists the cell as an Edge_Adjacent_Cell, so that a cell that shares two or more grid edges with placed cards is legal and a cell that touches placed cards only diagonally is not.
    - b. THE Practice_UI SHALL snap every target to one of the 64 cells and SHALL NOT support free positions, overlaps, offsets or collision physics.
    - c. THE Placement_Validator of the Game_Engine SHALL remain the final authority over legality, and THE Practice_UI SHALL NOT derive legality from CSS proximity or from pixel geometry.
    - d. THE Practice_UI SHALL render the footprints of adjacent cells touching, with a gap of 0 CSS pixels between them, and SHALL draw borders, focus rings and selection indicators without changing the logical cell size.
    - e. THE Practice_UI SHALL accept a legal target whether or not the placement completes a Composite_Code, and the draw rules of Requirement 6 SHALL apply unchanged.
14. THE Practice_UI SHALL send the `PLACE` Action only when the "Confirm placement" control is activated, with the following safeguards:
    - a. WHEN the confirm control is activated, THE Practice_UI SHALL validate the Placement_Draft against the latest PlayerView: the card is still in the viewer's Hand, it is still the `PLACEMENT` turn of that human Seat, and the target is still legal.
    - b. IF the validation of item a fails, THEN THE Practice_UI SHALL send no Action, SHALL invalidate the Placement_Draft, and SHALL show a localized message.
    - c. WHEN the confirm control is activated, THE Practice_UI SHALL send exactly one `PLACE` Action, and the duplicate-submission and stale-callback protections of the controller SHALL stay in force.
    - d. WHEN the viewer, the phase or the game changes, or the drafted card leaves the viewer's Hand, or the game is restarted, abandoned or disposed, THE Practice_UI SHALL cancel any active Drag_Gesture and SHALL invalidate the Placement_Draft.
    - e. WHEN the Escape key is pressed, THE Practice_UI SHALL cancel an active Drag_Gesture or, if no gesture is active, clear the Placement_Draft, without changing the Game_State.
15. THE Practice_UI SHALL handle drag input from mouse and touch through Pointer Events, as follows:
    - a. WHEN a pointer moves less than the movement threshold between press and release on a Hand card, THE Practice_UI SHALL treat the interaction as a tap that selects the card, and WHEN the pointer moves farther, THE Practice_UI SHALL treat the interaction as a Drag_Gesture.
    - b. WHEN a Drag_Gesture ends, THE Practice_UI SHALL determine the target cell from the actual pointer coordinates at release, and SHALL NOT use the captured event target or the drag overlay as the target.
    - c. IF the browser cancels the pointer or the pointer capture is lost during a Drag_Gesture, THEN THE Practice_UI SHALL cancel the gesture, create no placement, and send no Action.
    - d. WHEN a Drag_Gesture has ended, THE Practice_UI SHALL suppress the click event that follows the gesture, so that the click selects neither a card nor a cell.
    - e. THE Practice_UI SHALL keep scrolling and zooming of the page enabled and SHALL restrict touch-action handling to the draggable Hand cards (Requirement 17 Criterion 7).
16. THE Practice_UI SHALL render the drag, draft and rotation features from PlayerView data and permitted UI metadata only, as follows:
    - a. THE Practice_UI SHALL NOT use an identity hidden from the viewer to preview, highlight or announce that a placement completes a Composite_Code.
    - b. THE Practice_UI SHALL use face-down labels for hidden cards and SHALL NOT put a hidden suit, rank or CardId into accessible names, tooltips, classes or drag payloads. A rendered back may display its card-specific printed marks (10.1).
    - c. THE Practice_UI SHALL show no Rotation_Control on the cards of other Seats and none on committed Board cards.
    - d. THE Practice_UI SHALL leave the Identity_Visibility rules, the reveal rules, the scoring rules and the initial-state rules unchanged by the placement interaction.

---

### Requirement 14: Guess Entry, Privacy Gate, Reveal and Scoreboard

**User Story:** As a player, I want a private Guess entry and a clear reveal, so that I can predict without being seen and see everybody's points at once.

#### Acceptance Criteria

1. WHEN the phase becomes `GUESS_COLLECT`, THE Practice_UI SHALL show, for each human Seat that has not yet submitted, a Guess entry for every Quad_Key of the batch, with the code's 2×2 region marked on the Board and without showing any Hidden_Sum.
2. WHERE the game has 2 or more human Seats, THE Practice_UI SHALL show the Pass_Device_Gate before a human Seat's Guess entry and before a human Seat's Hand, and SHALL remove the previous Seat's private content from the DOM before the gate is shown.
3. WHILE the Pass_Device_Gate is shown, THE Practice_UI SHALL NOT render any Hand card, Guess value or owner-only card identity of any Seat.
4. THE Practice_UI SHALL accept only integer Guess input from 4 to 52 and SHALL show the localized message for `GUESS_NOT_INTEGER` or `GUESS_OUT_OF_RANGE` otherwise (qroker-game Requirement 2.8).
5. THE Practice_UI SHALL NOT display any AI Seat's Guess, and SHALL show only a submitted or waiting status per Seat during `GUESS_COLLECT` (qroker-game Requirement 6.3).
6. WHEN the Reveal_Result is available, THE Practice_UI SHALL show each Quad_Key, any cards and sum permitted by 10.4–10.5, and each Seat's earned and cumulative scores for the batch. It SHALL omit all Guess values.
7. THE Practice_UI SHALL show a scoreboard on every game screen with the cumulative Score, the Hand size and the Seat name of each Seat, and the deck size. *(Amendment 3 A3-5: the scoreboard is replaced by the final-screen ranking on the END screen. The scoreboard is otherwise shown during PLACEMENT, waiting, GUESS_COLLECT and REVEAL.)*
8. WHILE the active ScoreConfig has `provisional: true`, THE Practice_UI SHALL display a banner on every game screen with the text "provisional scoring" (Korean "임시 점수 규칙"). *(Amendment 3 A3-5 OQ-19: the banner slot is hidden by CSS during a game; the banner is not visible to a player. Owner decision pending.)*

---

### Requirement 15: Game Lifecycle: New Game, Seed, Rematch and Final Ranking

**User Story:** As a player, I want to start, restart and finish games easily and see a final ranking, so that I can play repeatedly.

#### Acceptance Criteria

1. THE Practice_UI SHALL provide a setup screen with a seed field, the number of human Seats from 1 to 4 (default 1), the Difficulty_Label of each AI Seat, Normal (default) or Blind, with a sum-and-scores or scores-only choice under Blind, and the language option. *(Amendment 3 A3-4: the setup screen also offers a separate **Play order** panel for turn order (default `P0` to `P3`, manual, or randomized), and under **Advanced settings** the starting hand size 1–10 (browser-setup cap; legacy saves with 11–12 remain resumable), the completed-code target 1–48, and an editable score table and empty-hand bonus.)*
2. WHEN the user starts a game from the setup screen, THE Practice_UI SHALL call `newGame` with the entered values and SHALL display the Seed on the game screen.
3. WHEN the game ends, THE Practice_UI SHALL show the final ranking with shared ranks for ties, the final Scores, and the history of all scored batches with code details filtered as in 9.7 (qroker-game Requirements 3.9 and 8.4).
4. THE Practice_UI SHALL offer on the final screen a "rematch" that starts a new game with the same Seats and options and a new Seed, and a "replay same seed" that starts a new game with the same Seed and options.
5. WHEN the user chooses to abandon a game in progress, THE Practice_UI SHALL ask for confirmation before discarding the game.
6. FOR ALL games started with the same Seed and the same options, THE Practice_UI SHALL produce the same initial deal as the headless engine (shared `newGame`).

---

### Requirement 16: Help, Localization and Accessibility

**User Story:** As a player, I want rules help in my language and an interface that I can use with keyboard, screen reader and low vision, so that the game is accessible.

#### Acceptance Criteria

1. THE Practice_UI SHALL provide a rules and help overlay, openable from every screen, that summarizes the placement rules, orientation, drawing (from the first placement), the two game-end conditions (an empty Hand after the draw, or five codes in total, with the whole last batch scored and the bonus only for the player who emptied their Hand), Guess and reveal, and ranking, states that scoring is provisional while the ScoreConfig is provisional, and closes with the Escape key and a close button.
2. THE Localizer SHALL provide every user-visible string through a key lookup in a Korean table and an English table, and a test SHALL fail if a key exists in one table and not in the other or if the placeholder names differ between the two.
3. THE Localizer SHALL provide the Korean text of the approved Error Handling table of qroker-game design verbatim for the placement errors, and an English message for each Error_Code.
4. WHEN the user changes the language, THE Practice_UI SHALL apply the new language without losing the game in progress and SHALL store the choice in `localStorage`.
5. THE Practice_UI SHALL start in Korean if the browser language starts with `ko` and in English otherwise, unless a stored choice exists.
6. THE Practice_UI SHALL make every function operable by keyboard alone, SHALL move focus within the Board by the arrow keys, and SHALL show a visible focus indicator.
7. THE Practice_UI SHALL give each Board cell an accessible name that states its notation and state (empty, legal, occupied with owner), and SHALL announce turn changes, errors and reveal results in a polite live region.
8. THE Practice_UI SHALL use color pairs whose contrast ratio is at least 4.5:1 for text and at least 3:1 for interface component boundaries, as computed by a test from the design tokens.
9. WHILE the browser reports `prefers-reduced-motion: reduce`, THE Practice_UI SHALL disable non-essential animation.

---

### Requirement 17: Mobile Responsiveness

**User Story:** As a mobile player, I want to play on a phone in portrait or landscape, so that I can practice anywhere (qroker-game Requirement 8.5).

#### Acceptance Criteria

1. THE Practice_UI SHALL be usable at a viewport width of 320 CSS pixels without horizontal page scrolling.
2. THE Practice_UI SHALL size each Board cell to at least 24×24 CSS pixels and every other interactive control to at least 44×44 CSS pixels.
3. THE Practice_UI SHALL arrange the Board above the Hand in portrait orientation and the Board beside the Hand and scoreboard in landscape orientation, by CSS media queries.
4. THE Practice_UI SHALL perform every function by pointer events and keyboard events, and SHALL NOT require hover.
5. THE Practice_UI SHALL include a viewport meta tag and SHALL define font sizes in relative units.
6. THE team SHALL record a manual verification matrix of viewports and browsers in `docs/`, and the report SHALL state that no browser outside the matrix was tested.
7. THE Practice_UI SHALL apply touch-action only to the draggable Hand cards and SHALL NOT apply touch-action to the page, so that scrolling and pinch zoom of the page remain available at every viewport size (Requirement 13 Criterion 15).

---

### Requirement 18: Save, Resume and Versioned Storage

**User Story:** As a player, I want an interrupted game to resume after a reload, so that closing the tab does not lose my game (qroker-game Requirement 10.1: no account or server).

#### Acceptance Criteria

1. WHEN the Game_Engine accepts an Action in the browser, THE Persistence_Layer SHALL write the Save_Envelope to `localStorage` before the next Action is processed.
2. THE Save_Envelope SHALL contain a format identifier, a `saveVersion` integer, the `RULES_VERSION`, the Seed, the game configuration and the Action_Log, and SHALL NOT contain the full Game_State.
3. WHEN the app loads and a valid Save_Envelope exists, THE Practice_UI SHALL offer "continue" and "discard", and SHALL restore the game by replaying the Action_Log when the user continues.
4. IF the stored `saveVersion` is older and a migration function exists, THEN THE Persistence_Layer SHALL migrate the envelope and replay it.
5. IF the stored `saveVersion` or `RULES_VERSION` has no migration, or the JSON is invalid, or the replay rejects an Action, THEN THE Persistence_Layer SHALL discard the envelope, SHALL tell the user in the current language that the saved game cannot be continued, and SHALL start the setup screen without throwing an exception.
6. IF `localStorage` is unavailable or a write fails, THEN THE Persistence_Layer SHALL keep the game in memory, SHALL show a notice that the game cannot be saved, and SHALL continue the game.
7. FOR ALL valid Game_States reachable by legal Actions, serializing a Save_Envelope, parsing the result and replaying SHALL produce a Game_State deeply equal to the original (round-trip property).
8. WHEN the game reaches the phase `ENDED`, THE Persistence_Layer SHALL remove the in-progress save, and SHALL keep the stored language and setup preferences (stored under a separate key).
9. THE Persistence_Layer SHALL keep in-progress games of `RULES_VERSION = 4` in their own slot, `qroker.practice.save.rules4`. The `RULES_VERSION = 3` build used `qroker.practice.save.rules3`, and the earlier four-card build used `qroker.practice.save`. The current build SHALL NOT read, migrate, overwrite or delete those earlier slots, so older records survive, and SHALL resume games only from its own slot. `saveVersion` (the envelope format) and `rulesVersion` (the game rules) are separate integers and SHALL NOT be conflated. Criterion 5 therefore applies to the envelope found in the current slot.

---

### Requirement 19: Offline Operation and PWA Basics

**User Story:** As a player at an event with poor connectivity, I want the game to load and run offline after the first visit (qroker-game Requirement 10). *(Amendment 3 A3-6: the current offline route is `dist/QRoker.html` from `npm run build:standalone`. No Service Worker or manifest is present. Tasks 25.1–25.4 (the Requirement 19 implementation) are unchecked.)*

#### Acceptance Criteria

1. WHEN the app is loaded for the first time, THE Service_Worker SHALL cache all static assets listed in the build output (HTML, CSS, JavaScript, icons, manifest) (qroker-game Requirement 10.2).
2. WHEN the app is opened without a network connection after the first visit, THE Service_Worker SHALL serve the cached assets, and THE Practice_UI SHALL show an offline notice (qroker-game Requirement 10.3).
3. WHERE a new app version is available, THE Service_Worker SHALL cache the new version in the background and THE Practice_UI SHALL apply the new version only after the user chooses to reload (qroker-game Requirement 10.5).
4. WHEN a new Service_Worker version activates, THE Service_Worker SHALL delete caches of earlier versions.
5. THE web app manifest SHALL provide the name, short name, start URL, standalone display mode, theme and background colors, language, and icons of at least 192 and 512 pixels.
6. IF Service_Worker registration fails or is unsupported, THEN THE Practice_UI SHALL continue to work without offline support and SHALL NOT show an error dialog.
7. THE Practice_UI SHALL NOT issue any network request other than loading its own static assets, and a static scan test SHALL fail if application code outside the Service_Worker calls `fetch`, `XMLHttpRequest`, `WebSocket` or `sendBeacon`.
8. THE build SHALL declare a browser target, and the team SHALL verify the latest 2 versions of Chrome, Firefox and Safari manually and record the result, without claiming other browsers (qroker-game Requirement 8.1).

---

### Requirement 20: Headless Play Harness and Simulation Interface

**User Story:** As a developer, I want to play complete games headless and later simulate many games, so that I can prove termination now and tune scoring later.

#### Acceptance Criteria

1. THE Game_Engine package SHALL provide a headless driver `playGame({ seed, seats, scoreConfig })` that plays a complete game by asking each AI strategy for its Actions through the Player_View and applying them with `reduce`, and returns the final Game_State and the Action_Log.
2. FOR ALL Seeds in a configurable test range (default at least 200 Seeds), WHEN `playGame` plays a game of 4 AI Seats, THE driver SHALL end in the phase `ENDED`, SHALL have rejected no Action, and SHALL have kept every invariant of Requirement 6 Criterion 7 after every Action.
3. FOR ALL Seeds in the test range, replaying the Action_Log produced by `playGame` SHALL return a Game_State deeply equal to the final Game_State of the driver.
4. THE Simulation_Runner interface SHALL accept an injected ScoreConfig, a Seed, a game count and the strategies of the Seats, and SHALL return win rates per strategy, average game length, the share of prediction score in the total score, the frequency of rank changes caused by the hand-empty bonus, and a score histogram (qroker-game design GameSimulator).
5. THE Simulation_Runner SHALL return identical results for identical inputs.
6. THE Simulation_Runner results SHALL NOT be used by this spec to fix any value of ScoreConfig, and the spec SHALL record that tuning of the score table and bonus is deferred to Milestone P3.

---

### Requirement 21: Test and Quality Gates

**User Story:** As a maintainer, I want automated gates that keep the engine correct and information-safe, so that later changes cannot silently break rules or leak hidden data.

#### Acceptance Criteria

1. THE team SHALL implement each correctness property of the design as one property-based test with `fast-check`, run at least 100 iterations per property, and tag each test with the comment `// Feature: qroker-playable-game, Property N: <text>`.
2. THE team SHALL provide non-interference tests (Requirement 10 Criteria 6 and 7) and a serialized-view scan test that fail if a Player_View for an incomplete Prediction_Batch contains a not-yet-revealed Hidden_Sum or another Seat's Guess.
3. THE team SHALL provide a boundary test that scans `src/game/**` non-test files and fails on an import of `src/optical`, on a `node:` import in `core/`, `ai/`, `persistence/` or `ui/`, on a DOM global in `core/` or `ai/`, on `Math.random`, `Date` or `performance.now` in `core/` or `ai/`, and on an AI import of an engine state module.
4. THE team SHALL provide UI smoke tests in a headless DOM environment that play a complete game by DOM events from setup to the final ranking, and that check the Pass_Device_Gate, the language switch and the error messages.
5. WHEN the game tests run, THE existing test suite under `src/optical` and the frozen codebook SHALL remain unmodified and SHALL pass.
6. THE team SHALL document in `docs/practice-mode.md` the commands to install, run in development, build, serve the build, run the tests, and type-check.

---

### Requirement 22: Scope Boundaries and Deferred Integration

**User Story:** As a product owner, I want the boundary between Practice Mode and the optical Scoring Companion kept explicit, so that no unverified optical or camera claim enters this spec.

#### Acceptance Criteria

1. THE Browser_Practice_Mode SHALL NOT depend on `src/optical`, a camera, or any optical decoding at runtime.
2. THE Practice_UI SHALL show Composite_Codes as a Schematic_Code_View only, and the pixel-level optical marker rendering of qroker-game Requirement 8.3 SHALL be deferred to the Scoring Companion integration (Open Question OQ-12).
3. THE team SHALL defer the Scoring Companion integration with `src/optical` (qroker-game Requirements 9.6–9.11; status pointer: `docs/optical/OPTICAL-STATUS.md`), and the CardId convention of Requirement 1 SHALL be the integration key.
4. THE spec documents SHALL NOT claim any result of real printed cards, real camera reading, strategic balance or measured performance that the team has not measured.
5. THE spec SHALL NOT change any approved gameplay rule, and each gap or inconsistency SHALL be recorded as an Open Question or an inconsistency note with a provisional default.

---

## Open Questions and Provisional Defaults

Each item has a provisional default that the design and tasks use. Changing a default does not require a rule change in qroker-game unless stated.

| ID | Question | Source | Options | Provisional default |
|----|----------|--------|---------|---------------------|
| OQ-1 | Hidden-identity handling (docs/open-decisions.md #2). With every placed card visible, any Seat can add 4 visible values, the Guess is trivial, and ties dominate. qroker-game 6.1 and 7.4 imply visible Board cards, while 6.4 implies face-down cards flipped at reveal. | open-decisions #2; qroker-game 6.1, 6.4, 7.4 | (a) `FACE_UP`: all placed cards public. (b) `OWNER_ONLY`: only the placer sees a placed card until its code is revealed. (c) Both as an option. | Historical alternatives at left. The shipped setup offers Normal and Blind (16.1). `FACE_UP` is retained for compatibility and is absent from setup. |
| OQ-2 | Orientation of the 4 Neutral_Cards (not stated in qroker-game 3.1). It matters for ♣ and ♠ in later groups. | qroker-game 3.1, 3.11 | (a) all 0°. (b) seeded random per card. | (a) all 0°. |
| OQ-3 | Valid starting four cards (open-decisions #3). | open-decisions #3; qroker-game 4.4b | (a) starting group never scored. (b) adjust orientation or arrangement until valid. (c) redeal until valid. | CLOSED by the owner for `RULES_VERSION = 3`: (a). The four central neutral cards are dealt once. Even if they form a valid code, the starting group earns no points, opens no guesses and counts zero toward the shared code count. There is no redeal and no adjustment. Later codes formed by a placement may include neutral cards and score normally. |
| OQ-4 | First-round exemption scope (open-decisions #6). RESOLVED by the owner's three-card rules: there is no exemption and the draw rule applies from the very first placement (qroker-game 3.5, as amended; docs/open-decisions.md row 6 updated by Codex). The earlier options below are kept as history. | qroker-game 3.5; open-decisions #6 | (a) per-Seat first placement. (b) first N placements of the game. (c) no exemption (chosen). | (c), the owner's decision. Superseded: (a) per-Seat first placement. |
| OQ-5 | Unspecified turn rules: first Seat, direction, and whether the placing Seat also guesses. | qroker-game 3.x, 6.1 ("all participating players") | various | `P0` first, increasing order, all 4 Seats guess including the placer. |
| OQ-6 | Numbering of tied ranks ("same rank", no tiebreak). | qroker-game 3.9 | (a) competition ranking 1,1,3,4. (b) dense ranking 1,1,2,3. | (a) competition ranking. |
| OQ-7 | UI framework and bundler. | qroker-game design Overview ("bundler-agnostic") | (a) no bundler (tsc + static files). (b) Vite. (c) a UI framework. | (b) Vite as an explicit devDependency, no UI framework. Vite 8.3.8 is already installed as a transitive dependency of Vitest 5.1.0. Flagged decision D3. |
| OQ-8 | Number of AI players in P1. | qroker-game 7.1, 8 | 1 or 3 AI | 3 AI plus 1 human, because qroker-game 3.2 fixes 4 players. Setup also allows 1–4 human Seats. |
| OQ-9 | Localization scope. | user request | ko only; ko+en; more | Korean and English for all UI text, help and errors. Card names are glyph based. No other language. |
| OQ-10 | Score table and hand-empty bonus (open-decisions #7). | qroker-game 2.2, 2.4, 2.9 | simulation | Placeholder only. The new-game configuration currently uses the owner-selected provisional values `[10, 5, 4, 3, 2, 1]` and bonus 5, both configurable. Final values are decided in P3 or later. |
| OQ-11 | Headless DOM test environment and browser tests. | user request | jsdom, happy-dom, Playwright | `happy-dom` as a devDependency, selected per test file. Playwright is deferred and optional (large browser download). Flagged decision D4. |
| OQ-12 | Depth of the Composite_Code visualization (qroker-game 8.3). `src/optical/fragments.ts` reads the codebook through `node:fs`, so the optical module cannot run in the browser without a change outside this spec. | qroker-game 8.3 | (a) schematic. (b) pixel patterns via optical module. | (a) schematic, pixel rendering deferred to the Scoring Companion integration. |
| OQ-13 | Staging of the third AI tier. | qroker-game 7.1, 7.5 | P1 or P2 | P1 ships `BEGINNER` and `ADVANCED` (the two levels required by 7.5). `EXPERT` follows in P2, which completes 7.1. |
| OQ-14 | Post-game disclosure of Guess values. | qroker-game 6.3 ("while the game is in progress") | never, or after the game | Never disclosed. |
| OQ-16 | Three-card rules and the shared code limit (owner decision, recorded by Kiro; implementation by Codex, `RULES_VERSION = 3`, later `RULES_VERSION = 4` with the deck-exhaustion ending): 3-card Hands, 36-card draw pile, draw from the first placement, game end by an empty Hand after a code placement, by a draw of the last pile card (at once, no bonus), or by five distinct codes, whole last batch scored, bonus only for the emptier. CLOSED for this version: the Hand size and the code limit are fixed rules. | owner decision; qroker-game 3.2, 3.5, 3.7, 3.13 to 3.15 | (a) fixed constants. (b) configuration fields. | CLOSED: (a), `HAND_SIZE = 3` and `COMPLETED_CODE_LIMIT = 5` are fixed for `RULES_VERSION = 3` and `4`; the game configuration has no fields for them. The prediction reward table and the hand-empty bonus stay configurable and provisional (OQ-10). Amendment 3 A3-4: `startingHandSize`, `completedCodeLimit` and `turnOrder` are now optional config fields. The defaults are still 3 cards, 5 codes and order P0–P3, so games and saves without the fields remain valid. CLOSED for `RULES_VERSION = 4` defaults; the extended configuration is an approved expansion. |
| OQ-17 | Starting draw pile when hand size is 12 (Amendment 3 A3-4): 52 − 4 − 4 × 12 = 0 cards. The first placement without a code ends the game at once (Deck_Exhaustion_End). The browser setup cap of 10 (`SETUP_LIMITS.startingHandSize.max`) prevents this for new games; at hand size 10 the draw pile is 8 cards. Legacy saves with 11 or 12 starting cards can still be resumed and replayed under their original rules (the engine and save format accept up to 12 via `STARTING_HAND_RANGE.max = 12`). No action needed for new games; legacy replay behavior is by design. | resolved for new games (browser cap = 10); legacy saves remain playable | — | documented; monitor if the engine cap should also be lowered |
| OQ-18 | Conflict between qroker-game Requirement 7.3 (decide and execute within 3 s) and the browser pause (can exceed 1 s, so decision + pause can exceed 3 s). | qroker-game 7.3; Amendment 3 A3-1 | (a) accept pause as outside scope of 7.3. (b) cap total time at 3 s. | flag for owner |
| OQ-19 | Provisional-scoring banner (14.8) hidden by CSS in a game (`table.css`). Logic present but invisible. | 14.8; Amendment 3 A3-5 | (a) remove CSS hide. (b) accept as obsolete now table is editable. (c) opt-in toggle. | flag for owner |
| OQ-15 | Board row direction and cell naming. | qroker-game Glossary | row 1 top or bottom | Row 1 at the top. This does not affect any rule, because rules use TL/TR/BL/BR relative to the screen. |

## Inconsistencies and Gaps Found in the Approved Documents

None of these changes an approved rule. Each is resolved here by a provisional default. IC-11 and IC-12 record an owner-directed update of this spec and its effect on earlier wording of this spec; they do not concern the approved qroker-game documents.

- **IC-1**: qroker-game design `AIStrategy.selectPlacement(view, deck: CardId[])` passes the deck contents to the AI, which conflicts with qroker-game Requirement 7.4 and with information isolation. This spec passes only the Player_View.
- **IC-2**: qroker-game design defines `CardId` as an object `{ suit, rank }` in Core Types but uses a `"suit-rank"` string in `DeckState`, `groupId` and the optical keys (`H-7`). This spec uses the string form.
- **IC-3**: qroker-game design `GridPosition` is described both as "row 1–8" and "row 0–7". This spec uses zero-based coordinates with notation conversion.
- **IC-4**: `PredictionBatch.groupIds` in qroker-game design are sorted card ids, so a public batch would reveal the 4 card identities and therefore the Hidden_Sum before collection is complete. This spec uses the Quad_Key in public structures.
- **IC-5** (historical, superseded by the owner's three-card rules): docs/open-decisions.md #6 listed the first-round exemption scope as undecided, while qroker-game Requirement 3.5 stated a per-player exemption. The owner has since removed the exemption (OQ-4, OQ-16); this spec follows Requirement 3.5 as amended.
- **IC-6**: qroker-game Requirements 6.1 and 7.4 (visible Board cards) and 6.4 (cards flipped at reveal) do not agree on whether Board cards are hidden (see OQ-1).
- **IC-7**: qroker-game Requirement 8.3 asks Practice Mode to render the Composite_Code for optical verification, but the optical module is a separate library that is not browser-loadable (see OQ-12).
- **IC-8**: qroker-game Requirement 11.4 says to "document the tiebreaking rule" while Requirement 3.9 says no separate tiebreak applies. This spec treats equal Guesses as equal scores and equal final Scores as shared ranks, and documents that no tiebreak exists.
- **IC-9**: Requirement 2.7 reveals earned scores together with the Hidden_Sum. With a strictly decreasing reward table, an observer can infer the absolute error of each Seat, but not the sign. This is inherent in the approved text and is recorded here, not changed.
- **IC-10**: qroker-game design `GamePhase` contains `INIT`, which no consumer can observe because `newGame` returns an already dealt state. This spec omits `INIT`.
- **IC-11** (owner-directed update to this spec, not an inconsistency of the approved qroker-game documents): The owner updated the human card-placement interaction. The update supersedes the earlier wording of Requirement 13 Criteria 3 and 4, which required card-first selection (select a Hand card, then a cell) and an orientation toggle with the values 0° and 180° for every card. The new interaction has two input paths that produce one Placement_Draft (drag and drop of an own-Hand card, and position first, card second), a Rotation_Control only for cards with Meaningful_Rotation, edge-adjacent grid snapping, and confirmation as the only path that sends `PLACE` (Requirement 13 Criteria 3, 4 and 10 to 16; Requirement 17 Criterion 7). Card-first selection stays allowed but is not required. This update is recorded as owner-directed and is not claimed to be approved earlier. It does not resolve OQ-1, OQ-3 or OQ-10, and it leaves the Identity_Visibility, reveal, scoring and initial-state policies unchanged.
- **IC-12**: The Rotation_Control is a human-input simplification. The Game_Engine, the `Orientation` type, the optical rules, the AI_Player actions, stored Games and replay logs keep orientation 180 valid for hearts and diamonds (Requirement 3 Criterion 3; Requirement 4 Criterion 5; Requirement 11 Criterion 2). A human Seat therefore never places a heart or diamond at 180°, while an AI_Player Seat may do so, and Requirement 13 Criteria 7 and 8 (orientation indicator on every visible or face-down card) still apply to cards placed by AI_Player Seats and to stored games.
