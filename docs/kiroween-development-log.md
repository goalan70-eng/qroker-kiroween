# Kiroween development provenance

Record actual tools and evidence. A task checkbox, commit subject or presence
of a Spec is not proof of which assistant executed an implementation. Do not
rewrite history or relabel Codex work as Kiro work.

## Baseline retained — directly inspected on 2026-11-16

- Owner-reported history: Kiro was the primary specification-driven tool and
  produced genuine specifications, hooks, task histories and implementation.
  This audit did not inspect original Kiro session transcripts and does not
  independently certify the generating tool of every historical commit.
- Directly verified artifacts: root `.kiro/specs/` and `.kiro/hooks/`, approved
  playable-game requirements/design/tasks, existing engine/UI/persistence,
  `a02f4cb` (happy-DOM composition/helpers) and `43a6357` (full-game smoke tests).
- Baseline `3ca08b9` has a privacy-test commit subject but actually changes only
  `.kiro/specs/qroker-game/design.md`. No corresponding privacy acceptance
  file existed. Preserve the commit and its change; do not infer missing work
  from its subject. Existing Kiro artifacts and task checkboxes remain intact.
- Main CI [run 43743550265](https://github.com/goalan70-eng/qroker-kiroween/actions/runs/43743550265)
  directly reported success for that base SHA. That is CI evidence for the
  baseline, not evidence that the missing acceptance test existed.

## 2026-11-16 — Issue #8: Task 21.3 audit and P1 evidence

- Issue: [#8](https://github.com/goalan70-eng/qroker-kiroween/issues/8).
- PR: [#12](https://github.com/goalan70-eng/qroker-kiroween/pull/12) (draft;
  no merge). PR-head GitHub Actions are separate from the successful main run
  and local checks above; their result was not yet available when this entry
  was finalized.
- Actual implementation and documentation tool: **Codex**. No Kiro execution
  occurred during this task; no existing work is newly attributed to Kiro.
- Supporting tools: Git, GitHub connector (Issue/CI inspection and PR),
  TypeScript, Vitest, happy-DOM, Vite, Playwright and installed Chromium
  159.0.8154.6. A separate Codex reviewer inspected tests read-only and helped
  strengthen the hidden-DOM schema assertions. No paid model API calls or
  Kiro credit-consuming commands were made.
- Files changed:
  - `src/game/ui/privacy-a11y.test.ts`: five missing acceptance tests using
    existing production composition and mount helpers.
  - `src/game/ui/placement-dom.test.ts`: fourteen IC-11 fake-DOM adapter/privacy
    tests; no new gameplay implementation.
  - `e2e/keyboard.spec.ts`: real Chromium keyboard/focus regression coverage.
  - `playwright.config.ts`: opt-in fresh production preview on 4173, retaining
    the normal development suite, its assertions, worker limit and timeouts.
  - `docs/practice-mode.md`: standalone English run/test/privacy/OQ guide.
  - `docs/practice-mode-p1-report.md`: requirement-by-requirement audit,
    executed commands, earlier failures and verification limits.
  - `docs/browser-testing.md`: correct obsolete shell-only scope; document preview.
  - `README.md`: link the guide, report and provenance log.
  - This provenance file.
- Tests: both complete `E2E_SEEDS=200` Vitest runs passed (109 files / 3,038
  tests, 1,200 headless games); both type checks, build, codebook check, Hook
  validation and 10 Node self-tests passed. Final dedicated development
  Playwright run passed 41 tests; fresh built-preview run passed 36 tests.
  Targeted final privacy/placement assertions passed after review.
- Evidence and limitations: initial sandbox timeout/temp-rename failures and
  a browser artifact-directory collision are recorded, not suppressed.
  Fake-DOM, model, Chromium automation and emulated viewport/touch evidence
  are separated. Human manual dev/preview games, real devices, Firefox/Safari,
  offline and phone cameras remain unverified. Task 22 is not signed off.
- Preserved: all `.kiro/`, `src/optical/`, frozen codebook, game rules, engine,
  production UI, AI strategies, dependency lockfile and unrelated history.
- Commit references: test/config work `42a68aa`; acceptance guide/report and
  provenance `eaa0a46`; PR cross-reference is the subsequent documentation
  commit (`git log -- docs/kiroween-development-log.md`).
  No amend/rebase/history rewriting is used. Branch remains for review;
  no merge, application deployment or application publication is authorized by this entry.

## 2026-11-16 — Owner-approved provisional score revision

- Context: [Issue #9](https://github.com/goalan70-eng/qroker-kiroween/issues/9).
  The owner explicitly requested `10 / 5·4·3·2·1 / 5` in this chat. This
  authorizes the default-score revision, not completion of the balance study.
- Implementation tool: **Codex**. Supporting tools: TypeScript, Vitest,
  happy-DOM, Vite, Playwright/Chromium 159.0.8154.6 and Git/GitHub. No Kiro
  execution or paid model API request occurred.
- Changed files: `src/game/core/score.ts` (new defaults, provisional flag kept),
  `src/game/core/score.test.ts` (exact/error/cutoff/bonus contract),
  `src/game/persistence/storage.test.ts` (legacy-score save round trip),
  `src/game/ui/overlays/help.test.ts` (derive prohibited score tokens rather
  than pin the obsolete defaults), `.kiro/specs/qroker-playable-game/design.md`
  (owner-authorized numeric examples and compatibility note),
  `docs/practice-mode.md` (current points table) and this log.
- New games: exact Guess 10; absolute errors 1–5 score 5,4,3,2,1; error ≥6
  scores 0; empty-Hand bonus +5. Existing saves retain their serialized
  ScoreConfig and already-earned scores. Replay semantics, RULES_VERSION,
  save format, game flow, optical codebook and Kiro task history are unchanged.
  Earlier diagnostic reports are historical evidence and were not rewritten.
- Verification: new contract tests first failed on the old defaults (7
  expected failures); after the change, root/game type checks and build
  passed. `E2E_SEEDS=200 npm run test:ci`: **109 files / 3,048 tests passed**
  (89.64 s), including 1,200 headless games. Fresh built-preview Chromium:
  **4/4 passed** (1.4 min), covering full game, public reveal/scoring,
  save/resume and calibrated Guess scoring after reload. Command:
  `PLAYWRIGHT_PREVIEW=1 npx playwright test game.spec.ts persistence.spec.ts --grep 'one human and three BEGINNER|earned and cumulative points|calibrated Guesses|Continue restores Board'`.
- Limits: no claim that these values are balanced; Issue #9's comparative
  experiments remain outstanding. No new human/device or Firefox/Safari
  testing, merge or deployment. Branch `codex/issue-9-score-table` is based on
  the unmerged Issue #8 branch so that the existing audit PR remains separate.
- Commit: `5d75eee`. PR: [#13](https://github.com/goalan70-eng/qroker-kiroween/pull/13)
  (draft, stacked on PR #12; no merge). The successful local checks above are
  distinct from the new PR-head GitHub Actions result, which is not yet verified.

## 2026-11-20 — Offline Android companion prototype

- Context: owner-requested Android prototype using the local 30 mm uniform-bar
  layout. Related optical research: [Issue #16](https://github.com/goalan70-eng/qroker-kiroween/issues/16).
  The source and evidence are on `codex/android-offline-companion`.
- Actual implementation and test tool: **Codex**. Supporting tools: Git,
  PowerShell, Python, JDK 21, Android SDK Build Tools and ADB. The historical
  handoff identifies **Kiro** as the author of sections 0–10. The Codex
  implementation and validation appear in subsequent sections.
- Files: `prototypes/android-offline-companion/` contains the native Java
  app, build and test scripts, and text evidence. The companion handoff is
  `docs/optical-v2/android-prototype-handoff.md`.
- Verification: the APK built and its signature verified, 19 JVM regression
  checks passed, and the 480-row deck audit reproduced from the imported
  source. In Android API 36 with networking disabled, a synthetic camera
  sequence exercised scoring, a missing card, and restoring two rounds and
  13 points after restarting the app.
- Evidence and limits: recognition results are from synthetic inputs. Real
  phone cameras and printed cards await testing. The prototype build uses
  local 30 mm data and fixtures. Artwork, print assets, APKs and signing keys
  are held locally. Optical V2 acceptance and scoring decisions remain open
  as recorded in the handoff.
- Source and evidence commit: `8d91e53`.

## 2026-11-20 — Android confirmation race

- Codex added the device-side cancellation and duplicate-scoring tests in
  `dcc17f8`. On the original score code, delaying the result of a changed
  scene reproduced two stale 10-point writes, one for a missing card and
  one for a different complete group.
- Codex changed the Android companion to confirm the same group on a new
  Camera2 capture requested after the tap. The code and tests are under
  `prototypes/android-offline-companion/`. The report records the capture
  boundary and the remaining physical-test limits.
- Supporting tools: JDK, Android SDK, PowerShell, ADB and Android API 36
  emulator. The APK build and signature verification succeeded. All 33 JVM
  checks passed. The offline emulator recorded 10 points, blocked repeats
  and restored the score after restarting the app.
- Evidence: the delayed-result race was controlled in the JVM. The emulator
  exercised camera confirmation and score persistence with a synthetic scene.
  Real phone and printed-card timing remains unmeasured.

## 2026-11-20 — Android confirmation capture matching

- Codex reproduced a dropped-confirmation case at `3b26ecb`. A later
  preview could supply the submission number when the requested image
  was unavailable. The companion now matches the requested exposure by
  its exact timestamp. It buffers a small number of early image deliveries
  and prioritizes the matched image over preview decoding.
- Changes: `ConfirmationFrame.java`, `LiveCamera.java`, `OfflineTest.java`
  and the guess-flow report within `prototypes/android-offline-companion/`.
  The workspace-level `AGENTS.md` separately records the read-only rule
  for Kiro files in all local checkouts.
- Supporting tools: JDK, Android SDK, PowerShell and Android API 36
  emulator via ADB. The JVM check for the dropped image failed before
  the fix. After the change 37 JVM checks passed, the APK signature
  verified, and the offline emulator scored and restored one 10-point
  round while blocking repeats. Physical camera timing remains unmeasured.

## 2026-11-21 — Local Optical V2 screen playtest

- **Codex** composed the 52 Kennard faces, evaluated partial marker loss,
  and added the standalone screen playtest. It reuses the existing
  Kiro-specified game and the Codex Android companion. The companion
  confirmation-frame fix is recorded in `903d37a`.
- Source and reproducible checks are in `prototypes/screen-playtest/`.
  The web layer presents the 52 matching card faces and a scannable
  2×2 layout for the sample or a code the game has already revealed.
  Android uses the latest trial word table, replicated observations
  on the original grid, and a one-sided central observation. The
  protected V1 format and canonical game rules are independent.
- Layout experiments used the same 30 mm assembly and Joker artwork.
  The trial word set increased minimum pairwise bit distance from 8 to
  13. The central-grid variant read 22/26 deliberately damaged groups
  versus 13/26 before adding the central observation. Its 160 synthetic
  comparison cases matched the previous layout's verdicts.
- Supporting tools: Python, TypeScript, Vite, Playwright Chromium,
  JDK, Android SDK and ADB. Browser captures with only the composite code
  retained both sets of four IDs and gave sums 27 and 20. Covering the
  central code while leaving the visible ranks intact caused rejection.
  The JVM also verified cancellation of a pending guess, two scores,
  persistence and duplicate rejection. The screen APK was signed and
  installed on the offline emulator. System UI stopped responding
  before its camera flow could be verified. The owner reported
  successful screen recognition on a phone. Controlled real-device and
  printed-card measurements are pending.
- Local inputs, artwork, screenshots, videos, binaries and signing
  materials stay outside Git. No milestone approval is implied by
  this local experiment.

## 2026-11-22 — Archive matched optical stress and scoring checks

- Codex recorded the 2026-11-21 stress comparison at `aa0f384` in
  `prototypes/screen-playtest/stress/` and added its replay commands.
  The renderer's local inputs and derived captures remain outside Git.
- Java and Python checks compared 1,490 matched scenarios per variant.
  Complete groups read correctly in 1,198/1,394 and 1,204/1,394 cases.
  Both readers rejected all 96 incomplete or occluded groups. No wrong
  identities were observed. The six additional reads occurred at 60°
  with low light and partial glare.
- JVM replay canceled a pending guess on card removal, replacement by
  another group with the same or a different sum, and a dropped
  confirmation. A new matching capture scored and restored its record.
  Printed-card performance and Android camera delivery timing remain
  unmeasured in this audit.

## 2026-11-23 to 2026-11-24 — ScreenCheck checklist, three-card rules and private guess/reveal checks

- **Kiro** authored the physical-device ScreenCheck playtest checklist
  (`8a054c8`) and updated the specification for the three-card rules and save
  compatibility (`7f27ebe`). End-of-turn hook notifications and automatic
  review approval were restored in `3e7a626`.
  [ScreenCheck checklist](validation/screencheck-real-device-checklist.md) ·
  [Private guess and reveal evidence](validation/kiro-private-guess-reveal-en.md)
- The verification report records the player's own guess display, a placement
  completing two codes, and a replay using a guess of 27 for B2. The automatic
  Kiro post-task hook was still unverified on that date.

## 2026-11-25 to 2026-11-28 — Rules v4, offline game and judging package

- **Codex** added Blind mode, refined the card table, and implemented
  immediate game ending on deck exhaustion (`eb6c2e9`, `4839468`). **Kiro**
  documented the deck-exhaustion rule in `891a971`. The web game also gained
  turn timers and sound effects (`a15613d`).
  [Rules v4 verification](validation/deck-exhaustion-rule-verification.md)
- The standalone offline web build (`dist/QRoker.html`) and Android companion
  updates (0.2.12 → 0.2.14 → 0.2.27) landed in `d0ab43d`, `7c83606` and
  `44c56d5`. The fixed judging snapshot is `kiroween-2026-final` at `de5bcc5`,
  with Android 0.2.27 and SPDX/hook documentation finalized in `b50898f`.
  [Judging package and Android verification history](../prototypes/android-offline-companion/README.md)

## 2026-11-29 — Kiro Task 22.2 and post-Kiroween game/companion updates

- **Kiro**'s automatic post-task hook recorded a passing Task 22.2 run at
  02:21:06 KST on `226af239faae` with local changes (`1b02a1e`, `f6df053`).
  The report preserves the preceding unsuccessful runs and their revisions.
  [Kiro hook evidence](practice-mode-p1-report.md#task-222-re-verification-run-kiro-spec-task-2026-11-29)
- **Antigravity** added three-tier AI (`BEGINNER` with code-completion
  priority, `ADVANCED`, and Bayesian `EXPERT` with spec-aligned labels),
  independent BGM/SFX volume and mute controls, multi-track BGM selection,
  IndexedDB persistent user-BGM upload/removal with automatic session-memory
  fallback, the seven default Google Flow BGM tracks and credits, and the
  post-Kiroween spec delta document (`71e39b4`–`e3efb4b`, merged via
  PR #27 `8b67f67`).
  [Post-Kiroween specification changes](game/spec-delta.md) ·
  [Artwork and sound credits](submission/credits.md)
- **Codex** adapted browser and SFX regression tests (`c03cf44`, `7884624`,
  `8333c9b`), added match/scoring settings, configurable turn order and table
  seating, the four-player round score display, consolidated settings, and
  intro-to-loop playback for the seven built-in tracks (`b6166f5`), and
  released Android 0.2.30 with editable scoring, a defaults reset, and a
  choice of points or distance from the correct answer (`d1d55de`).
  A dangling external `AGENTS.md` link was removed in `d0f86ca`.

## 2026-11-29 — Codex verification of the updated builds

- Type checks, the web build and the frozen codebook checks passed. Vitest
  passed 3,076 tests across 115 files with a 15-second command-line test
  timeout. The optical tests reused a duplex reference calculation and
  rendered a smaller sample region. One complete-game privacy test received
  its own 15-second timeout. Test assertions were retained.
- Chromium passed 63 production scenarios and five development placement
  scenarios. Separate offline HTML checks covered language switching with
  fixed artwork, unlimited placement time, scoring reset, custom starting
  hands, manual seating, and all seven intro-to-loop tracks.
- Android 0.2.30 passed 141 JVM checks using synthetic images and scoring
  cases. Both APK signatures were checked. Earlier Android emulator checks
  covered synthetic camera input, scoring, and restoring records after
  restart. Recognition rate and latency with real phones and printed cards
  remain unmeasured.
  [Physical-device checklist](validation/offline-reader-real-device.md)

## 2026-11-29 — Release `v0.3.0` preparation (CI timeout split, docs sync, split-build preview E2E)

- **Antigravity** ported the `blurred non-integer scales` `it.each` split from
  `qroker-ci-repair` into `src/optical/detect.test.ts` (preserving all 12 sizes
  × 52 patterns and assertions without weakening coverage) and added raster
  bounds checks in `src/optical/testing/physical-card.test.ts`.
- Updated `src/game/ui/index.html` footer link, `README.md`, `README.ko.md`,
  `PROJECT_BRIEF.md`, `docs/practice-mode.md`, `docs/submission/devpost-en.md`,
  `prototypes/android-offline-companion/README*.md`, and
  `docs/validation/offline-reader-real-device*.md` for the `v0.3.0` release
  (preserving `kiroween-2026-final` as the archived Nov 28 judging snapshot,
  updating Kiro `tasks.meta.json` counts to 63/81, documenting new match/audio
  settings, and updating Android references to `0.2.30`).
- Verification: `npm run typecheck`, `npm run typecheck:game`,
  `npm run check:codebook`, `npm run test:ci` (**115 files, 3,087 tests passed**
  under the standard 5 s test timeout in 144.51 s), `npm run build` (`dist/web`),
  and `npm run build:standalone` (`dist/QRoker.html`) all passed.
- Real-browser split-build verification (`PLAYWRIGHT_PREVIEW=1` against built
  `dist/web/`, Chromium 159.0.8154.6): all **63/63 production scenarios passed**
  (`desktop-layout.spec.ts`, `game.spec.ts`, `keyboard.spec.ts`,
  `persistence.spec.ts`, `turn-timers.spec.ts`). Manual human playthrough of the
  new web build, real-phone/printed-card testing of Android `0.2.30`, and demo
  video re-recording remain owner-verified items.

## 2026-11-30 — English wording pass

- **Claude Code** revised player-facing English on top of `c5c1c7d`: end,
  reveal, help, setup and audio strings; one term for board spaces; completed
  four-card groups called codes; Android scorecard and scan messages; and the
  README, rules, running guide, submission text, Android guide and credits.
  Tests that pin this wording were updated. The `provisional scoring` label
  and the 90°/270° error message are unchanged because the Kiro specification
  states them. Prediction wording is unchanged where privacy tests exclude the
  word "guess". No `.kiro` file was changed.
- Verification: both type checks passed, Vitest passed 3,087 tests in 115
  files, Playwright passed 68 Chromium scenarios on the development server,
  and the Android resources and Java sources compiled. No APK was built, and
  no release, tag or hosted build was changed.

## 2026-11-30 — Standings order and end screen fixes

- **Claude Code** listed the score tables on the reveal and final screens by
  total, highest first, with seat order inside a tie. Seating around the table
  during play is unchanged. The final screen now opens at its title and
  ranking while keyboard focus stays on Rematch. On narrow screens Cancel sits
  above the docked hand. Korean end, help and setup text was aligned with the
  English wording and uses one term for a completed code.
- Verification: type checks passed, Vitest passed 3,089 tests in 116 files,
  and Playwright passed 68 Chromium scenarios on the development server. A
  scripted browser pass at 1280, 1024, 390 and 360 px widths checked Cancel,
  the final screen position and table order. Phone sizes were emulated; no
  real device was used. No release, tag or hosted build was changed.

## 2026-11-30 — Result screen priority

- **Claude Code** reordered the final screen: winner line, ranking with first
  place highlighted, scores by round (now at every width), controls, then the
  reveal history folded under a disclosure. The side scoreboard stays and is
  narrower. On phones the ranking fits without sideways scrolling and omits the
  hand size, which the scoreboard below still shows.
- Verification: both type checks passed, Vitest passed 3,091 tests in 116
  files, and Playwright passed 68 Chromium scenarios on the development server.
  Scripted checks at 1280, 1024, 390 and 360 px widths covered the layout and
  keyboard opening of the history. Phone sizes were emulated. Nothing was
  released or deployed.

## 2026-11-30 — Release `v0.3.1` preparation

- **Claude Code** updated release links and the in-game source link to
  `v0.3.1`, and set the Android scorekeeper to 0.2.31 (version code 33). Commit
  `c5c1c7d`, an earlier English copy pass made on the same day, is included;
  this log does not record which tool made it.
- This release contains the wording pass, standings order and result screen
  work recorded above. No `.kiro` file was changed. Continuous integration, the
  published files and the hosted build are checked after this entry is committed.

## 2026-12-01 — Tasks 23.1 and 23.4 verification, 23.3 record and 24.3 tests

- **Kiro** verified tasks 23.1 and 23.4 against the existing code and tests and
  checked them, noting that Antigravity implemented them.
- **Claude Code** added the EXPERT decision-time test and record for task 23.3,
  and the two accessibility test files of task 24.3, with an `audio` option on
  the test mount helper. No production source and no `.kiro` file was changed by
  Claude Code. Verification of 23.3 and 24.3 by Kiro is pending.
- Limits: contrast covers the tokens of `tokens.css` only; keyboard and name
  checks are fake-DOM evidence. No screen reader or real device was used.

- **Kiro** verified tasks 23.3 and 24.3 and committed the four checkbox changes
  with their notes (`0df8f99`). Tasks 23, 23.2 and 24 remain open. **Claude
  Code** then updated the task counts in the READMEs and submission text.

## 2026-12-01 — Rule descriptions aligned

- **Claude Code** noted in the Android help, its guides and the rules page that
  the scorekeeper records round points only and the empty-hand bonus is added by
  hand; made the Korean web help state that the five-code target is a default;
  and recorded the configurable match rules in the post-Kiroween spec delta. No
  rule, scoring code or `.kiro` file changed. No release or hosted build was
  changed.

## 2026-12-02 — Release `v0.3.2` preparation

- **Claude Code** updated release links and the in-game source link to
  `v0.3.2` and set the Android scorekeeper to 0.2.32 (version code 34). It also
  restored two earlier version numbers in the English Android guide that the
  `v0.3.1` preparation had rewritten, and corrected the tool attribution so the
  Codex scorekeeper work ends at 0.2.30.
- This release contains the rule descriptions aligned above and the
  accessibility and timing tests. No rule or scoring code changed. Continuous
  integration, the published files and the hosted build are checked after this
  entry is committed.

## 2026-12-03 — Browser game changes after `v0.3.2`

- **Codex** refined the result screen and removed its duplicate scoreboard
  (`7321b1e`). It added live standings to the play area and highlighted the
  active seat (`6924062`).
- **Codex** added the one-time first-prediction hint and automatic human
  actions on timeout (`7193a6e`). It stabilized the desktop setup layout
  and corrected the browser test's deck selector (`84ec04d`), then set the
  AI wait to 20% of the configured phase limit (`008434e`).
- **Verification.** Local checks on `008434e` passed 3,143 Vitest tests and 12
  targeted Chromium tests, plus type checking and the build. Playwright's
  simulated clock verified 200 ms for a 1-second placement limit and
  1,400 ms for a 7-second prediction limit. Full GitHub Actions verification
  passed on `84ec04d`. On `008434e`, GitHub Actions passed the type, codebook,
  Vitest and build steps and was cancelled during Playwright.
  [Passed run](https://github.com/goalan70-eng/qroker-kiroween/actions/runs/46994693890) ·
  [Cancelled run](https://github.com/goalan70-eng/qroker-kiroween/actions/runs/46999257427)
- A resumed human turn receives its configured time again. The public site
  and release downloads remain at `v0.3.2`.

## 2026-12-04 — Turn timer input limits

- **Codex** raised the placement and prediction limits to 1000 seconds and
  restricted both inputs to whole seconds. Updated the browser help and
  documentation to match the development build (`4e2589c`).
- **Verification.** Local checks passed 255 targeted Vitest tests, the web
  build, and Chromium checks for the input limit, timeout and mobile setup.
  A later local run passed all 70 Playwright tests in 8m 12s on Windows
  with headless Chrome and four parallel workers.
  GitHub Actions passed type checks, the codebook check, 3,143 Vitest tests
  across 118 files, and the build. The job was cancelled after 17m 43s of
  Playwright, before it reached the timer tests.
  [GitHub Actions run](https://github.com/goalan70-eng/qroker-kiroween/actions/runs/47348828634)
- **Codex** raised the verification job limit from 20 to 30 minutes after
  two consecutive runs were cancelled around the 20-minute mark. The
  existing Playwright cases, worker count and assertions remain in place.

## 2026-12-05 — Release `v0.3.3` preparation

- **Codex** aligned the public web release and the Kiroween submission links
  on one source tag, which also builds the offline HTML. The browser setup caps the
  starting hand at 10 cards, and compatible older saves can still resume.
- The Android scorekeeper source and APKs are from version `0.2.32`, with
  standard installer attached to the release. The archive-signed installer
  remains available from `v0.3.2`.
  The project owner reported successful use with physical cards and an
  Android phone. The device model and detailed checklist observations were
  not recorded.

## 2026-12-05 — Desktop reveal and submission candidate `v0.3.4`

- **Codex** centered the live standings, prediction form, and reveal on the
  left of the desktop board. The magnifier stays visible on the right during
  reveals. The AI prediction pause is capped at 500 ms, with shorter waits
  preserved for short prediction settings.
- Local verification covered three desktop sizes, mobile reveals, a turn
  completing two codes, and offline play from the standalone HTML. The package
  uses the existing standard Android scorekeeper APK (`0.2.32`, version code 34).
