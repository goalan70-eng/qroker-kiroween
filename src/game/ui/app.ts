// App composition (task 21.1): the production wiring of the composition host and the controller, with every service
// injected. `main.ts` calls it with the real services; the DOM tests (`testing/mount.ts`) call it with fakes, so both run
// the same composition and there is no parallel implementation. This module uses no timer, `navigator`, `crypto`,
// `localStorage` or `Date`: everything comes from `deps`.
import type { KeyValueStore } from '../persistence/storage';
import type { AudioController } from './audio-settings';
import { mountApp } from './controller';
import type { AppHandle, MountDeps, Schedule } from './controller';
import { createGameScreen } from './screens/game';
import type { GameScreen } from './screens/game';
import type { TimerClock } from './components/seat-timers';
import { mountShell } from './shell';

export interface StartAppDeps {
  readonly timerClock?: TimerClock;
  readonly playSound?: MountDeps['playSound'];
  readonly audio?: AudioController;
  readonly doc: Document;
  /** Initial language candidates. The main game supplies the English default. */
  readonly languages: readonly string[] | string | null | undefined;
  readonly schedule: Schedule;
  readonly randomSeed: () => number;
  readonly store: KeyValueStore;
  readonly nowIso: () => string;
  readonly strategyFor?: MountDeps['strategyFor'];
}

export interface StartedApp {
  readonly controller: AppHandle['controller'];
  readonly host: GameScreen;
  /** Disposes the app and the host. Idempotent: the second call does nothing. */
  dispose(): void;
}

/** Creates the shell and game host, then connects them to the controller. */
export function startApp(root: HTMLElement, deps: StartAppDeps): StartedApp {
  const shell = mountShell(root, deps);
  const host = createGameScreen({
    timerClock: deps.timerClock,
    audio: deps.audio,
    settingsShell: deps.audio === undefined ? undefined : shell,
    doc: deps.doc,
    root,
    randomSeedText: () => String(deps.randomSeed()),
  });
  const app = mountApp(root, {
    playSound: deps.playSound,
    doc: deps.doc,
    languages: deps.languages,
    schedule: deps.schedule,
    randomSeed: deps.randomSeed,
    store: deps.store,
    nowIso: deps.nowIso,
    ...(deps.strategyFor === undefined ? {} : { strategyFor: deps.strategyFor }),
    renderer: host.render,
  }, shell);
  let disposed = false;
  return {
    controller: app.controller,
    host,
    dispose: () => {
      if (disposed) return;
      disposed = true;
      app.dispose();
      host.dispose();
    },
  };
}
