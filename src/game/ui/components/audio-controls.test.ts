// @vitest-environment happy-dom
// Fake-DOM tests for the BGM track selector & BGM/SFX volume controls component.

import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetLanguage, setLanguage, t } from '../../i18n';
import { memoryStore } from '../../persistence/storage';
import { BGM_TRACK_NONE } from '../audio-settings';
import { buildBgmCatalog } from '../bgm-catalog';
import { createGameAudio } from '../game-audio';
import { renderAudioControls } from './audio-controls';

afterEach(() => {
  document.body.innerHTML = '';
  resetLanguage();
});

describe('renderAudioControls [fake-DOM]', () => {
  it('mounts only the toggle button while closed, opens BGM/SFX controls on click, and removes inputs on close', () => {
    const store = memoryStore();
    const audio = createGameAudio({ store, bgmTracks: [] });
    const previewSpy = vi.spyOn(audio, 'previewSfx');
    const slot = document.createElement('div');
    document.body.appendChild(slot);

    const handle = renderAudioControls(document, slot, audio, t);
    expect(slot.querySelector('#game-settings-toggle')).not.toBeNull();
    expect(slot.querySelector('#game-settings-panel')).toBeNull();
    expect(slot.querySelectorAll('input, select')).toHaveLength(0);

    // Open the popover with no BGM tracks loaded yet.
    (slot.querySelector('#game-settings-toggle') as HTMLButtonElement).click();
    expect(slot.querySelector('#game-settings-panel')).not.toBeNull();
    expect(slot.querySelectorAll('input[type="range"]')).toHaveLength(2);
    const select = slot.querySelector('#audio-bgm-track') as HTMLSelectElement;
    expect(select.disabled).toBe(true);
    expect(slot.querySelector('.audio-panel__note')?.hasAttribute('hidden')).toBe(false);
    expect(slot.querySelector('.audio-panel__note')?.textContent).toBe('No music track loaded yet.');

    // Adjust BGM slider and mute button.
    const bgmSlider = slot.querySelector('#audio-bgm-volume') as HTMLInputElement;
    bgmSlider.value = '80';
    bgmSlider.dispatchEvent(new Event('input', { bubbles: true }));
    expect(audio.getSettings().bgmVolume).toBe(0.8);

    const bgmMute = slot.querySelector('#audio-bgm-mute') as HTMLButtonElement;
    bgmMute.click();
    expect(audio.getSettings().bgmMuted).toBe(true);
    expect(bgmMute.getAttribute('aria-pressed')).toBe('true');

    // Adjust SFX slider and verify previewSfx fires on change.
    const sfxSlider = slot.querySelector('#audio-sfx-volume') as HTMLInputElement;
    sfxSlider.value = '30';
    sfxSlider.dispatchEvent(new Event('input', { bubbles: true }));
    sfxSlider.dispatchEvent(new Event('change', { bubbles: true }));
    expect(audio.getSettings().sfxVolume).toBe(0.3);
    expect(previewSpy).toHaveBeenCalledTimes(1);

    // Switch language to Korean and re-localize in place.
    setLanguage('ko');
    handle.update();
    expect(slot.querySelector('#settings-panel-title')?.textContent).toBe('설정');
    expect(slot.querySelector('#game-settings-toggle')?.textContent).toBe('설정');

    // Escape closes the popover and removes all range inputs and selects from the DOM.
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(slot.querySelector('#game-settings-panel')).toBeNull();
    expect(slot.querySelectorAll('input, select')).toHaveLength(0);

    handle.dispose();
    audio.dispose();
  });

  it('lets the player choose among multiple .wav BGM tracks or turn BGM Off, with live localization', () => {
    const store = memoryStore();
    const bgmTracks = buildBgmCatalog(
      {
        './audio/bgm/01_salon.wav': 'data:audio/wav;base64,AAA',
        './audio/bgm/02_waltz.wav': 'data:audio/wav;base64,BBB',
      },
      {
        '01_salon': { en: 'Salon Jazz', ko: '살롱 재즈' },
        '02_waltz': { en: 'Jester Waltz', ko: '광대 왈츠' },
      },
    );
    const audio = createGameAudio({ store, bgmTracks });
    const slot = document.createElement('div');
    document.body.appendChild(slot);

    const handle = renderAudioControls(document, slot, audio, t);
    (slot.querySelector('#game-settings-toggle') as HTMLButtonElement).click();

    expect(slot.querySelector('.audio-panel__note')?.hasAttribute('hidden')).toBe(true);
    const select = slot.querySelector('#audio-bgm-track') as HTMLSelectElement;
    expect(select.disabled).toBe(false);
    expect([...select.options].map((o) => o.value)).toEqual([BGM_TRACK_NONE, '01_salon', '02_waltz']);
    expect([...select.options].map((o) => o.textContent)).toEqual(['Off', 'Salon Jazz', 'Jester Waltz']);
    expect(select.value).toBe('01_salon');

    // Mute BGM, then pick the second track: picking a track selects it and unmutes BGM.
    audio.updateSettings({ bgmMuted: true });
    select.value = '02_waltz';
    select.dispatchEvent(new Event('change', { bubbles: true }));
    expect(audio.getActiveBgmTrack()?.id).toBe('02_waltz');
    expect(audio.getSettings().bgmMuted).toBe(false);

    // Switch to Korean and check localized track names.
    setLanguage('ko');
    handle.update();
    expect([...select.options].map((o) => o.textContent)).toEqual(['사용 안 함', '살롱 재즈', '광대 왈츠']);

    // Select Off.
    select.value = BGM_TRACK_NONE;
    select.dispatchEvent(new Event('change', { bubbles: true }));
    expect(audio.getActiveBgmTrack()).toBeNull();

    handle.dispose();
    audio.dispose();
  });

  it('supports uploading and removing a user BGM file with status feedback and clean DOM on close', async () => {
    const store = memoryStore();
    const audio = createGameAudio({ store, bgmTracks: [], now: () => 12345 });
    const slot = document.createElement('div');
    document.body.appendChild(slot);

    const handle = renderAudioControls(document, slot, audio, t);
    (slot.querySelector('#game-settings-toggle') as HTMLButtonElement).click();

    const removeBtn = slot.querySelector('#audio-bgm-remove') as HTMLButtonElement;
    expect(removeBtn.hasAttribute('hidden')).toBe(true);

    // Simulate selecting a user .wav file through the file input.
    const fileInput = slot.querySelector('#audio-bgm-file') as HTMLInputElement;
    const fakeFile = {
      name: 'Custom_Table.wav',
      type: 'audio/wav',
      size: 64,
      arrayBuffer: async () => new Uint8Array(64).fill(1).buffer,
    };
    Object.defineProperty(fileInput, 'files', { value: [fakeFile], configurable: true });
    fileInput.dispatchEvent(new Event('change', { bubbles: true }));

    // Wait for async addUserBgmFile promise to settle.
    await new Promise((resolve) => setTimeout(resolve, 20));

    const select = slot.querySelector('#audio-bgm-track') as HTMLSelectElement;
    expect(select.disabled).toBe(false);
    expect([...select.options].map((o) => o.textContent)).toEqual(['Off', 'Custom Table']);
    expect(removeBtn.hasAttribute('hidden')).toBe(false);
    expect(slot.querySelector('#audio-panel-status')?.textContent).toContain('this session only');

    // Remove the user track.
    removeBtn.click();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(audio.getBgmTracks()).toHaveLength(0);
    expect(removeBtn.hasAttribute('hidden')).toBe(true);

    // Closing removes every input (including file and range inputs) and select from DOM.
    handle.close();
    expect(slot.querySelectorAll('input, select')).toHaveLength(0);

    handle.dispose();
    audio.dispose();
  });
});
