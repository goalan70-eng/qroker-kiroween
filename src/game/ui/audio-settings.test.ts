// Unit tests for pure audio settings, BGM catalog discovery, multi-track selection, and persistence.

import { describe, expect, it } from 'vitest';
import { memoryStore } from '../persistence/storage';
import {
  AUDIO_PREFS_KEY,
  BGM_TRACK_NONE,
  DEFAULT_AUDIO_SETTINGS,
  effectiveGain,
  isAllAudioSilent,
  loadAudioSettings,
  resolveBgmTrack,
  sanitizeAudioSettings,
  saveAudioSettings,
} from './audio-settings';
import { BUNDLED_BGM_TRACKS, buildBgmCatalog, formatTrackName, trackIdFromPath } from './bgm-catalog';
import { createGameAudio } from './game-audio';

describe('bgm-catalog', () => {
  it('builds a deterministically sorted catalog from multiple .wav paths with optional localized labels', () => {
    const catalog = buildBgmCatalog(
      {
        './audio/bgm/02_jester-waltz.wav': 'data:audio/wav;base64,BBB',
        './audio/bgm/01_salon-jazz.wav': 'data:audio/wav;base64,AAA',
        './audio/bgm/비밀의_테이블.wav': 'data:audio/wav;base64,CCC',
      },
      {
        '01_salon-jazz': { en: 'Salon Jazz', ko: '살롱 재즈' },
      },
    );
    expect(catalog.map((t) => t.id)).toEqual(['01_salon-jazz', '02_jester-waltz', '비밀의_테이블']);
    expect(catalog[0]?.label).toEqual({ en: 'Salon Jazz', ko: '살롱 재즈' });
    expect(catalog[1]?.label).toEqual({ en: '02 Jester Waltz', ko: '02 Jester Waltz' });
    expect(catalog[2]?.label).toEqual({ en: '비밀의 테이블', ko: '비밀의 테이블' });
    expect(formatTrackName('midnight_theme-01')).toBe('Midnight Theme 01');
    expect(trackIdFromPath('./audio/bgm/my_song.wav')).toBe('my_song');
  });

  it('auto-discovers the 7 bundled tracks and loads their data URLs on demand', async () => {
    expect(BUNDLED_BGM_TRACKS.map((t) => t.id)).toEqual([
      '01_the-grand-parlor-gambit',
      '02_velvet-mind-games',
      '03_bossa-de-strategia',
      '04_reflections-in-the-parlor',
      '05_the-counter-gambit-tango',
      '06_the-mechanical-gambit',
      '07_controlled-madness',
    ]);
    for (const track of BUNDLED_BGM_TRACKS) {
      expect(track.source).toBe('bundled');
      expect(track.url).toBe('');
      expect(await track.loadUrl?.()).toMatch(/^data:audio\//);
      expect(track.loopRegion?.start).toBeGreaterThan(0);
      expect(track.loopRegion?.end).toBeGreaterThan(track.loopRegion?.start ?? Infinity);
      expect(track.label.en.length).toBeGreaterThan(0);
      expect(track.label.ko).toBe(track.label.en);
    }
  });
});

describe('audio-settings', () => {
  it('sanitizes garbage and out-of-range inputs safely', () => {
    expect(sanitizeAudioSettings(null)).toEqual(DEFAULT_AUDIO_SETTINGS);
    expect(sanitizeAudioSettings('bad')).toEqual(DEFAULT_AUDIO_SETTINGS);
    expect(sanitizeAudioSettings([])).toEqual(DEFAULT_AUDIO_SETTINGS);
    expect(
      sanitizeAudioSettings({
        bgmVolume: 1.8,
        bgmMuted: true,
        bgmTrackId: ' 02_jester-waltz ',
        sfxVolume: -0.5,
        sfxMuted: 'yes',
      }),
    ).toEqual({
      bgmVolume: 1,
      bgmMuted: true,
      bgmTrackId: '02_jester-waltz',
      sfxVolume: 0,
      sfxMuted: false,
    });
  });

  it('resolves active BGM track for default, specific ID, explicit Off, and stale ID', () => {
    const tracks = buildBgmCatalog({
      './audio/bgm/01_salon.wav': 'data:audio/wav;base64,AAA',
      './audio/bgm/02_waltz.wav': 'data:audio/wav;base64,BBB',
    });
    expect(resolveBgmTrack([], null)).toBeNull();
    expect(resolveBgmTrack(tracks, null)?.id).toBe('01_salon');
    expect(resolveBgmTrack(tracks, '02_waltz')?.id).toBe('02_waltz');
    expect(resolveBgmTrack(tracks, BGM_TRACK_NONE)).toBeNull();
    expect(resolveBgmTrack(tracks, 'deleted-track')?.id).toBe('01_salon');
  });

  it('computes effective gain and all-silent status', () => {
    expect(effectiveGain(0.65, false)).toBe(0.65);
    expect(effectiveGain(0.65, true)).toBe(0);
    expect(isAllAudioSilent(DEFAULT_AUDIO_SETTINGS)).toBe(false);
    expect(isAllAudioSilent({ bgmVolume: 0.5, bgmMuted: true, bgmTrackId: null, sfxVolume: 0, sfxMuted: false })).toBe(true);
    expect(isAllAudioSilent({ bgmVolume: 0.5, bgmMuted: false, bgmTrackId: BGM_TRACK_NONE, sfxVolume: 0, sfxMuted: false })).toBe(true);
    expect(isAllAudioSilent({ bgmVolume: 0.5, bgmMuted: true, bgmTrackId: null, sfxVolume: 0.2, sfxMuted: false })).toBe(false);
  });

  it('persists and restores settings including selected bgmTrackId via KeyValueStore', () => {
    const store = memoryStore();
    expect(loadAudioSettings(store)).toEqual(DEFAULT_AUDIO_SETTINGS);
    saveAudioSettings(store, {
      bgmVolume: 0.3,
      bgmMuted: true,
      bgmTrackId: '02_waltz',
      sfxVolume: 0.8,
      sfxMuted: false,
    });
    expect(loadAudioSettings(store)).toEqual({
      bgmVolume: 0.3,
      bgmMuted: true,
      bgmTrackId: '02_waltz',
      sfxVolume: 0.8,
      sfxMuted: false,
    });

    store.setItem(AUDIO_PREFS_KEY, '{broken');
    expect(loadAudioSettings(store)).toEqual(DEFAULT_AUDIO_SETTINGS);
  });

  it('createGameAudio switches between multiple .wav tracks, persists selection, and supports Off', () => {
    const store = memoryStore();
    const bgmTracks = buildBgmCatalog({
      './audio/bgm/01_salon.wav': 'data:audio/wav;base64,AAA',
      './audio/bgm/02_waltz.wav': 'data:audio/wav;base64,BBB',
    });
    const audio = createGameAudio({ store, bgmTracks });
    const seen: unknown[] = [];
    const unsub = audio.subscribe((s) => seen.push(s));

    expect(audio.hasBgmTrack()).toBe(true);
    expect(audio.getBgmTracks()).toHaveLength(2);
    expect(audio.getActiveBgmTrack()?.id).toBe('01_salon');

    audio.updateSettings({ bgmTrackId: '02_waltz', bgmVolume: 0.25, sfxMuted: true });
    expect(audio.getActiveBgmTrack()?.id).toBe('02_waltz');
    expect(seen).toHaveLength(1);
    expect(loadAudioSettings(store)).toEqual({
      bgmVolume: 0.25,
      bgmMuted: false,
      bgmTrackId: '02_waltz',
      sfxVolume: 0.65,
      sfxMuted: true,
    });

    // Reloading a fresh instance restores the saved BGM track.
    const reloaded = createGameAudio({ store, bgmTracks });
    expect(reloaded.getActiveBgmTrack()?.id).toBe('02_waltz');

    // Selecting Off disables BGM while keeping the track catalog intact.
    reloaded.updateSettings({ bgmTrackId: BGM_TRACK_NONE });
    expect(reloaded.getActiveBgmTrack()).toBeNull();

    unsub();
    audio.dispose();
    reloaded.dispose();
  });
});
