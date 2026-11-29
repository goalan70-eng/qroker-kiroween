import type { KeyValueStore } from '../persistence/storage';
import type { GameSound } from './controller';
import {
  effectiveGain,
  loadAudioSettings,
  resolveBgmTrack,
  sanitizeAudioSettings,
  saveAudioSettings,
} from './audio-settings';
import type { AudioController, AudioSettings } from './audio-settings';
import { BUNDLED_BGM_TRACKS } from './bgm-catalog';
import type { BgmTrack } from './bgm-catalog';
import shuffle from './audio/shuffle.wav?inline';
import place from './audio/contact1.wav?inline';
import draw from './audio/card-slide-4.ogg?inline';
import code from './audio/code-complete.wav?inline';
import reveal from './audio/reveal.wav?inline';

const clips = { shuffle, place, draw, code, reveal };
type Clip = keyof typeof clips;

export interface GameAudioOptions {
  /** Optional key-value store for persisting BGM/SFX volume, mute, and selected track preferences. */
  readonly store?: KeyValueStore;
  /** Optional list of BGM tracks (defaults to all `.wav`/`.ogg`/`.mp3` files under `src/game/ui/audio/bgm/`). */
  readonly bgmTracks?: readonly BgmTrack[];
  /** Optional single BGM data URL shorthand (used when `bgmTracks` is not provided). */
  readonly bgmUrl?: string | null;
}

export interface GameAudio extends AudioController {
  activate(): void;
  play(sound: GameSound): void;
  setBgmTracks(tracks: readonly BgmTrack[]): void;
  setBgmUrl(url: string | null): void;
  dispose(): void;
}

function singleTrackList(url: string | null): readonly BgmTrack[] {
  if (!url) return Object.freeze([]);
  return Object.freeze([
    Object.freeze({
      id: 'default',
      url,
      label: Object.freeze({ en: 'Default BGM', ko: '기본 배경음악' }),
    }),
  ]);
}

/** Decodes an embedded base64 data URL (Vite `?inline`) into an `AudioBuffer` without network requests. */
async function decodeAudio(context: AudioContext, url: string): Promise<AudioBuffer | null> {
  try {
    if (!url.startsWith('data:')) return null;
    const comma = url.indexOf(',');
    if (comma < 0) return null;
    const binary = atob(url.slice(comma + 1));
    return await context.decodeAudioData(Uint8Array.from(binary, (ch) => ch.charCodeAt(0)).buffer);
  } catch {
    return null; // A browser may lack a decoder for a particular clip.
  }
}

