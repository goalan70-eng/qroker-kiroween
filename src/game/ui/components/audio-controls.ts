/**
 * Settings popover with language, BGM tracks, and volume controls.
 *
 * Rules kept here:
 * - No HTML parsing (`textContent` / `setAttribute` only via `createH`).
 * - The popover and its `<input>` / `<select>` controls exist in the DOM ONLY while open, so closed
 *   states contain no settings form controls.
 * - Purely depends on `AudioController`, `createH`, `getLanguage`, and `Translate`.
 */

import { getLanguage } from '../../i18n';
import type { AudioController, AudioSettings } from '../audio-settings';
import { BGM_TRACK_NONE } from '../audio-settings';
import type { BgmTrack } from '../bgm-catalog';
import { createH } from '../dom';
import type { CreateDoc } from '../dom';
import { MAX_USER_BGM_MB } from '../user-bgm-store';
import type { Translate } from './card-face';

export interface AudioControlsDocument extends CreateDoc {
  addEventListener?(type: string, listener: EventListener): void;
  removeEventListener?(type: string, listener: EventListener): void;
}

export interface AudioControlsHandle {
  readonly element: HTMLElement;
  readonly button: HTMLElement;
  update(): void;
  close(): void;
  setHidden(hidden: boolean): void;
  dispose(): void;
}

type StatusKind = 'NONE' | 'SAVED_DURABLE' | 'SAVED_SESSION' | 'TOO_LARGE' | 'DECODE_FAILED';

function setText(el: HTMLElement, text: string): void {
  if (el.textContent !== text) el.textContent = text;
}

function setHiddenAttr(el: HTMLElement, hidden: boolean): void {
  if (hidden) el.setAttribute('hidden', '');
  else el.removeAttribute('hidden');
}

function inputValue(el: HTMLElement): string {
  const value: unknown = (el as unknown as { value?: unknown }).value;
  return typeof value === 'string' ? value : (el.getAttribute('value') ?? '');
}

function inputNumber(el: HTMLElement): number {
  const parsed = Number(inputValue(el));
  return Number.isFinite(parsed) ? parsed : 0;
}

function setInputValue(el: HTMLElement, value: string): void {
  (el as unknown as { value: string }).value = value;
  el.setAttribute('value', value);
}

function setDisabled(el: HTMLElement, disabled: boolean): void {
  (el as unknown as { disabled: boolean }).disabled = disabled;
  if (disabled) el.setAttribute('disabled', '');
  else el.removeAttribute('disabled');
}

function clear(el: HTMLElement): void {
  while (el.firstChild !== null) el.removeChild(el.firstChild);
}

interface TrackOptionRef {
  readonly track: BgmTrack;
  readonly el: HTMLElement;
}

interface PanelRefs {
  readonly panel: HTMLElement;
  readonly title: HTMLElement;
  readonly closeBtn: HTMLElement;
  readonly trackLabel: HTMLElement;
  readonly trackSelect: HTMLElement;
  offOption: HTMLElement;
  trackOptions: TrackOptionRef[];
  trackSig: string;
  readonly addBtn: HTMLElement | null;
  readonly removeBtn: HTMLElement | null;
  readonly fileInput: HTMLElement | null;
  readonly statusEl: HTMLElement;
  readonly bgmLabel: HTMLElement;
  readonly bgmMuteBtn: HTMLElement;
  readonly bgmSlider: HTMLElement;
  readonly bgmValue: HTMLElement;
  readonly sfxLabel: HTMLElement;
  readonly sfxMuteBtn: HTMLElement;
  readonly sfxSlider: HTMLElement;
  readonly sfxValue: HTMLElement;
  readonly bgmNote: HTMLElement;
}

