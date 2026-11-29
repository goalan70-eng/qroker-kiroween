// @vitest-environment happy-dom
// UI smoke test for three EXPERT (Advanced / 고급) AI seats (task 23.4).
// Plays a full game from the setup screen with 1 human + 3 EXPERT seats to the END screen.

import { afterEach, describe, expect, it } from 'vitest';
import { GUESS_MAX, GUESS_MIN } from '../core/score';
import { clickByLabel, label, mountTestApp, playHumanTurnAuto, typeInto, useMountCleanup } from './testing/mount';

useMountCleanup(afterEach);

describe('UI smoke: three EXPERT AI seats', () => {
  it('shows Beginner/Intermediate/Advanced (초급/중급/고급), selects EXPERT for all AI seats, and plays to END', () => {
    const app = mountTestApp({ seed: 11 });

    // Default English labels.
    for (const seat of ['P1', 'P2', 'P3'] as const) {
      const select = app.root.querySelector<HTMLSelectElement>(`#setup-difficulty-${seat}`);
      expect(select, `setup-difficulty-${seat}`).not.toBeNull();
      expect([...select!.options].map((o) => o.value)).toEqual(['BEGINNER', 'ADVANCED', 'EXPERT']);
      expect([...select!.options].map((o) => o.textContent)).toEqual(['Beginner', 'Intermediate', 'Advanced']);
    }

    // Switch to Korean and verify 초급 / 중급 / 고급.
    app.controller.setLanguage('ko');
    for (const seat of ['P1', 'P2', 'P3'] as const) {
      const select = app.root.querySelector<HTMLSelectElement>(`#setup-difficulty-${seat}`);
      expect([...select!.options].map((o) => o.textContent)).toEqual(['초급', '중급', '고급']);
      select!.value = 'EXPERT';
      select!.dispatchEvent(new Event('change', { bubbles: true }));
    }

    clickByLabel(app, label(app, 'setup.start'));
    const view0 = app.controller.getView('P0');
    expect(view0).not.toBeNull();
    expect(view0!.rules.seats.slice(1).map((s) => s.difficulty)).toEqual(['EXPERT', 'EXPERT', 'EXPERT']);

    for (let iter = 0; iter < 200 && app.controller.getModel().screen !== 'END'; iter++) {
      const view = app.controller.getView('P0');
      if (!view) break;
      if (view.phase === 'PLACEMENT' && view.turn === 'P0') {
        playHumanTurnAuto(app);
      } else if (view.phase === 'GUESS_COLLECT' && !view.guessSubmitted.P0) {
        for (const key of view.pendingQuadKeys) {
          typeInto(app, label(app, 'guess.input.label', { key, min: GUESS_MIN, max: GUESS_MAX }), '28');
        }
        clickByLabel(app, label(app, 'guess.submit'));
      } else if (view.phase === 'REVEAL') {
        clickByLabel(app, label(app, 'reveal.continue'));
      } else {
        break;
      }
    }

    expect(app.controller.getModel().screen).toBe('END');
    expect(app.controller.getModel().lastError).toBeNull();
  });
});
