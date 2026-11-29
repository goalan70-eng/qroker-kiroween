// Unit tests for persistent/session user BGM storage and createGameAudio user upload/restore/delete flows.

import { describe, expect, it } from 'vitest';
import { memoryStore } from '../persistence/storage';
import { buildBgmCatalog } from './bgm-catalog';
import { createGameAudio } from './game-audio';
import {
  MAX_USER_BGM_BYTES,
  browserUserBgmStore,
  makeUserTrackId,
  memoryUserBgmStore,
  userTrackDisplayName,
} from './user-bgm-store';
import type { StoredUserBgm, UserBgmStore } from './user-bgm-store';

function fakeWavFile(name: string, bytes = 64) {
  const buf = new Uint8Array(bytes).fill(7).buffer;
  return {
    name,
    type: 'audio/wav',
    size: bytes,
    arrayBuffer: async () => buf,
  };
}

/** Simulates a durable IndexedDB store in Node tests so reload persistence can be verified deterministically. */
function durableMemoryStore(): UserBgmStore {
  const items = new Map<string, StoredUserBgm>();
  return {
    list: async () => [...items.values()].sort((a, b) => a.addedAt - b.addedAt || a.id.localeCompare(b.id)),
    put: async (record) => {
      items.set(record.id, record);
      return { durable: true };
    },
    remove: async (id) => {
      items.delete(id);
    },
    isDurable: () => true,
  };
}

describe('user-bgm-store', () => {
  it('formats track names and generates unique user-prefixed IDs', () => {
    expect(userTrackDisplayName('C:\\music\\01_night_jazz.wav')).toBe('01 night jazz');
    expect(userTrackDisplayName('내_배경음악.wav')).toBe('내 배경음악');
    const seen = new Set<string>();
    const a = makeUserTrackId('theme.wav', 1000, seen);
    seen.add(a);
    const b = makeUserTrackId('theme.wav', 1000, seen);
    expect(a.startsWith('user:')).toBe(true);
    expect(b).not.toBe(a);
  });

  it('degrades transparently to session-only memory fallback when IndexedDB is missing or throws', async () => {
    const noIdb = browserUserBgmStore(null);
    expect(noIdb.isDurable()).toBe(false);

    const brokenFactory = {
      open: () => {
        throw new Error('SecurityError: IndexedDB denied on file://');
      },
    } as unknown as IDBFactory;
    const restricted = browserUserBgmStore(brokenFactory);

    const rec: StoredUserBgm = {
      id: 'user:test-1',
      name: 'Test Track',
      mimeType: 'audio/wav',
      data: new Uint8Array([1, 2, 3, 4]).buffer,
      addedAt: 100,
    };
    const res = await restricted.put(rec);
    expect(res).toEqual({ durable: false });
    expect(restricted.isDurable()).toBe(false);
    expect((await restricted.list()).map((r) => r.id)).toEqual(['user:test-1']);

    await restricted.remove('user:test-1');
    expect(await restricted.list()).toEqual([]);
  });

  it('persists uploaded user tracks across reload, validates size/empty, and supports deletion', async () => {
    const prefsStore = memoryStore();
    const userBgmStore = durableMemoryStore();
    const bundled = buildBgmCatalog({
      './audio/bgm/01_bundled.wav': 'data:audio/wav;base64,AAA',
    });

    const first = createGameAudio({
      store: prefsStore,
      userBgmStore,
      bgmTracks: bundled,
      now: () => 5000,
    });
    await first.readyUserBgm();
    expect(first.getBgmTracks().map((t) => t.id)).toEqual(['01_bundled']);

    // Reject empty and oversized files without altering storage.
    expect(await first.addUserBgmFile(fakeWavFile('empty.wav', 0))).toEqual({ ok: false, reason: 'EMPTY' });
    expect(
      await first.addUserBgmFile({
        name: 'huge.wav',
        type: 'audio/wav',
        size: MAX_USER_BGM_BYTES + 1,
        arrayBuffer: async () => new ArrayBuffer(1),
      }),
    ).toEqual({ ok: false, reason: 'TOO_LARGE' });

    // Upload a valid user .wav file.
    const added = await first.addUserBgmFile(fakeWavFile('My_Jazz.wav', 128));
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    expect(added.durable).toBe(true);
    expect(added.track.source).toBe('user');
    expect(added.track.label).toEqual({ en: 'My Jazz', ko: 'My Jazz' });
    expect(first.getActiveBgmTrack()?.id).toBe(added.track.id);
    first.dispose();

    // Simulate reload: fresh createGameAudio restores user track and active selection!
    const reloaded = createGameAudio({
      store: prefsStore,
      userBgmStore,
      bgmTracks: bundled,
    });
    await reloaded.readyUserBgm();
    expect(reloaded.getBgmTracks().map((t) => t.id)).toEqual(['01_bundled', added.track.id]);
    expect(reloaded.getActiveBgmTrack()?.id).toBe(added.track.id);

    // Bundled tracks cannot be removed; user tracks can be removed and fall back cleanly.
    await reloaded.removeUserBgmTrack('01_bundled');
    expect(reloaded.getBgmTracks().map((t) => t.id)).toEqual(['01_bundled', added.track.id]);

    await reloaded.removeUserBgmTrack(added.track.id);
    expect(reloaded.getBgmTracks().map((t) => t.id)).toEqual(['01_bundled']);
    expect(reloaded.getActiveBgmTrack()?.id).toBe('01_bundled');
    reloaded.dispose();
  });

  it('reports durable: false when backed by session-only memoryUserBgmStore', async () => {
    const audio = createGameAudio({
      store: memoryStore(),
      userBgmStore: memoryUserBgmStore(),
      bgmTracks: [],
      now: () => 9000,
    });
    const res = await audio.addUserBgmFile(fakeWavFile('session_only.wav', 64));
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.durable).toBe(false);
    audio.dispose();
  });
});