/** Renders the settings button and mounts its controls on demand. */
export function renderAudioControls(
  doc: AudioControlsDocument,
  slot: HTMLElement,
  audio: AudioController,
  tr: Translate,
  preferences?: { readonly languageRow?: HTMLElement; readonly boardViewButton?: HTMLElement },
): AudioControlsHandle {
  const h = createH(doc);
  preferences?.languageRow?.parentNode?.removeChild(preferences.languageRow);
  const general = preferences === undefined ? null
    : h('div', { class: 'settings-general' }, preferences.languageRow, preferences.boardViewButton);
  let disposed = false;
  let open = false;
  let statusKind: StatusKind = 'NONE';
  let panelRefs: PanelRefs | null = null;

  const button = h('button', {
    id: 'game-settings-toggle',
    focusKey: 'game-settings-toggle',
    class: 'game-bar__button',
    attrs: { type: 'button' },
    aria: { expanded: 'false', haspopup: 'dialog' },
    on: {
      click: () => {
        if (disposed) return;
        if (open) closePanel(false);
        else openPanel();
      },
    },
  });

  const container = h('div', { class: 'audio-controls' }, button);
  slot.appendChild(container);

  const onDocKeyDown: EventListener = (event) => {
    if (!open || disposed) return;
    const key = (event as KeyboardEvent).key;
    if (key === 'Escape') {
      event.preventDefault();
      closePanel(true);
    }
  };

  const onDocPointerDown: EventListener = (event) => {
    if (!open || disposed) return;
    const target = event.target as Node | null;
    if (target !== null && typeof container.contains === 'function' && container.contains(target)) return;
    closePanel(false);
  };

  function populateTrackOptions(refs: PanelRefs, tracks: readonly BgmTrack[]): void {
    const sig = tracks.map((track) => `${track.id}:${track.label.en}:${track.label.ko}`).join('\u0000');
    if (sig === refs.trackSig && refs.trackSelect.firstChild !== null) return;
    refs.trackSig = sig;
    clear(refs.trackSelect);
    refs.offOption = h('option', { attrs: { value: BGM_TRACK_NONE } });
    refs.trackSelect.appendChild(refs.offOption);
    refs.trackOptions = tracks.map((track) => {
      const el = h('option', { attrs: { value: track.id } });
      refs.trackSelect.appendChild(el);
      return { track, el };
    });
  }

  function statusText(): string {
    switch (statusKind) {
      case 'SAVED_DURABLE':
        return tr('game.audio.savedDurable');
      case 'SAVED_SESSION':
        return tr('game.audio.savedSession');
      case 'TOO_LARGE':
        return tr('game.audio.errorTooLarge', { n: MAX_USER_BGM_MB });
      case 'DECODE_FAILED':
        return tr('game.audio.errorDecode');
      default:
        return '';
    }
  }

  function buildPanel(): PanelRefs {
    const title = h('h2', { id: 'settings-panel-title', class: 'audio-panel__title' });
    const closeBtn = h('button', {
      id: 'settings-panel-close',
      class: 'audio-panel__close',
      attrs: { type: 'button' },
      on: { click: () => closePanel(true) },
    });
    const header = h('div', { class: 'audio-panel__header' }, title, closeBtn);

    const trackLabel = h('label', { class: 'audio-panel__label', attrs: { for: 'audio-bgm-track' } });
    const trackSelect = h('select', {
      id: 'audio-bgm-track',
      class: 'audio-panel__select',
      on: {
        change: () => {
          if (disposed) return;
          statusKind = 'NONE';
          const selected = inputValue(trackSelect);
          audio.updateSettings({
            bgmTrackId: selected,
            ...(selected !== BGM_TRACK_NONE ? { bgmMuted: false } : {}),
          });
        },
      },
    });
    const trackRow = h('div', { class: 'audio-panel__track-row' }, trackLabel, trackSelect);

    const canUpload = typeof audio.addUserBgmFile === 'function';
    const fileInput = canUpload
      ? h('input', {
          id: 'audio-bgm-file',
          class: 'audio-panel__file',
          attrs: { type: 'file', accept: '.wav,.ogg,.mp3,audio/*', hidden: true },
          on: {
            change: () => {
              if (disposed || !audio.addUserBgmFile) return;
              const files = (fileInput as unknown as { files?: FileList | null }).files;
              const file = files?.[0];
              if (!file) return;
              void audio.addUserBgmFile(file).then((result) => {
                if (disposed) return;
                if (result.ok) {
                  statusKind = result.durable ? 'SAVED_DURABLE' : 'SAVED_SESSION';
                } else {
                  statusKind = result.reason === 'TOO_LARGE' ? 'TOO_LARGE' : 'DECODE_FAILED';
                }
                if (fileInput !== null) setInputValue(fileInput, '');
                paint();
              });
            },
          },
        })
      : null;

    const addBtn = canUpload
      ? h('button', {
          id: 'audio-bgm-add',
          class: 'audio-panel__action',
          attrs: { type: 'button' },
          on: {
            click: () => {
              if (disposed || fileInput === null) return;
              (fileInput as Partial<Pick<HTMLElement, 'click'>>).click?.();
            },
          },
        })
      : null;

    const removeBtn =
      typeof audio.removeUserBgmTrack === 'function'
        ? h('button', {
            id: 'audio-bgm-remove',
            class: 'audio-panel__action audio-panel__action--danger',
            attrs: { type: 'button', hidden: true },
            on: {
              click: () => {
                if (disposed || !audio.removeUserBgmTrack) return;
                const active = audio.getActiveBgmTrack();
                if (!active || active.source !== 'user') return;
                statusKind = 'NONE';
                void audio.removeUserBgmTrack(active.id);
              },
            },
          })
        : null;

    const actionsRow =
      addBtn !== null || removeBtn !== null
        ? h('div', { class: 'audio-panel__actions' }, addBtn, removeBtn, fileInput)
        : null;

    const statusEl = h('p', {
      id: 'audio-panel-status',
      class: 'audio-panel__status',
      attrs: { role: 'status', hidden: true },
    });

    const makeChannel = (kind: 'bgm' | 'sfx') => {
      const sliderId = `audio-${kind}-volume`;
      const label = h('label', { class: 'audio-panel__label', attrs: { for: sliderId } });
      const muteBtn = h('button', {
        id: `audio-${kind}-mute`,
        class: 'audio-panel__mute',
        attrs: { type: 'button' },
        on: {
          click: () => {
            if (disposed) return;
            const current = audio.getSettings();
            if (kind === 'bgm') {
              const nextMuted = !current.bgmMuted;
              audio.updateSettings({
                bgmMuted: nextMuted,
                ...(!nextMuted && current.bgmVolume === 0 ? { bgmVolume: 0.45 } : {}),
              });
            } else {
              const nextMuted = !current.sfxMuted;
              audio.updateSettings({
                sfxMuted: nextMuted,
                ...(!nextMuted && current.sfxVolume === 0 ? { sfxVolume: 0.65 } : {}),
              });
              if (!nextMuted) audio.previewSfx();
            }
          },
        },
      });
      const slider = h('input', {
        id: sliderId,
        class: 'audio-panel__slider',
        attrs: { type: 'range', min: 0, max: 100, step: 1 },
        on: {
          input: () => {
            if (disposed) return;
            const volume = Math.min(100, Math.max(0, Math.round(inputNumber(slider)))) / 100;
            if (kind === 'bgm') {
              audio.updateSettings({ bgmVolume: volume, ...(volume > 0 ? { bgmMuted: false } : {}) });
            } else {
              audio.updateSettings({ sfxVolume: volume, ...(volume > 0 ? { sfxMuted: false } : {}) });
            }
          },
          change: () => {
            if (disposed || kind !== 'sfx') return;
            audio.previewSfx();
          },
        },
      });
      const valueEl = h('span', { class: 'audio-panel__value' });
      const row = h('div', { class: 'audio-panel__row' }, label, muteBtn, slider, valueEl);
      return { row, label, muteBtn, slider, valueEl };
    };

    const bgm = makeChannel('bgm');
    const sfx = makeChannel('sfx');
    const bgmNote = h('p', { class: 'audio-panel__note' });
    const panel = h(
      'div',
      {
        id: 'game-settings-panel',
        class: 'audio-panel',
        attrs: { role: 'dialog' },
        aria: { labelledby: 'settings-panel-title' },
      },
      header,
      general,
      trackRow,
      actionsRow,
      bgm.row,
      sfx.row,
      statusEl,
      bgmNote,
    );

    return {
      panel,
      title,
      closeBtn,
      trackLabel,
      trackSelect,
      offOption: h('option', { attrs: { value: BGM_TRACK_NONE } }),
      trackOptions: [],
      trackSig: '__init__',
      addBtn,
      removeBtn,
      fileInput,
      statusEl,
      bgmLabel: bgm.label,
      bgmMuteBtn: bgm.muteBtn,
      bgmSlider: bgm.slider,
      bgmValue: bgm.valueEl,
      sfxLabel: sfx.label,
      sfxMuteBtn: sfx.muteBtn,
      sfxSlider: sfx.slider,
      sfxValue: sfx.valueEl,
      bgmNote,
    };
  }

  function openPanel(): void {
    if (open || disposed) return;
    open = true;
    panelRefs = buildPanel();
    container.appendChild(panelRefs.panel);
    doc.addEventListener?.('keydown', onDocKeyDown);
    doc.addEventListener?.('pointerdown', onDocPointerDown);
    paint();
    panelRefs.closeBtn.focus?.();
  }

  function closePanel(restoreFocus: boolean): void {
    if (!open) return;
    open = false;
    statusKind = 'NONE';
    doc.removeEventListener?.('keydown', onDocKeyDown);
    doc.removeEventListener?.('pointerdown', onDocPointerDown);
    if (panelRefs !== null && panelRefs.panel.parentNode !== null) {
      panelRefs.panel.parentNode.removeChild(panelRefs.panel);
    }
    general?.parentNode?.removeChild(general);
    panelRefs = null;
    paint();
    if (restoreFocus && !disposed) {
      (button as Partial<Pick<HTMLElement, 'focus'>>).focus?.();
    }
  }

  function paint(settings: AudioSettings = audio.getSettings()): void {
    const label = tr('game.settings');
    setText(button, label);
    button.setAttribute('title', label);
    button.setAttribute('aria-expanded', String(open));
    if (open) button.setAttribute('aria-controls', 'game-settings-panel');
    else button.removeAttribute('aria-controls');

    if (panelRefs === null) return;
    const lang = getLanguage();
    const tracks = audio.getBgmTracks();
    const activeTrack = audio.getActiveBgmTrack();

    setText(panelRefs.title, label);
    setText(panelRefs.closeBtn, tr('common.button.close'));
    panelRefs.closeBtn.setAttribute('aria-label', tr('common.button.close'));

    populateTrackOptions(panelRefs, tracks);
    setText(panelRefs.trackLabel, tr('game.audio.track'));
    setText(panelRefs.offOption, tr('game.audio.trackOff'));
    for (const option of panelRefs.trackOptions) {
      setText(option.el, option.track.label[lang]);
    }
    setDisabled(panelRefs.trackSelect, tracks.length === 0);
    setInputValue(panelRefs.trackSelect, activeTrack === null ? BGM_TRACK_NONE : activeTrack.id);

    if (panelRefs.addBtn !== null) {
      setText(panelRefs.addBtn, tr('game.audio.add'));
    }
    if (panelRefs.removeBtn !== null) {
      const canRemove = activeTrack !== null && activeTrack.source === 'user';
      setHiddenAttr(panelRefs.removeBtn, !canRemove);
      setText(panelRefs.removeBtn, tr('game.audio.remove'));
    }

    const bgmPct = Math.round(settings.bgmVolume * 100);
    setText(panelRefs.bgmLabel, tr('game.audio.bgm'));
    setText(panelRefs.bgmMuteBtn, tr(settings.bgmMuted ? 'game.audio.unmute' : 'game.audio.mute'));
    panelRefs.bgmMuteBtn.setAttribute('aria-pressed', String(settings.bgmMuted));
    panelRefs.bgmMuteBtn.setAttribute('data-muted', String(settings.bgmMuted));
    setInputValue(panelRefs.bgmSlider, String(bgmPct));
    setText(panelRefs.bgmValue, `${settings.bgmMuted || activeTrack === null ? 0 : bgmPct}%`);

    const sfxPct = Math.round(settings.sfxVolume * 100);
    setText(panelRefs.sfxLabel, tr('game.audio.sfx'));
    setText(panelRefs.sfxMuteBtn, tr(settings.sfxMuted ? 'game.audio.unmute' : 'game.audio.mute'));
    panelRefs.sfxMuteBtn.setAttribute('aria-pressed', String(settings.sfxMuted));
    panelRefs.sfxMuteBtn.setAttribute('data-muted', String(settings.sfxMuted));
    setInputValue(panelRefs.sfxSlider, String(sfxPct));
    setText(panelRefs.sfxValue, `${settings.sfxMuted ? 0 : sfxPct}%`);

    const msg = statusText();
    const isError = statusKind === 'TOO_LARGE' || statusKind === 'DECODE_FAILED';
    setHiddenAttr(panelRefs.statusEl, msg.length === 0);
    panelRefs.statusEl.setAttribute('data-error', String(isError));
    setText(panelRefs.statusEl, msg);

    const hasTracks = tracks.length > 0;
    setHiddenAttr(panelRefs.bgmNote, hasTracks);
    setText(panelRefs.bgmNote, hasTracks ? '' : tr('game.audio.bgmPending'));
  }

  const unsubscribe = audio.subscribe((next) => {
    if (!disposed) paint(next);
  });

  paint();

  return {
    element: container,
    button,
    update: () => {
      if (!disposed) paint();
    },
    close: () => closePanel(false),
    setHidden: (hidden: boolean) => {
      if (hidden) closePanel(false);
      setHiddenAttr(container, hidden);
      setHiddenAttr(button, hidden);
    },
    dispose: () => {
      if (disposed) return;
      closePanel(false);
      unsubscribe();
      disposed = true;
      if (container.parentNode !== null) container.parentNode.removeChild(container);
    },
  };
}
