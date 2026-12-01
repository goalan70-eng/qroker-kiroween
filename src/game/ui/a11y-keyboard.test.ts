// @vitest-environment happy-dom
// Claude Code, task 24.3 (requirements 16.6, 16.7): keyboard-only play and accessible names.
// Evidence class: fake DOM. happy-dom does not move focus on Tab and does not turn Enter into a native click, so
// `press` below emulates the click of a button or summary. Real-browser focus is covered by e2e/keyboard.spec.ts.
// No screen reader, layout or real device is exercised.
import { afterEach, describe, expect, it } from 'vitest';
import { memoryStore } from '../persistence/storage';
import { createGameAudio } from './game-audio';
import { mountTestApp, useMountCleanup } from './testing/mount';
import type { MountedApp, MountOptions } from './testing/mount';

useMountCleanup(afterEach);

/** The production composition: with audio, the page has its Settings button and popover. */
function mount(options: MountOptions = {}): MountedApp {
  const store = options.store ?? memoryStore();
  return mountTestApp({ ...options, store, audio: createGameAudio({ store }) });
}

const INTERACTIVE = 'button, input, select, textarea, summary, a[href], [role="button"], [tabindex]:not([tabindex="-1"])';

const one = <T extends Element = HTMLElement>(app: MountedApp, selector: string): T => {
  const found = app.root.querySelector(selector);
  if (found === null) throw new Error(`no element ${selector}`);
  return found as unknown as T;
};
const all = (app: MountedApp, selector: string): HTMLElement[] => Array.from(app.root.querySelectorAll(selector)) as unknown as HTMLElement[];

/** One key on the focused element. Enter and Space activate a button unless the page handled the key itself. */
function press(app: MountedApp, key: string): void {
  const target = (app.doc.activeElement ?? app.doc.body) as HTMLElement;
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  if (!event.defaultPrevented && (key === 'Enter' || key === ' ') && (target.tagName === 'BUTTON' || target.tagName === 'SUMMARY')) target.click();
  app.flush();
}

/** Focuses a control the way Tab would (it must be able to take the focus), then presses Enter. */
function enter(app: MountedApp, element: HTMLElement): void {
  element.focus();
  expect(app.doc.activeElement === element, `focusable: ${element.id || element.className}`).toBe(true);
  press(app, 'Enter');
}

function accessibleName(app: MountedApp, element: Element): string {
  const text = (node: Element | null): string => (node?.textContent ?? '').replace(/\s+/g, ' ').trim();
  const direct = element.getAttribute('aria-label')?.trim();
  if (direct) return direct;
  const referenced = (element.getAttribute('aria-labelledby') ?? '').split(/\s+/).filter(Boolean)
    .map((id) => text(app.doc.getElementById(id) as unknown as Element | null)).join(' ').trim();
  if (referenced) return referenced;
  const id = element.getAttribute('id');
  const explicit = id === null ? '' : text(app.root.querySelector(`label[for="${id}"]`) as unknown as Element | null);
  if (explicit) return explicit;
  const wrapping = text(element.closest('label'));
  if (wrapping) return wrapping;
  if (['BUTTON', 'SUMMARY', 'A'].includes(element.tagName) && text(element)) return text(element);
  return element.getAttribute('title')?.trim() ?? '';
}

const shown = (element: Element): boolean => element.closest('[hidden], [inert], [aria-hidden="true"]') === null;

/** Returns the number of interactive elements and the ones without a name. */
function audit(app: MountedApp): { readonly total: number; readonly unnamed: string[] } {
  const elements = all(app, INTERACTIVE).filter(shown);
  return {
    total: elements.length,
    unnamed: elements.filter((el) => accessibleName(app, el) === '').map((el) => `${el.tagName} #${el.id} .${el.className}`),
  };
}

function expectNamed(app: MountedApp, screen: string): void {
  const result = audit(app);
  expect(result.total, `${screen}: interactive elements`).toBeGreaterThan(0);
  expect(result.unnamed, `${screen}: elements without an accessible name`).toEqual([]);
}

