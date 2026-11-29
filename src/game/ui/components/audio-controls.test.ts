// @vitest-environment happy-dom
// Fake-DOM tests for the BGM & SFX audio controls component.

import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetLanguage, setLanguage, t } from '../../i18n';
import { memoryStore } from '../../persistence/storage';
import { createGameAudio } from '../game-audio';
import { renderAudioControls } from './audio-controls';

afterEach(() => {
  document.body.innerHTML = '';
  resetLanguage();
});

describe('renderAudioControls [fake-DOM]', () => {
  it('mounts only the toggle button while closed, opens BGM/SFX sliders on click, and removes inputs on close', () => {
    const store = memoryStore();
    const audio = createGameAudio({ store });
    const previewSpy = vi.spyOn(audio, 'previewSfx');
    const slot = document.createElement('div');
    document.body.appendChild(slot);

    const handle = renderAudioControls(document, slot, audio, t);
    expect(slot.querySelector('#game-audio-toggle')).not.toBeNull();
    expect(slot.querySelector('#game-audio-panel')).toBeNull();
    expect(slot.querySelectorAll('input')).toHaveLength(0);

    // Open the popover.
    (slot.querySelector('#game-audio-toggle') as HTMLButtonElement).click();
    expect(slot.querySelector('#game-audio-panel')).not.toBeNull();
    expect(slot.querySelectorAll('input[type="range"]')).toHaveLength(2);
    expect(slot.querySelector('.audio-panel__note')?.textContent).toBe('No BGM track loaded yet.');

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
    expect(slot.querySelector('#audio-panel-title')?.textContent).toBe('음향 설정');
    expect(slot.querySelector('#game-audio-toggle')?.textContent).toBe('음향');

    // Escape closes the popover and removes all range inputs from the DOM.
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(slot.querySelector('#game-audio-panel')).toBeNull();
    expect(slot.querySelectorAll('input')).toHaveLength(0);

    handle.dispose();
    audio.dispose();
  });

  it('hides the pending BGM notice when a BGM track URL is configured', () => {
    const audio = createGameAudio({ bgmUrl: 'data:audio/ogg;base64,' });
    const slot = document.createElement('div');
    document.body.appendChild(slot);

    const handle = renderAudioControls(document, slot, audio, t);
    (slot.querySelector('#game-audio-toggle') as HTMLButtonElement).click();
    expect(slot.querySelector('.audio-panel__note')).toBeNull();

    handle.dispose();
    audio.dispose();
  });
});
