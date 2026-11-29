import type { KeyValueStore } from '../persistence/storage';
import type { GameSound } from './controller';
import {
  BGM_TRACK_NONE,
  effectiveGain,
  loadAudioSettings,
  resolveBgmTrack,
  sanitizeAudioSettings,
  saveAudioSettings,
} from './audio-settings';
import type { AddUserBgmResult, AudioController, AudioSettings, UserAudioFileInput } from './audio-settings';
import { BUNDLED_BGM_TRACKS } from './bgm-catalog';
import type { BgmTrack } from './bgm-catalog';
import {
  MAX_USER_BGM_BYTES,
  USER_BGM_ID_PREFIX,
  makeUserTrackId,
  memoryUserBgmStore,
  userTrackDisplayName,
} from './user-bgm-store';
import type { StoredUserBgm, UserBgmStore } from './user-bgm-store';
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
  /** Optional persistent/session store for user-uploaded BGM audio files. */
  readonly userBgmStore?: UserBgmStore;
  /** Optional list of bundled BGM tracks (defaults to all `.wav`/`.ogg`/`.mp3` files under `src/game/ui/audio/bgm/`). */
  readonly bgmTracks?: readonly BgmTrack[];
  /** Optional single BGM data URL shorthand (used when `bgmTracks` is not provided). */
  readonly bgmUrl?: string | null;
  /** Optional clock in milliseconds for deterministic user-track IDs in tests. */
  readonly now?: () => number;
}

export interface GameAudio extends AudioController {
  activate(): void;
  play(sound: GameSound): void;
  setBgmTracks(tracks: readonly BgmTrack[]): void;
  setBgmUrl(url: string | null): void;
  addUserBgmFile(file: UserAudioFileInput): Promise<AddUserBgmResult>;
  removeUserBgmTrack(id: string): Promise<void>;
  /** Resolves once initial user BGM restoration from `userBgmStore` finishes. */
  readyUserBgm(): Promise<void>;
  dispose(): void;
}

function singleTrackList(url: string | null): readonly BgmTrack[] {
  if (!url) return Object.freeze([]);
  return Object.freeze([
    Object.freeze({
      id: 'default',
      url,
      source: 'bundled' as const,
      label: Object.freeze({ en: 'Default BGM', ko: '기본 배경음악' }),
    }),
  ]);
}

function storedToBgmTrack(record: StoredUserBgm): BgmTrack {
  return Object.freeze({
    id: record.id,
    url: '',
    data: record.data,
    source: 'user' as const,
    label: Object.freeze({ en: record.name, ko: record.name }),
  });
}

/** Decodes an embedded base64 data URL (Vite `?inline`) into an `AudioBuffer` without network requests. */
async function decodeDataUrl(context: AudioContext, url: string): Promise<AudioBuffer | null> {
  try {
    if (!url.startsWith('data:')) return null;
    const comma = url.indexOf(',');
    if (comma < 0) return null;
    const binary = atob(url.slice(comma + 1));
    return await context.decodeAudioData(Uint8Array.from(binary, (ch) => ch.charCodeAt(0)).buffer);
  } catch {
    return null;
  }
}

/** Decodes raw binary audio bytes (always slicing a fresh copy so the stored `ArrayBuffer` is never detached). */
async function decodeArrayBuffer(context: AudioContext, data: ArrayBuffer): Promise<AudioBuffer | null> {
  try {
    return await context.decodeAudioData(data.slice(0));
  } catch {
    return null;
  }
}

async function decodeTrack(context: AudioContext, track: BgmTrack): Promise<AudioBuffer | null> {
  if (track.data !== undefined) return decodeArrayBuffer(context, track.data);
  try {
    const url = track.loadUrl ? await track.loadUrl() : track.url;
    return decodeDataUrl(context, url);
  } catch {
    return null;
  }
}