export function createGameAudio(options: GameAudioOptions = {}): GameAudio {
  const store = options.store;
  let settings: AudioSettings = loadAudioSettings(store);
  const listeners = new Set<(next: AudioSettings) => void>();

  let tracks: readonly BgmTrack[] =
    options.bgmTracks !== undefined
      ? Object.freeze([...options.bgmTracks])
      : options.bgmUrl !== undefined
        ? singleTrackList(options.bgmUrl)
        : BUNDLED_BGM_TRACKS;

  let context: AudioContext | undefined;
  let ready: Promise<void> | undefined;
  const buffers = new Map<Clip, AudioBuffer>();
  const bgmBuffers = new Map<string, AudioBuffer>();
  let sfxGain: GainNode | undefined;
  let bgmGain: GainNode | undefined;

  let bgmSource: AudioBufferSourceNode | null = null;
  let playingTrackId: string | null = null;
  let bgmToken = 0;
  let disposed = false;

  function applyGains(): void {
    if (!context) return;
    const now = context.currentTime;
    if (sfxGain) sfxGain.gain.setValueAtTime(effectiveGain(settings.sfxVolume, settings.sfxMuted), now);
    if (bgmGain) bgmGain.gain.setValueAtTime(effectiveGain(settings.bgmVolume, settings.bgmMuted), now);
  }

  function stopBgmSource(): void {
    if (!bgmSource) return;
    try {
      bgmSource.stop();
      bgmSource.disconnect();
    } catch {
      // Ignore already-stopped nodes.
    }
    bgmSource = null;
    playingTrackId = null;
  }

  function startLoopingBuffer(trackId: string, buffer: AudioBuffer): void {
    if (disposed || !context || !bgmGain) return;
    if (context.state !== 'running') return;
    if (effectiveGain(settings.bgmVolume, settings.bgmMuted) <= 0) return;
    if (playingTrackId === trackId && bgmSource !== null) return;
    stopBgmSource();
    try {
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.connect(bgmGain);
      source.start();
      bgmSource = source;
      playingTrackId = trackId;
    } catch {
      bgmSource = null;
      playingTrackId = null;
    }
  }

  function syncBgmPlayback(): void {
    if (disposed) return;
    const desired = resolveBgmTrack(tracks, settings.bgmTrackId);
    const gain = effectiveGain(settings.bgmVolume, settings.bgmMuted);
    if (!desired || gain <= 0) {
      bgmToken++;
      stopBgmSource();
      return;
    }
    if (!context || context.state !== 'running') return;
    if (playingTrackId === desired.id && bgmSource !== null) return;

    const cached = bgmBuffers.get(desired.id);
    if (cached) {
      startLoopingBuffer(desired.id, cached);
      return;
    }

    stopBgmSource();
    const audio = context;
    const token = ++bgmToken;
    void decodeAudio(audio, desired.url).then((buffer) => {
      if (disposed || token !== bgmToken || !buffer) return;
      bgmBuffers.set(desired.id, buffer);
      // Confirm the desired track has not changed while decoding.
      const stillDesired = resolveBgmTrack(tracks, settings.bgmTrackId);
      if (stillDesired?.id !== desired.id) return;
      startLoopingBuffer(desired.id, buffer);
    });
  }

  function activate(): void {
    if (disposed) return;
    try {
      if (!context) {
        const audio = new AudioContext();
        context = audio;
        sfxGain = audio.createGain();
        sfxGain.connect(audio.destination);
        bgmGain = audio.createGain();
        bgmGain.connect(audio.destination);
        applyGains();
        ready = Promise.all((Object.keys(clips) as Clip[]).map(async (key) => {
          const buffer = await decodeAudio(audio, clips[key]);
          if (buffer) buffers.set(key, buffer);
        })).then(() => {});
      }
      if (context.state !== 'running') {
        void context.resume().then(() => {
          applyGains();
          syncBgmPlayback();
        }).catch(() => {});
      } else {
        syncBgmPlayback();
      }
    } catch {
      // Audio is optional when the browser or output device is unavailable.
    }
  }

  function play(sound: GameSound): void {
    if (disposed) return;
    if (effectiveGain(settings.sfxVolume, settings.sfxMuted) <= 0) return;
    void ready?.then(() => {
      const audio = context;
      const out = sfxGain;
      if (disposed || !audio || !out || audio.state === 'closed') return;
      if (effectiveGain(settings.sfxVolume, settings.sfxMuted) <= 0) return;
      const start = audio.currentTime;
      function emit(key: Clip, offset = 0): number {
        const buffer = buffers.get(key);
        if (!buffer || !out) return 0;
        const source = out.context.createBufferSource();
        source.buffer = buffer;
        source.connect(out);
        source.start(start + offset);
        return buffer.duration;
      }
      if (sound === 'place-draw' || sound === 'place-code') {
        const placed = emit('place');
        emit(sound === 'place-draw' ? 'draw' : 'code', placed);
      } else {
        emit(sound);
      }
    }).catch(() => {});
  }

  function notify(): void {
    for (const listener of listeners) listener(settings);
  }

  function getSettings(): AudioSettings {
    return settings;
  }

  function updateSettings(patch: Partial<AudioSettings>): AudioSettings {
    const next = sanitizeAudioSettings(patch, settings);
    const changed =
      next.bgmVolume !== settings.bgmVolume ||
      next.bgmMuted !== settings.bgmMuted ||
      next.bgmTrackId !== settings.bgmTrackId ||
      next.sfxVolume !== settings.sfxVolume ||
      next.sfxMuted !== settings.sfxMuted;
    settings = next;
    saveAudioSettings(store, settings);
    if (patch.bgmTrackId !== undefined && patch.bgmTrackId !== '') {
      activate();
    }
    applyGains();
    syncBgmPlayback();
    if (changed) notify();
    return settings;
  }

  function subscribe(listener: (next: AudioSettings) => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }

  function previewSfx(): void {
    activate();
    play('place');
  }

  function getBgmTracks(): readonly BgmTrack[] {
    return tracks;
  }

  function getActiveBgmTrack(): BgmTrack | null {
    return resolveBgmTrack(tracks, settings.bgmTrackId);
  }

  function hasBgmTrack(): boolean {
    return tracks.length > 0;
  }

  function setBgmTracks(nextTracks: readonly BgmTrack[]): void {
    tracks = Object.freeze([...nextTracks]);
    bgmBuffers.clear();
    syncBgmPlayback();
    notify();
  }

  function setBgmUrl(url: string | null): void {
    setBgmTracks(singleTrackList(url));
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    bgmToken++;
    stopBgmSource();
    bgmBuffers.clear();
    listeners.clear();
    if (context && context.state !== 'closed') {
      void context.close().catch(() => {});
    }
  }

  return {
    activate,
    play,
    getSettings,
    updateSettings,
    subscribe,
    previewSfx,
    hasBgmTrack,
    getBgmTracks,
    getActiveBgmTrack,
    setBgmTracks,
    setBgmUrl,
    dispose,
  };
}
