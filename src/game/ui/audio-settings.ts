/**
 * Pure audio settings model and KeyValueStore persistence for BGM and SFX controls.
 *
 * Pure: imports `persistence/storage` type only; never accesses `localStorage`, `window` or `AudioContext`.
 */

import type { KeyValueStore } from '../persistence/storage';

/** Storage key for persisted BGM and SFX volume/mute preferences. */
export const AUDIO_PREFS_KEY = 'qroker.practice.audio';

export interface AudioSettings {
  /** Background music volume in [0, 1]. */
  readonly bgmVolume: number;
  readonly bgmMuted: boolean;
  /** Sound effects volume in [0, 1]. */
  readonly sfxVolume: number;
  readonly sfxMuted: boolean;
}

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = Object.freeze({
  bgmVolume: 0.45,
  bgmMuted: false,
  sfxVolume: 0.65,
  sfxMuted: false,
});

/** Controller interface exposed to UI components so screens never depend on Web Audio internals. */
export interface AudioController {
  getSettings(): AudioSettings;
  updateSettings(patch: Partial<AudioSettings>): AudioSettings;
  subscribe(listener: (settings: AudioSettings) => void): () => void;
  /** Plays a short SFX sample when adjusting SFX volume (no-op if muted or audio inactive). */
  previewSfx(): void;
  /** True when a BGM audio track has been configured. */
  hasBgmTrack(): boolean;
}

function clampVolume(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  const clamped = Math.min(1, Math.max(0, value));
  return Math.round(clamped * 100) / 100;
}

/** Sanitizes untrusted JSON or partial updates into a valid frozen `AudioSettings` object. */
export function sanitizeAudioSettings(raw: unknown, base: AudioSettings = DEFAULT_AUDIO_SETTINGS): AudioSettings {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return Object.freeze({ ...base });
  }
  const record = raw as Record<string, unknown>;
  return Object.freeze({
    bgmVolume: clampVolume(record.bgmVolume, base.bgmVolume),
    bgmMuted: typeof record.bgmMuted === 'boolean' ? record.bgmMuted : base.bgmMuted,
    sfxVolume: clampVolume(record.sfxVolume, base.sfxVolume),
    sfxMuted: typeof record.sfxMuted === 'boolean' ? record.sfxMuted : base.sfxMuted,
  });
}

/** Effective linear gain in [0, 1] for a channel. */
export function effectiveGain(volume: number, muted: boolean): number {
  return muted ? 0 : clampVolume(volume, 0);
}

/** True when both BGM and SFX produce no sound (either muted or volume 0). */
export function isAllAudioSilent(settings: AudioSettings): boolean {
  return effectiveGain(settings.bgmVolume, settings.bgmMuted) === 0 &&
    effectiveGain(settings.sfxVolume, settings.sfxMuted) === 0;
}

/** Loads persisted audio settings from `store`, falling back safely to defaults on any error. */
export function loadAudioSettings(store?: KeyValueStore): AudioSettings {
  if (!store) return DEFAULT_AUDIO_SETTINGS;
  try {
    const text = store.getItem(AUDIO_PREFS_KEY);
    if (text === null) return DEFAULT_AUDIO_SETTINGS;
    return sanitizeAudioSettings(JSON.parse(text));
  } catch {
    return DEFAULT_AUDIO_SETTINGS;
  }
}

/** Saves audio settings to `store`, silently ignoring storage failures. */
export function saveAudioSettings(store: KeyValueStore | undefined, settings: AudioSettings): void {
  if (!store) return;
  try {
    store.setItem(AUDIO_PREFS_KEY, JSON.stringify(settings));
  } catch {
    // Storage is optional and may be unavailable or full.
  }
}
