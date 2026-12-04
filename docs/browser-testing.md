# QRoker Playwright browser regression tests

Playwright Test runs on real headless Chromium (no AI model, MCP server or Kiro credits).
The tests live under `e2e/` and are **separate** from Vitest, which continues
to cover pure logic, unit tests, headless simulations and synthetic optics.

## Current scope and limitations

The production entry page `/` now connects the actual player screens. Existing
`game.spec.ts` and `persistence.spec.ts` cover full games, private hand-over,
Guess/reveal, scoring, replay/rematch, overlays, small viewports and saving.
`keyboard.spec.ts` covers keyboard placement and focus. `desktop-layout.spec.ts`
checks fixed layout and fullscreen behavior at 1024×576, 1280×800 and 1920×800.
`turn-timers.spec.ts` covers the timers, automatic actions, per-phase Unlimited
settings, device handoffs and automatic reveal continuation. The injected
scheduler tests in `src/game/ui/controller.test.ts` check the AI delay for
default, custom and Unlimited settings.

The original regression suite also targets the **developer-only** playground:
`src/game/ui/dev/placement-playground.html`. Vite serves it in development;
the production Vite build does not include it.

The playground tests verify:

- Browser launch and seeded 8x8 board/hand creation
- Position-first placement with explicit confirmation
- Actual mouse drag and drop preview, then confirmation
- 180-degree orientation control on a rotation-relevant suit only
- 390px Korean UI viewport with no horizontal document overflow

These suites do not validate a real Android handset, physical card-camera
reading, Firefox/Safari or complete release readiness. Touch emulation is not
physical touch evidence. Previous manual browser evidence appears in
`docs/game/placement-verification.md`.

## Local Windows usage

From QRoker's repository root with Node 24 and npm:

```powershell
npm ci
npx playwright install chromium
npm run test:e2e
```

To see the browser visually:

```powershell
npm run test:e2e -- --headed
```

Playwright starts and stops a temporary Vite development server using
`playwright.config.ts` (unless an existing local server is available).
No external API credentials are required.

For a fresh production build, run `npm run build`, set `PLAYWRIGHT_PREVIEW=1`
and run `npx playwright test desktop-layout.spec.ts game.spec.ts keyboard.spec.ts persistence.spec.ts turn-timers.spec.ts`.
This starts `npm run preview` on port 4173 and disables server reuse. Do not
include the playground in a preview run: it intentionally is not built.
PowerShell and POSIX commands are in [Practice Mode](practice-mode.md).

## GitHub Actions

The existing read-only `.github/workflows/verify.yml` automatically runs
on PRs and pushes to `main`. After the current type checks, Vitest and build,
it installs Chromium dependencies and runs `npm run test:e2e`.
A failed browser test makes the workflow fail; screenshots, traces and HTML
test reports are available in the failed-run artifact when the upload step runs.

The full workflow passed at [`84ec04d`](https://github.com/goalan70-eng/qroker-kiroween/actions/runs/46994693890).
At [`008434e`](https://github.com/goalan70-eng/qroker-kiroween/actions/runs/46999257427),
types, codebook, Vitest and build passed, and the workflow was cancelled during
Playwright. The [development log](kiroween-development-log.md) lists the local
checks for that commit.

Tests and browser binaries are downloaded as development dependencies.
The browser runner uses one worker and limited retry to reduce flakiness.
The browser tests make **no OpenAI API requests** and do not access ntfy or
local secrets. The public repository's GitHub-hosted standard runner is free
under GitHub's published conditions.

## CI principles

- Preserve the existing `npm run test:ci` and optical verification steps.
- No change to gameplay code or Kiro Specs solely to satisfy these tests.
- Do not mask failing tests with skips or unconditional retries.
- Browser failures and screenshots are evidence, not proof of full release readiness.