function start(app: MountedApp, humans = 1): void {
  one<HTMLInputElement>(app, `#setup-humans-${humans}`).click(); // a radio is chosen with the arrow keys in a browser
  enter(app, one(app, '#setup-start'));
}

type Step = 'gate' | 'guess' | 'reveal' | 'place' | 'end';

/** Performs the next human step with the keyboard and reports which step it was; visits each screen through `seen`. */
function keyboardStep(app: MountedApp, seen: (step: Step) => void): Step {
  if (app.controller.getModel().screen === 'END') { seen('end'); return 'end'; }
  const gate = app.root.querySelector('#privacy-gate-ack') as unknown as HTMLElement | null;
  if (gate !== null) { seen('gate'); enter(app, gate); return 'gate'; }
  const inputs = all(app, '.guess-input');
  if (inputs.length > 0) {
    seen('guess');
    for (const input of inputs as unknown as HTMLInputElement[]) {
      input.focus();
      input.value = '28'; // typing
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
    enter(app, one(app, '#guess-submit'));
    return 'guess';
  }
  const next = app.root.querySelector('#reveal-continue') as unknown as HTMLElement | null;
  if (next !== null) { seen('reveal'); enter(app, next); return 'reveal'; }

  const occupied = all(app, '.board-cell--occupied').length;
  enter(app, one(app, '.hand-card:not(.is-disabled)'));
  enter(app, one(app, '.board-cell.is-legal'));
  const confirm = one<HTMLButtonElement>(app, '.placement-button--confirm');
  if (confirm.disabled) enter(app, one(app, '.placement-button--rotate'));
  seen('place');
  enter(app, one(app, '.placement-button--confirm'));
  const model = app.controller.getModel();
  expect(model.lastError).toBeNull();
  // After the handoff or a reveal the board may be off screen; when it is still shown it holds one more card or more.
  if (all(app, '.board-cell').length > 0 && model.gate === null) expect(all(app, '.board-cell--occupied').length).toBeGreaterThan(occupied);
  return 'place';
}

describe('keyboard-only play (requirement 16.6, fake DOM)', () => {
  it('keeps the setup controls in document order with no positive tabindex', () => {
    const app = mount({ seed: 11 });
    const ordered = all(app, INTERACTIVE);
    expect(ordered.filter((el) => Number(el.getAttribute('tabindex') ?? 0) > 0)).toEqual([]);
    const index = (selector: string): number => ordered.indexOf(one(app, selector));
    const sequence = ['#setup-seed', '#setup-random-seed', '#setup-humans-1', '#setup-humans-4', '#setup-difficulty-P1', '#setup-difficulty-P3', '#setup-start'].map(index);
    expect(sequence.every((i) => i >= 0)).toBe(true);
    expect(sequence).toEqual([...sequence].sort((a, b) => a - b));
    for (const control of ordered.filter((el) => ['BUTTON', 'SELECT', 'INPUT', 'SUMMARY'].includes(el.tagName))) {
      expect(control.getAttribute('tabindex'), `${control.id} stays reachable`).not.toBe('-1');
    }
  });

  it('moves the focus on the board with the arrow keys and keeps one tab stop', () => {
    const app = mount({ seed: 11 });
    start(app);
    const cells = all(app, '.board-cell');
    expect(cells).toHaveLength(64);
    cells[0]!.focus();
    press(app, 'ArrowRight');
    expect(app.doc.activeElement === all(app, '.board-cell')[1]).toBe(true);
    press(app, 'ArrowDown');
    expect(app.doc.activeElement === all(app, '.board-cell')[9]).toBe(true);
    expect(all(app, '.board-cell[tabindex="0"]')).toHaveLength(1);
  });

  it('confirms a placement with Enter', () => {
    const app = mount({ seed: 11 });
    start(app);
    const before = app.controller.getModel().actionCount;
    expect(keyboardStep(app, () => {})).toBe('place');
    expect(app.controller.getModel().actionCount).toBeGreaterThan(before);
  });

  it.each([
    ['help', '#game-help-open', '[role="dialog"]'],
    ['settings', '#game-settings-toggle', '#game-settings-panel'],
    ['quit confirmation', '#game-abandon-open', '[role="dialog"], [role="alertdialog"]'],
  ])('closes the %s with Escape and returns the focus to its opener', (_name, opener, overlay) => {
    const app = mount({ seed: 11 });
    start(app);
    const before = app.controller.getModel().actionCount;
    enter(app, one(app, opener));
    expect(app.root.querySelector(overlay) ?? app.doc.querySelector(overlay)).not.toBeNull();
    press(app, 'Escape');
    expect(app.root.querySelector(overlay) ?? app.doc.querySelector(overlay)).toBeNull();
    expect(app.doc.activeElement === one(app, opener)).toBe(true);
    expect(app.controller.getModel().actionCount).toBe(before);
    expect(app.controller.getModel().screen).toBe('GAME');
  });

  it('plays a whole game, from setup to a rematch, with the keyboard', () => {
    const app = mount({ seeds: [11, 12, 13] });
    start(app);
    const steps = new Set<Step>();
    for (let i = 0; i < 400; i++) if (keyboardStep(app, (step) => steps.add(step)) === 'end') break;
    expect(app.controller.getModel().screen).toBe('END');
    expect([...steps]).toEqual(expect.arrayContaining(['place', 'guess', 'reveal', 'end']));
    enter(app, one(app, '#end-rematch'));
    expect(app.controller.getModel().screen).toBe('GAME');
  });
});

describe('accessible names (requirement 16.7, fake DOM)', () => {
  it.each(['en', 'ko'] as const)('names every interactive element on every screen (%s)', (language) => {
    const store = memoryStore();
    const app = mount({ seed: 11, store, languages: [language] });
    expectNamed(app, 'setup');
    for (const summary of all(app, 'summary')) summary.click();
    expectNamed(app, 'setup with every section open');

    start(app, 2);
    const visited = new Set<Step>();
    for (const [name, opener] of [['settings', '#game-settings-toggle'], ['help', '#game-help-open'], ['quit', '#game-abandon-open']] as const) {
      if (app.root.querySelector('#privacy-gate-ack') !== null) break;
      enter(app, one(app, opener));
      expectNamed(app, name);
      press(app, 'Escape');
    }
    for (let i = 0; i < 400; i++) {
      const step = keyboardStep(app, (current) => {
        if (!visited.has(current)) { visited.add(current); expectNamed(app, current); }
      });
      if (step === 'end') break;
    }
    expect([...visited]).toEqual(expect.arrayContaining(['gate', 'place', 'guess', 'reveal', 'end']));
  });

  it('names the controls of the resume prompt', () => {
    const store = memoryStore();
    const first = mount({ seed: 11, store });
    start(first);
    keyboardStep(first, () => {});
    first.dispose();
    const second = mount({ seed: 11, store });
    expect(second.root.textContent).toContain('A game in progress was found');
    expectNamed(second, 'resume prompt');
  });

  it('gives each board cell its notation and state, and announces in a polite live region', () => {
    const app = mount({ seed: 11 });
    start(app);
    const names = all(app, '.board-cell').map((cell) => accessibleName(app, cell));
    expect(names).toHaveLength(64);
    for (const name of names) expect(name).toMatch(/^[A-H][1-8], (empty|occupied)/);
    expect(names.some((name) => name.includes('legal placement'))).toBe(true);
    expect(all(app, '[aria-live="polite"]').length).toBeGreaterThan(0);
  });

  it('would report an element without a name', () => {
    const app = mount({ seed: 11 });
    app.root.appendChild(app.doc.createElement('button'));
    expect(audit(app).unnamed).toHaveLength(1);
  });
});
