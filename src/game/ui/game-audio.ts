import type { KeyValueStore } from '../persistence/storage';
import type { GameSound } from './controller';
import {
  effectiveGain,
  loadAudioSettings,
  sanitizeAudioSettings,
  saveAudioSettings,
} from './audio-settings';
import type { AudioController, AudioSettings } from './audio-settings';
import shuffle from './audio/shuffle.wav?inline';
import place from './audio/contact1.wav?inline';
import draw from './audio/card-slide-4.ogg?inline';
import code from './audio/code-complete.wav?inline';
import reveal from './audio/reveal.wav?inline';

/**
 * Default bundled BGM asset URL.
 * To bundle a BGM track into both the web build and offline `QRoker.html`, place an audio file under
 * `src/game/ui/audio/` (for example `bgm.ogg` or `bgm.mp3`), import it with `?inline`, and assign it here.
 */
export const DEFAULT_BGM_URL: string | null = null;

const clips = { shuffle, place, draw, code, reveal };
type Clip = keyof typeof clips;

export interface GameAudioOptions {
  /** Optional key-value store for persisting BGM/SFX volume and mute preferences. */
  readonly store?: KeyValueStore;
  /** Optional BGM data URL or asset URL to loop seamlessly through the BGM gain bus. */
  readonly bgmUrl?: string | null;
}

export interface GameAudio extends AudioController {
  activate(): void;
  play(sound: GameSound): void;
  setBgmUrl(url: string | null): void;
  dispose(): void;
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

  let context: AudioContext | undefined;
  let ready: Promise<void> | undefined;
  const buffers = new Map<Clip, AudioBuffer>();
  let sfxGain: GainNode | undefined;
  let bgmGain: GainNode | undefined;

  let bgmUrl: string | null = options.bgmUrl === undefined ? DEFAULT_BGM_URL : options.bgmUrl;
  let bgmBuffer: AudioBuffer | null = null;
  let bgmSource: AudioBufferSourceNode | null = null;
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
  }

  function startBgmIfReady(): void {
    if (disposed || !context || !bgmGain || !bgmBuffer) return;
    if (context.state !== 'running') return;
    if (effectiveGain(settings.bgmVolume, settings.bgmMuted) <= 0) return;
    if (bgmSource !== null) return;
    try {
      const source = context.createBufferSource();
      source.buffer = bgmBuffer;
      source.loop = true;
      source.connect(bgmGain);
      source.start();
      bgmSource = source;
    } catch {
      bgmSource = null;
    }
  }

  function loadCurrentBgm(): void {
    const audio = context;
    const url = bgmUrl;
    const token = ++bgmToken;
    stopBgmSource();
    bgmBuffer = null;
    if (!audio || !url) return;
    void decodeAudio(audio, url).then((buffer) => {
      if (disposed || token !== bgmToken || !buffer) return;
      bgmBuffer = buffer;
      startBgmIfReady();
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
        if (bgmUrl) loadCurrentBgm();
      }
      if (context.state !== 'running') {
        void context.resume().then(() => {
          applyGains();
          startBgmIfReady();
        }).catch(() => {});
      } else {
        startBgmIfReady();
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

  function getSettings(): AudioSettings {
    return settings;
  }

  function updateSettings(patch: Partial<AudioSettings>): AudioSettings {
    const next = sanitizeAudioSettings(patch, settings);
    const changed =
      next.bgmVolume !== settings.bgmVolume ||
      next.bgmMuted !== settings.bgmMuted ||
      next.sfxVolume !== settings.sfxVolume ||
      next.sfxMuted !== settings.sfxMuted;
    settings = next;
    saveAudioSettings(store, settings);
    applyGains();
    if (effectiveGain(settings.bgmVolume, settings.bgmMuted) > 0) {
      startBgmIfReady();
    }
    if (changed) {
      for (const listener of listeners) listener(settings);
    }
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

  function hasBgmTrack(): boolean {
    return bgmUrl !== null;
  }

  function setBgmUrl(url: string | null): void {
    bgmUrl = url;
    if (context) loadCurrentBgm();
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    bgmToken++;
    stopBgmSource();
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
    setBgmUrl,
    dispose,
  };
}
