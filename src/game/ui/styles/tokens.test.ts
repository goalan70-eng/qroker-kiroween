// Claude Code, task 24.3 (requirement 16.8): WCAG 2.x contrast of the colour pairs of tokens.css.
// Scope: the hex values of the design tokens. Colours written directly in other style sheets are not measured here.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const source = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'tokens.css'), 'utf8');
const rules = source.replace(/\/\*[\s\S]*?\*\//g, '');
const tokens = new Map([...rules.matchAll(/(--[\w-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)].map((m) => [m[1] as string, m[2] as string]));

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const channel = parseInt(hex.slice(i, i + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}

function value(name: string): string {
  const hex = tokens.get(name);
  if (hex === undefined) throw new Error(`tokens.css declares no six-digit colour ${name}`);
  return hex;
}

const TEXT_MINIMUM = 4.5;
const BOUNDARY_MINIMUM = 3;
type Pair = readonly [foreground: string, background: string];

const OWNERS = ['--color-owner-p0', '--color-owner-p1', '--color-owner-p2', '--color-owner-p3', '--color-owner-neutral'];

/** Text on its surface: the pairs listed in the header of tokens.css, then the felt and stock text colours. */
const TEXT_PAIRS: readonly Pair[] = [
  ['--color-ink', '--color-paper'],
  ['--color-red', '--color-paper'],
  ['--color-dark', '--color-paper'],
  ['--color-ink', '--color-cell-bg'],
  ['--color-red', '--color-cell-bg'],
  ['--color-disabled-fg', '--color-disabled-bg'],
  ['--color-banner-fg', '--color-banner-bg'],
  ['--color-inverse', '--color-ink'],
  ['--felt', '--color-paper'],
  ['--felt', '--stock'],
  ['--stock', '--felt'],
  ['--print-red', '--color-paper'],
  ['--print-red', '--stock'],
];

/** Marks and component boundaries: owner colours, the legal-cell marker, the focus ring and the banner border. */
const BOUNDARY_PAIRS: readonly Pair[] = [
  ...OWNERS.flatMap((owner): Pair[] => [[owner, '--color-paper'], [owner, '--color-card-back']]),
  ['--color-legal', '--color-paper'],
  ['--color-legal', '--color-board-bg'],
  ['--color-focus', '--color-paper'],
  ['--color-focus', '--color-board-bg'],
  ['--color-banner-border', '--color-paper'],
  ['--color-banner-border', '--color-banner-bg'],
];

/** Colour tokens that carry no text and bound no control. */
const DECORATIVE: Readonly<Record<string, string>> = {
  '--rule': 'separator lines between table rows and around a panel',
  '--felt-light': 'surface tint',
};

describe('design token contrast (requirement 16.8)', () => {
  it.each(TEXT_PAIRS)('text %s on %s is at least 4.5:1', (foreground, background) => {
    expect(contrast(value(foreground), value(background))).toBeGreaterThanOrEqual(TEXT_MINIMUM);
  });

  it.each(BOUNDARY_PAIRS)('boundary or mark %s on %s is at least 3:1', (foreground, background) => {
    expect(contrast(value(foreground), value(background))).toBeGreaterThanOrEqual(BOUNDARY_MINIMUM);
  });

  it('measures every colour token, or names why it is decorative', () => {
    const measured = new Set([...TEXT_PAIRS, ...BOUNDARY_PAIRS].flat());
    const unaccounted = [...tokens.keys()].filter((name) => !measured.has(name) && DECORATIVE[name] === undefined);
    expect(unaccounted).toEqual([]);
  });

  it('agrees with the ratios written in the header comment', () => {
    const documented: readonly (readonly [...Pair, number])[] = [
      ['--color-ink', '--color-paper', 17.11],
      ['--color-red', '--color-paper', 7.2],
      ['--color-dark', '--color-paper', 17.59],
      ['--color-ink', '--color-cell-bg', 13.81],
      ['--color-red', '--color-cell-bg', 5.81],
      ['--color-owner-p0', '--color-paper', 6.28],
      ['--color-owner-neutral', '--color-card-back', 5.56],
      ['--color-legal', '--color-paper', 6.49],
      ['--color-disabled-fg', '--color-disabled-bg', 5.02],
      ['--color-banner-fg', '--color-banner-bg', 9.84],
    ];
    for (const [foreground, background, ratio] of documented) {
      expect(contrast(value(foreground), value(background)), `${foreground} on ${background}`).toBeCloseTo(ratio, 1);
    }
  });

  it('has a working formula: black on white is 21:1 and a pale grey on white fails', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrast('#bbbbbb', '#ffffff')).toBeLessThan(BOUNDARY_MINIMUM);
  });
});
