/**
 * Posterior and without-replacement unseen-card helpers for the EXPERT (Bayesian) strategy (task 23.1).
 *
 * Stated modeling approximation (design.md, "AI Strategies"):
 * - Hidden cards inside one 2x2 quad are treated as drawn without replacement from `unseenCards(view)`.
 * - Other hidden cards on the board outside that quad are not jointly conditioned on.
 *
 * Imports: `core/cards`, `core/fragment-layout`, `core/score`, `core/types`, `./heuristic` (types/constants),
 * `./strategy` (`pickIndex`). All core imports lie inside `AI_ALLOWED_CORE_MODULES`. Pure and deterministic.
 */

import { cardValue } from '../core/cards';
import { isValidMember } from '../core/fragment-layout';
import { GUESS_MAX, GUESS_MIN } from '../core/score';
import type { CardId, Orientation, Slot } from '../core/types';
import { MIDDLE_CARD_VALUE } from './heuristic';
import type { QuadMember } from './heuristic';
import { pickIndex } from './strategy';

/** Candidate unseen cards valid for a single hidden `(orientation, slot)` member. */
export function candidateCardsForMember(
  member: Pick<QuadMember, 'card' | 'orientation' | 'slot'>,
  pool: readonly CardId[],
): readonly CardId[] {
  if (member.card !== null) return Object.freeze([member.card]);
  const valid: CardId[] = [];
  for (const card of pool) {
    if (isValidMember(card, member.orientation, member.slot)) valid.push(card);
  }
  return Object.freeze(valid);
}

/**
 * Fraction of `pool` that can validly occupy `slot` in at least one orientation (`0` or `180`).
 * Used by `EXPERT` to weight the `W_GIVE` penalty when leaving a 3-filled quad with one empty slot.
 */
export function slotCompletionProbability(pool: readonly CardId[], slot: Slot): number {
  if (pool.length === 0) return 0;
  let valid = 0;
  for (const card of pool) {
    if (isValidMember(card, 0, slot) || isValidMember(card, 180, slot)) valid++;
  }
  return valid / pool.length;
}

/**
 * Exact probability that `hiddenMembers` (up to 3 hidden slots in a 2x2 quad) are ALL simultaneously valid when
 * drawn WITHOUT replacement from `pool`. Returns 0 if `pool.length < hiddenMembers.length`.
 */
export function quadValidProbability(
  hiddenMembers: readonly Pick<QuadMember, 'orientation' | 'slot'>[],
  pool: readonly CardId[],
): number {
  const k = hiddenMembers.length;
  if (k === 0) return 1;
  const n = pool.length;
  if (n < k) return 0;

  if (k === 1) {
    const m0 = hiddenMembers[0]!;
    let c0 = 0;
    for (const card of pool) if (isValidMember(card, m0.orientation, m0.slot)) c0++;
    return c0 / n;
  }

  if (k === 2) {
    const m0 = hiddenMembers[0]!;
    const m1 = hiddenMembers[1]!;
    let c0 = 0;
    let c1 = 0;
    let c01 = 0;
    for (const card of pool) {
      const v0 = isValidMember(card, m0.orientation, m0.slot);
      const v1 = isValidMember(card, m1.orientation, m1.slot);
      if (v0) c0++;
      if (v1) c1++;
      if (v0 && v1) c01++;
    }
    const validPairs = c0 * c1 - c01;
    return validPairs <= 0 ? 0 : validPairs / (n * (n - 1));
  }

  if (k === 3) {
    const m0 = hiddenMembers[0]!;
    const m1 = hiddenMembers[1]!;
    const m2 = hiddenMembers[2]!;
    let c0 = 0;
    let c1 = 0;
    let c2 = 0;
    let c01 = 0;
    let c02 = 0;
    let c12 = 0;
    let c012 = 0;
    for (const card of pool) {
      const v0 = isValidMember(card, m0.orientation, m0.slot);
      const v1 = isValidMember(card, m1.orientation, m1.slot);
      const v2 = isValidMember(card, m2.orientation, m2.slot);
      if (v0) c0++;
      if (v1) c1++;
      if (v2) c2++;
      if (v0 && v1) c01++;
      if (v0 && v2) c02++;
      if (v1 && v2) c12++;
      if (v0 && v1 && v2) c012++;
    }
    // Inclusion-exclusion for ordered distinct triples (x0, x1, x2) in C0 x C1 x C2.
    const validTriples = c0 * c1 * c2 - c01 * c2 - c02 * c1 - c12 * c0 + 2 * c012;
    return validTriples <= 0 ? 0 : validTriples / (n * (n - 1) * (n - 2));
  }

  // Fallback for k >= 4 (not reachable during placement where the placed card is known).
  let prob = 1;
  for (const m of hiddenMembers) {
    let c = 0;
    for (const card of pool) if (isValidMember(card, m.orientation, m.slot)) c++;
    prob *= c / n;
  }
  return prob;
}

/** Posterior distribution over the hidden sum of a 4-card code. */
export interface SumPosterior {
  /** Sum -> probability (sums to 1 over entries). */
  readonly distribution: ReadonlyMap<number, number>;
  /** Posterior mean `E[S]`. */
  readonly mean: number;
  /** True when computed by exact enumeration; false when estimated by seeded sampling. */
  readonly exact: boolean;
  /** Number of distinct assignments enumerated or sampled. */
  readonly samples: number;
}

export interface PosteriorOptions {
  readonly maxEnumeration: number;
  readonly posteriorSamples: number;
  readonly rng: () => number;
}

const clampSum = (sum: number): number => Math.min(GUESS_MAX, Math.max(GUESS_MIN, sum));

