// Unit tests for pure audio settings, sanitization, and KeyValueStore persistence.

import { describe, expect, it } from 'vitest';
import { memoryStore } from '../persistence/storage';
import {
  AUDIO_PREFS_KEY,
  DEFAULT_AUDIO_SETTINGS,
  effectiveGain,
  isAllAudioSilent,
  loadAudioSettings,
  sanitizeAudioSettings,
  saveAudioSettings,
} from './audio-settings';
import { createGameAudio } from './game-audio';

describe('audio-settings', () => {
  it('sanitizes garbage and out-of-range inputs safely', () => {
    expect(sanitizeAudioSettings(null)).toEqual(DEFAULT_AUDIO_SETTINGS);
    expect(sanitizeAudioSettings('bad')).toEqual(DEFAULT_AUDIO_SETTINGS);
    expect(sanitizeAudioSettings([])).toEqual(DEFAULT_AUDIO_SETTINGS);
    expect(
      sanitizeAudioSettings({
        bgmVolume: 1.8,
        bgmMuted: true,
        sfxVolume: -0.5,
        sfxMuted: 'yes',
      }),
    ).toEqual({
      bgmVolume: 1,
      bgmMuted: true,
      sfxVolume: 0,
      sfxMuted: false,
    });
  });

  it('computes effective gain and all-silent status', () => {
    expect(effectiveGain(0.65, false)).toBe(0.65);
    expect(effectiveGain(0.65, true)).toBe(0);
    expect(isAllAudioSilent(DEFAULT_AUDIO_SETTINGS)).toBe(false);
    expect(isAllAudioSilent({ bgmVolume: 0.5, bgmMuted: true, sfxVolume: 0, sfxMuted: false })).toBe(true);
    expect(isAllAudioSilent({ bgmVolume: 0.5, bgmMuted: true, sfxVolume: 0.2, sfxMuted: false })).toBe(false);
  });

  it('persists and restores settings via KeyValueStore and ignores corrupt JSON', () => {
    const store = memoryStore();
    expect(loadAudioSettings(store)).toEqual(DEFAULT_AUDIO_SETTINGS);
    saveAudioSettings(store, { bgmVolume: 0.3, bgmMuted: true, sfxVolume: 0.8, sfxMuted: false });
    expect(loadAudioSettings(store)).toEqual({ bgmVolume: 0.3, bgmMuted: true, sfxVolume: 0.8, sfxMuted: false });

    store.setItem(AUDIO_PREFS_KEY, '{broken');
    expect(loadAudioSettings(store)).toEqual(DEFAULT_AUDIO_SETTINGS);
  });

  it('createGameAudio persists updates, notifies subscribers, and tracks BGM URL state without AudioContext', () => {
    const store = memoryStore();
    const audio = createGameAudio({ store });
    const seen: unknown[] = [];
    const unsub = audio.subscribe((s) => seen.push(s));

    expect(audio.hasBgmTrack()).toBe(false);
    audio.updateSettings({ bgmVolume: 0.25, sfxMuted: true });
    expect(seen).toHaveLength(1);
    expect(loadAudioSettings(store)).toEqual({
      bgmVolume: 0.25,
      bgmMuted: false,
      sfxVolume: 0.65,
      sfxMuted: true,
    });

    audio.setBgmUrl('data:audio/ogg;base64,');
    expect(audio.hasBgmTrack()).toBe(true);
    unsub();
    audio.dispose();
  });
});