export function createGameAudio(options: GameAudioOptions = {}): GameAudio {
  const store = options.store;
  const userStore: UserBgmStore = options.userBgmStore ?? memoryUserBgmStore();
  const now = options.now ?? (() => Date.now());
  let settings: AudioSettings = loadAudioSettings(store);
  const listeners = new Set<(next: AudioSettings) => void>();

  let bundledTracks: readonly BgmTrack[] =
    options.bgmTracks !== undefined
      ? Object.freeze([...options.bgmTracks])
      : options.bgmUrl !== undefined
        ? singleTrackList(options.bgmUrl)
        : BUNDLED_BGM_TRACKS;
  let userTracks: readonly BgmTrack[] = Object.freeze([]);
  let mergedTracks: readonly BgmTrack[] = bundledTracks;

  let context: AudioContext | undefined;
  let ready: Promise<void> | undefined;
  const buffers = new Map<Clip, AudioBuffer>();
  const bgmBuffers = new Map<string, AudioBuffer>();
  let sfxGain: GainNode | undefined;
  let bgmGain: GainNode | undefined;

  let bgmSource: AudioBufferSourceNode | null = null;
  let playingTrack: BgmTrack | null = null;
  let loadingTrack: BgmTrack | null = null;
  let bgmToken = 0;
  let disposed = false;

  function rebuildTrackList(): void {
    mergedTracks = Object.freeze([...bundledTracks, ...userTracks]);
  }

  function applyGains(): void {
    if (!context) return;
    const tNow = context.currentTime;
    if (sfxGain) sfxGain.gain.setValueAtTime(effectiveGain(settings.sfxVolume, settings.sfxMuted), tNow);
    if (bgmGain) bgmGain.gain.setValueAtTime(effectiveGain(settings.bgmVolume, settings.bgmMuted), tNow);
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
    playingTrack = null;
  }

  function startLoopingBuffer(track: BgmTrack, buffer: AudioBuffer): void {
    if (disposed || !context || !bgmGain) return;
    if (context.state !== 'running') return;
    if (effectiveGain(settings.bgmVolume, settings.bgmMuted) <= 0) return;
    stopBgmSource();
    try {
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const region = track.loopRegion;
      if (region && region.start >= 0 && region.start < region.end && region.end <= buffer.duration) {
        // Play from zero once, then wrap to the first sample after the intro.
        source.loopStart = region.start;
        source.loopEnd = region.end;
      }
      source.connect(bgmGain);
      source.start();
      bgmSource = source;
      playingTrack = track;
    } catch {
      bgmSource = null;
      playingTrack = null;
    }
  }

  function syncBgmPlayback(): void {
    if (disposed) return;
    const desired = resolveBgmTrack(mergedTracks, settings.bgmTrackId);
    const gain = effectiveGain(settings.bgmVolume, settings.bgmMuted);
    // Muting changes gain only. Keep the selected track's position through the intro and loop.
    if (desired !== null && (playingTrack === desired || loadingTrack === desired)) return;
    const token = ++bgmToken;
    loadingTrack = null;
    stopBgmSource();
    if (!desired || gain <= 0 || !context || context.state !== 'running') return;

    const cached = bgmBuffers.get(desired.id);
    if (cached) {
      startLoopingBuffer(desired, cached);
      return;
    }

    loadingTrack = desired;
    void decodeTrack(context, desired).then((buffer) => {
      if (disposed || token !== bgmToken) return;
      loadingTrack = null;
      if (!buffer) return;
      bgmBuffers.set(desired.id, buffer);
      startLoopingBuffer(desired, buffer);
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
          const buffer = await decodeDataUrl(audio, clips[key]);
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

  // Restore any user tracks previously persisted in IndexedDB (or injected store).
  const userReady: Promise<void> = userStore
    .list()
    .then((records) => {
      if (disposed || records.length === 0) return;
      userTracks = Object.freeze(records.map(storedToBgmTrack));
      rebuildTrackList();
      syncBgmPlayback();
      notify();
    })
    .catch(() => {});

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
    if (patch.bgmTrackId !== undefined && patch.bgmTrackId !== BGM_TRACK_NONE) {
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
    return mergedTracks;
  }

  function getActiveBgmTrack(): BgmTrack | null {
    return resolveBgmTrack(mergedTracks, settings.bgmTrackId);
  }

  function hasBgmTrack(): boolean {
    return mergedTracks.length > 0;
  }

  function setBgmTracks(nextTracks: readonly BgmTrack[]): void {
    bundledTracks = Object.freeze([...nextTracks]);
    for (const key of [...bgmBuffers.keys()]) {
      if (!key.startsWith(USER_BGM_ID_PREFIX)) bgmBuffers.delete(key);
    }
    rebuildTrackList();
    syncBgmPlayback();
    notify();
  }

  function setBgmUrl(url: string | null): void {
    setBgmTracks(singleTrackList(url));
  }

  async function addUserBgmFile(file: UserAudioFileInput): Promise<AddUserBgmResult> {
    if (disposed) return { ok: false, reason: 'EMPTY' };
    if (!Number.isFinite(file.size) || file.size <= 0) return { ok: false, reason: 'EMPTY' };
    if (file.size > MAX_USER_BGM_BYTES) return { ok: false, reason: 'TOO_LARGE' };

    let data: ArrayBuffer;
    try {
      data = await file.arrayBuffer();
    } catch {
      return { ok: false, reason: 'DECODE_FAILED' };
    }
    if (data.byteLength <= 0) return { ok: false, reason: 'EMPTY' };
    if (data.byteLength > MAX_USER_BGM_BYTES) return { ok: false, reason: 'TOO_LARGE' };

    // Validate decodability whenever Web Audio is available, and cache the decoded buffer immediately.
    activate();
    let decoded: AudioBuffer | null = null;
    if (context) {
      decoded = await decodeArrayBuffer(context, data);
      if (decoded === null) return { ok: false, reason: 'DECODE_FAILED' };
    }

    const existingIds = new Set(mergedTracks.map((track) => track.id));
    const addedAt = now();
    const id = makeUserTrackId(file.name, addedAt, existingIds);
    const name = userTrackDisplayName(file.name);
    const record: StoredUserBgm = {
      id,
      name,
      mimeType: file.type ?? 'audio/wav',
      data,
      addedAt,
    };

    const { durable } = await userStore.put(record);
    if (disposed) return { ok: false, reason: 'EMPTY' };

    const track = storedToBgmTrack(record);
    if (decoded !== null) bgmBuffers.set(id, decoded);
    userTracks = Object.freeze([...userTracks, track]);
    rebuildTrackList();
    updateSettings({ bgmTrackId: id, bgmMuted: false });
    notify();
    return { ok: true, track, durable };
  }

  async function removeUserBgmTrack(id: string): Promise<void> {
    if (disposed || !id.startsWith(USER_BGM_ID_PREFIX)) return;
    if (!userTracks.some((track) => track.id === id)) return;

    await userStore.remove(id);
    if (disposed) return;

    bgmBuffers.delete(id);
    userTracks = Object.freeze(userTracks.filter((track) => track.id !== id));
    rebuildTrackList();

    if (settings.bgmTrackId === id) {
      const nextTrack = mergedTracks[0]?.id ?? BGM_TRACK_NONE;
      updateSettings({ bgmTrackId: nextTrack });
    } else {
      syncBgmPlayback();
      notify();
    }
  }

  function readyUserBgm(): Promise<void> {
    return userReady;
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
    addUserBgmFile,
    removeUserBgmTrack,
    readyUserBgm,
    dispose,
  };
}
