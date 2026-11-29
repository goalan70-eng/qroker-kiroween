/**
 * Auto-discovered catalog of bundled in-game BGM tracks (`.wav`, `.ogg`, `.mp3`).
 *
 * Place audio files in `src/game/ui/audio/bgm/` and rebuild; Vite inlines them automatically so both
 * `dist/web/` and offline `dist/QRoker.html` work with zero network requests.
 */

export interface BgmTrackLabel {
  readonly en: string;
  readonly ko: string;
}

export interface BgmTrack {
  /** Stable identifier derived from the filename without extension (e.g. `lounge-noir`) or `user:...`. */
  readonly id: string;
  /** Embedded base64 data URL from Vite `?inline` (empty string for binary user tracks). */
  readonly url: string;
  /** Optional raw audio bytes for user-uploaded tracks stored in IndexedDB/memory. */
  readonly data?: ArrayBuffer;
  /** Origin of the track: bundled into the app or added locally by the user. */
  readonly source?: 'bundled' | 'user';
  readonly label: BgmTrackLabel;
}

/**
 * Optional custom localized titles keyed by track `id` (filename stem without extension).
 * Any track not listed here falls back to `formatTrackName(id)`.
 */
export const BGM_TRACK_LABELS: Readonly<Record<string, BgmTrackLabel>> = Object.freeze({
  '01_the-grand-parlor-gambit': Object.freeze({
    en: 'The Grand Parlor Gambit',
    ko: 'The Grand Parlor Gambit',
  }),
  '02_velvet-mind-games': Object.freeze({
    en: 'Velvet Mind Games',
    ko: 'Velvet Mind Games',
  }),
  '03_bossa-de-strategia': Object.freeze({
    en: 'Bossa de Strategia',
    ko: 'Bossa de Strategia',
  }),
  '04_reflections-in-the-parlor': Object.freeze({
    en: 'Reflections in the Parlor',
    ko: 'Reflections in the Parlor',
  }),
  '05_the-counter-gambit-tango': Object.freeze({
    en: 'The Counter-Gambit Tango',
    ko: 'The Counter-Gambit Tango',
  }),
  '06_the-mechanical-gambit': Object.freeze({
    en: 'The Mechanical Gambit',
    ko: 'The Mechanical Gambit',
  }),
  '07_controlled-madness': Object.freeze({
    en: 'Controlled Madness',
    ko: 'Controlled Madness',
  }),
});

/** Formats a filename stem (e.g. `01_salon-jazz` or `라살롱_테마`) into a readable label. */
export function formatTrackName(stem: string): string {
  const spaced = stem.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (spaced.length === 0) return stem;
  return spaced.replace(/\b[a-z]/g, (ch) => ch.toUpperCase());
}

/** Extracts the filename stem (without directory prefix or file extension) from a glob key. */
export function trackIdFromPath(filePath: string): string {
  const base = filePath.split(/[\\/]/).pop() ?? filePath;
  const dot = base.lastIndexOf('.');
  return dot > 0 ? base.slice(0, dot) : base;
}

/** Builds a deterministically sorted, frozen catalog of `BgmTrack`s from a Vite glob map. */
export function buildBgmCatalog(
  entries: Readonly<Record<string, string>>,
  labelOverrides: Readonly<Record<string, BgmTrackLabel>> = BGM_TRACK_LABELS,
): readonly BgmTrack[] {
  const tracks: BgmTrack[] = [];
  const seenIds = new Set<string>();
  const paths = Object.keys(entries).sort((a, b) => a.localeCompare(b));
  for (const path of paths) {
    const url = entries[path];
    if (typeof url !== 'string' || url.length === 0) continue;
    const id = trackIdFromPath(path);
    if (id.length === 0 || seenIds.has(id)) continue;
    seenIds.add(id);
    const custom = labelOverrides[id];
    const fallback = formatTrackName(id);
    const label: BgmTrackLabel = custom
      ? Object.freeze({ en: custom.en, ko: custom.ko })
      : Object.freeze({ en: fallback, ko: fallback });
    tracks.push(Object.freeze({ id, url, source: 'bundled' as const, label }));
  }
  return Object.freeze(tracks);
}

const rawBgmFiles = import.meta.glob<string>('./audio/bgm/*.{wav,ogg,mp3}', {
  eager: true,
  import: 'default',
  query: '?inline',
});

/** All bundled BGM tracks discovered in `src/game/ui/audio/bgm/`. */
export const BUNDLED_BGM_TRACKS: readonly BgmTrack[] = buildBgmCatalog(rawBgmFiles);
