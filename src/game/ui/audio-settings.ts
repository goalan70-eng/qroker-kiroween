/**
 * Pure audio settings model and KeyValueStore persistence for BGM and SFX controls.
 *
 * Pure: imports `persistence/storage` and `./bgm-catalog` types only; never accesses `localStorage`,
 * `window` or `AudioContext`.
 */

import type { KeyValueStore } from '../persistence/storage';
import type { BgmTrack } from './bgm-catalog';

/** Storage key for persisted BGM and SFX volume/mute/track preferences. */
export const AUDIO_PREFS_KEY = 'qroker.practice.audio';

/** Explicit track-selection sentinel meaning "no BGM selected (Off)". */
export const BGM_TRACK_NONE = '';

export interface AudioSettings {
  /** Background music volume in [0, 1]. */
  readonly bgmVolume: number;
  readonly bgmMuted: boolean;
  /**
   * Selected BGM track ID:
   * - `null`: default (auto-select the first available bundled track).
   * - `''` (`BGM_TRACK_NONE`): explicitly disabled (Off).
   * - non-empty string: specific `BgmTrack.id`.
   */
  readonly bgmTrackId: string | null;
  /** Sound effects volume in [0, 1]. */
  readonly sfxVolume: number;
  readonly sfxMuted: boolean;
}

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = Object.freeze({
  bgmVolume: 0.45,
  bgmMuted: false,
  bgmTrackId: null,
  sfxVolume: 0.65,
  sfxMuted: false,
});

/** Minimal file-like input accepted by `addUserBgmFile` (matches browser `File`). */
export interface UserAudioFileInput {
  readonly name: string;
  readonly type?: string;
  readonly size: number;
  arrayBuffer(): Promise<ArrayBuffer>;
}

export type AddUserBgmResult =
  | { readonly ok: true; readonly track: BgmTrack; readonly durable: boolean }
  | { readonly ok: false; readonly reason: 'EMPTY' | 'TOO_LARGE' | 'DECODE_FAILED' };

/** Controller interface exposed to UI components so screens never depend on Web Audio internals. */
export interface AudioController {
  getSettings(): AudioSettings;
  updateSettings(patch: Partial<AudioSettings>): AudioSettings;
  subscribe(listener: (settings: AudioSettings) => void): () => void;
  /** Plays a short SFX sample when adjusting SFX volume (no-op if muted or audio inactive). */
  previewSfx(): void;
  /** True when at least one BGM audio track is available. */
  hasBgmTrack(): boolean;
  /** Available BGM tracks (bundled + user-added) that the player can select from. */
  getBgmTracks(): readonly BgmTrack[];
  /** Currently active BGM track (or `null` when Off or no tracks exist). */
  getActiveBgmTrack(): BgmTrack | null;
  /** Adds a local user audio file (stored in IndexedDB with session fallback) and selects it. */
  addUserBgmFile?(file: UserAudioFileInput): Promise<AddUserBgmResult>;
  /** Removes a user-added BGM track by ID (bundled tracks are never removed). */
  removeUserBgmTrack?(id: string): Promise<void>;
}

function clampVolume(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  const clamped = Math.min(1, Math.max(0, value));
  return Math.round(clamped * 100) / 100;
}

function sanitizeTrackId(value: unknown, fallback: string | null): string | null {
  if (value === null) return null;
  if (typeof value === 'string') return value.trim();
  return fallback;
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
    bgmTrackId: 'bgmTrackId' in record ? sanitizeTrackId(record.bgmTrackId, base.bgmTrackId) : base.bgmTrackId,
    sfxVolume: clampVolume(record.sfxVolume, base.sfxVolume),
    sfxMuted: typeof record.sfxMuted === 'boolean' ? record.sfxMuted : base.sfxMuted,
  });
}

/**
 * Resolves which BGM track should play for `bgmTrackId`:
 * - Empty track list or `BGM_TRACK_NONE` (`''`) -> `null`.
 * - Matching track ID -> that track.
 * - `null` or stale unknown ID -> first track (`tracks[0]`).
 */
export function resolveBgmTrack(tracks: readonly BgmTrack[], bgmTrackId: string | null): BgmTrack | null {
  if (tracks.length === 0 || bgmTrackId === BGM_TRACK_NONE) return null;
  if (bgmTrackId !== null) {
    const match = tracks.find((track) => track.id === bgmTrackId);
    if (match) return match;
  }
  return tracks[0] ?? null;
}

/** Effective linear gain in [0, 1] for a channel. */
export function effectiveGain(volume: number, muted: boolean): number {
  return muted ? 0 : clampVolume(volume, 0);
}

/** True when both BGM and SFX produce no sound (either muted, volume 0, or BGM Off). */
export function isAllAudioSilent(settings: AudioSettings): boolean {
  const bgmSilent = settings.bgmTrackId === BGM_TRACK_NONE || effectiveGain(settings.bgmVolume, settings.bgmMuted) === 0;
  return bgmSilent && effectiveGain(settings.sfxVolume, settings.sfxMuted) === 0;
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