function buildPosteriorFromCounts(
  counts: Float64Array,
  total: number,
  exact: boolean,
  samples: number,
): SumPosterior {
  const distribution = new Map<number, number>();
  let mean = 0;
  for (let s = GUESS_MIN; s <= GUESS_MAX; s++) {
    const c = counts[s] ?? 0;
    if (c > 0) {
      const p = c / total;
      distribution.set(s, p);
      mean += s * p;
    }
  }
  return Object.freeze({ distribution, mean, exact, samples });
}

/**
 * Computes the posterior over the hidden sum of a pending 4-card code:
 * - Exact enumeration over all distinct assignments without replacement when `∏ |C_i| <= maxEnumeration`.
 * - Seeded unbiased rejection sampling without replacement (`posteriorSamples` draws) above `maxEnumeration`.
 */
export function sumPosterior(
  members: readonly QuadMember[],
  pool: readonly CardId[],
  options: PosteriorOptions,
): SumPosterior {
  let knownSum = 0;
  const candidateSets: (readonly CardId[])[] = [];

  for (const member of members) {
    if (member.card !== null) {
      knownSum += cardValue(member.card);
    } else {
      const valid = candidateCardsForMember(member, pool);
      if (valid.length > 0) {
        candidateSets.push(valid);
      } else if (pool.length > 0) {
        candidateSets.push(pool);
      } else {
        // Degenerate synthetic input with empty unseen pool.
        knownSum += MIDDLE_CARD_VALUE;
      }
    }
  }

  const m = candidateSets.length;
  if (m === 0) {
    const s = clampSum(knownSum);
    return Object.freeze({
      distribution: new Map<number, number>([[s, 1]]),
      mean: s,
      exact: true,
      samples: 1,
    });
  }

  // Pre-index each unique card in the candidate sets so distinctness checks are integer comparisons.
  const cardToIdx = new Map<CardId, number>();
  const idxValue: number[] = [];
  const indexedSets: number[][] = [];
  let product = 1;
  for (const set of candidateSets) {
    product *= set.length;
    const ids: number[] = [];
    for (const card of set) {
      let id = cardToIdx.get(card);
      if (id === undefined) {
        id = idxValue.length;
        cardToIdx.set(card, id);
        idxValue.push(cardValue(card));
      }
      ids.push(id);
    }
    indexedSets.push(ids);
  }

  const counts = new Float64Array(GUESS_MAX + 1);

  if (product <= options.maxEnumeration) {
    const used = new Uint8Array(idxValue.length);
    let total = 0;

    const visit = (depth: number, runningSum: number): void => {
      if (depth === m) {
        const s = clampSum(runningSum);
        counts[s] = (counts[s] ?? 0) + 1;
        total++;
        return;
      }
      const choices = indexedSets[depth]!;
      for (let i = 0; i < choices.length; i++) {
        const id = choices[i]!;
        if (used[id] === 1) continue;
        used[id] = 1;
        visit(depth + 1, runningSum + idxValue[id]!);
        used[id] = 0;
      }
    };

    visit(0, knownSum);

    if (total > 0) {
      return buildPosteriorFromCounts(counts, total, true, total);
    }

    // Degenerate synthetic input where no distinct assignment exists: fall back to independent combinations.
    const visitIndependent = (depth: number, runningSum: number): void => {
      if (depth === m) {
        const s = clampSum(runningSum);
        counts[s] = (counts[s] ?? 0) + 1;
        total++;
        return;
      }
      const choices = indexedSets[depth]!;
      for (let i = 0; i < choices.length; i++) {
        const id = choices[i]!;
        visitIndependent(depth + 1, runningSum + idxValue[id]!);
      }
    };
    visitIndependent(0, knownSum);
    return buildPosteriorFromCounts(counts, total, true, total);
  }

  // Seeded unbiased rejection sampling without replacement.
  const targetSamples = Math.max(1, Math.floor(options.posteriorSamples));
  const maxAttempts = targetSamples * 12;
  const picked = new Int32Array(m);
  let accepted = 0;

  for (let attempt = 0; attempt < maxAttempts && accepted < targetSamples; attempt++) {
    let duplicate = false;
    let sum = knownSum;
    for (let d = 0; d < m; d++) {
      const choices = indexedSets[d]!;
      const id = choices[pickIndex(choices.length, options.rng)]!;
      for (let prev = 0; prev < d; prev++) {
        if (picked[prev] === id) {
          duplicate = true;
          break;
        }
      }
      if (duplicate) break;
      picked[d] = id;
      sum += idxValue[id]!;
    }
    if (!duplicate) {
      const s = clampSum(sum);
      counts[s] = (counts[s] ?? 0) + 1;
      accepted++;
    }
  }

  if (accepted > 0) {
    return buildPosteriorFromCounts(counts, accepted, false, accepted);
  }

  // Degenerate synthetic fallback: independent draws so we always return a valid distribution.
  for (let k = 0; k < targetSamples; k++) {
    let sum = knownSum;
    for (let d = 0; d < m; d++) {
      const choices = indexedSets[d]!;
      const id = choices[pickIndex(choices.length, options.rng)]!;
      sum += idxValue[id]!;
    }
    const s = clampSum(sum);
    counts[s] = (counts[s] ?? 0) + 1;
  }
  return buildPosteriorFromCounts(counts, targetSamples, false, targetSamples);
}

/** Helper to read the four members (TL, TR, BL, BR) of a pending code key from a board view. */
export type HiddenSlotSpec = { readonly orientation: Orientation; readonly slot: Slot };
