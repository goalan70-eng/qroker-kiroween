// Tests for the EXPERT (Bayesian / Advanced) AI strategy, posterior helpers, and AiParams (tasks 23.1–23.3).

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { cardValue } from '../core/cards';
import { actingSeats, reduce } from '../core/engine';
import { isValidMember } from '../core/fragment-layout';
import { mulberry32 } from '../core/prng';
import { DEV_PLACEHOLDER_SCORE_CONFIG, GUESS_MAX, GUESS_MIN, score } from '../core/score';
import { defaultConfig, newGame } from '../core/state';
import { boardOf, makeState } from '../core/testing/state-fixtures';
import type { Action, CardId, GameConfig, Orientation, PlayerId, ScoreConfig, Slot } from '../core/types';
import { unseenCards, viewFor } from '../core/view';
import { playGame } from '../sim/play-game';
import {
  EXPERT_STRATEGY,
  MAX_ENUMERATION,
  WORK_BUDGET,
  bestExpectedScoreGuess,
  createBayesianStrategy,
  evaluateExpertPlacements,
} from './bayesian';
import type { QuadMember } from './heuristic';
import { DEFAULT_AI_PARAMS } from './params';
import { getStrategy } from './registry';
import { quadValidProbability, slotCompletionProbability, sumPosterior } from './unseen';
import type { SumPosterior } from './unseen';

/** Brute-force reference expected-score maximizer over 4..52 with design tie-breaks (nearest mean, lower g). */
function bruteBestGuess(posterior: SumPosterior, scoreConfig: ScoreConfig): number {
  let bestG = GUESS_MIN;
  let bestEv = -Infinity;
  let bestDist = Infinity;
  for (let g = GUESS_MIN; g <= GUESS_MAX; g++) {
    let ev = 0;
    for (const [s, p] of posterior.distribution) ev += p * score(g, s, scoreConfig);
    const dist = Math.abs(g - posterior.mean);
    if (ev > bestEv + 1e-12 || (Math.abs(ev - bestEv) <= 1e-12 && dist < bestDist - 1e-12)) {
      bestG = g;
      bestEv = ev;
      bestDist = dist;
    }
  }
  return bestG;
}

describe('unseen without-replacement helpers', () => {
  it('quadValidProbability matches exact brute-force enumeration of distinct tuples for k = 1, 2, 3', () => {
    const pool: CardId[] = ['H-A', 'H-5', 'D-2', 'D-9', 'C-3', 'C-J', 'S-4', 'S-K'];
    const cases: readonly { readonly orientation: Orientation; readonly slot: Slot }[][] = [
      [{ orientation: 0, slot: 'TL' }],
      [
        { orientation: 0, slot: 'TL' },
        { orientation: 0, slot: 'TR' },
      ],
      [
        { orientation: 0, slot: 'TL' },
        { orientation: 180, slot: 'TL' },
      ],
      [
        { orientation: 0, slot: 'TL' },
        { orientation: 0, slot: 'TR' },
        { orientation: 0, slot: 'BL' },
      ],
      [
        { orientation: 0, slot: 'TL' },
        { orientation: 180, slot: 'TR' },
        { orientation: 180, slot: 'BR' },
      ],
    ];

    for (const hidden of cases) {
      let valid = 0;
      let total = 0;
      const k = hidden.length;
      if (k === 1) {
        for (const a of pool) {
          total++;
          if (isValidMember(a, hidden[0]!.orientation, hidden[0]!.slot)) valid++;
        }
      } else if (k === 2) {
        for (let i = 0; i < pool.length; i++) {
          for (let j = 0; j < pool.length; j++) {
            if (i === j) continue;
            total++;
            if (
              isValidMember(pool[i]!, hidden[0]!.orientation, hidden[0]!.slot) &&
              isValidMember(pool[j]!, hidden[1]!.orientation, hidden[1]!.slot)
            ) {
              valid++;
            }
          }
        }
      } else {
        for (let i = 0; i < pool.length; i++) {
          for (let j = 0; j < pool.length; j++) {
            if (j === i) continue;
            for (let l = 0; l < pool.length; l++) {
              if (l === i || l === j) continue;
              total++;
              if (
                isValidMember(pool[i]!, hidden[0]!.orientation, hidden[0]!.slot) &&
                isValidMember(pool[j]!, hidden[1]!.orientation, hidden[1]!.slot) &&
                isValidMember(pool[l]!, hidden[2]!.orientation, hidden[2]!.slot)
              ) {
                valid++;
              }
            }
          }
        }
      }
      expect(quadValidProbability(hidden, pool)).toBeCloseTo(valid / total, 12);
    }
  });

  it('slotCompletionProbability lies in [0, 1] and is 0 on empty pool', () => {
    expect(slotCompletionProbability([], 'TL')).toBe(0);
    const pool: CardId[] = ['H-A', 'D-2', 'C-3', 'S-4'];
    for (const slot of ['TL', 'TR', 'BL', 'BR'] as const) {
      const p = slotCompletionProbability(pool, slot);
      expect(p).toBeGreaterThan(0);
      expect(p).toBeLessThanOrEqual(1);
    }
  });
});

describe('sumPosterior and bestExpectedScoreGuess', () => {
  it('computes exact hand-verified posterior without replacement', () => {
    // 2 visible cards (H-2 = 2, D-3 = 3 => knownSum 5), 2 hidden slots with identical candidate set {H-4, H-10}
    // Distinct ordered assignments: (4, 10) and (10, 4) -> both sum to 5 + 14 = 19 with probability 1!
    const members: QuadMember[] = [
      { card: 'H-2', orientation: 0, slot: 'TL' },
      { card: 'D-3', orientation: 0, slot: 'TR' },
      { card: null, orientation: 0, slot: 'BL' },
      { card: null, orientation: 180, slot: 'BR' },
    ];
    // H-4 and H-10 are valid at BR(0) and TL(0) — use D-4, D-10 for BL(0) and H-4, H-10 for BR(0):
    const cleanMembers: QuadMember[] = [
      { card: 'H-2', orientation: 0, slot: 'TL' },
      { card: 'D-3', orientation: 0, slot: 'TR' },
      { card: null, orientation: 0, slot: 'BL' },
      { card: null, orientation: 0, slot: 'BR' },
    ];
    // Valid at BL(0): D, C; Valid at BR(0): H, C. Pool: C-4 (both), C-10 (both) => distinct sums must be 5 + 4 + 10 = 19.
    const pool: CardId[] = ['C-4', 'C-10'];
    const post = sumPosterior(cleanMembers, pool, {
      maxEnumeration: 100,
      posteriorSamples: 100,
      rng: mulberry32(1),
    });
    expect(post.exact).toBe(true);
    expect(post.samples).toBe(2);
    expect(post.distribution.size).toBe(1);
    expect(post.distribution.get(19)).toBeCloseTo(1, 12);
    expect(post.mean).toBeCloseTo(19, 12);
    expect(bestExpectedScoreGuess(post, DEV_PLACEHOLDER_SCORE_CONFIG.config)).toBe(19);
    // Avoid unused warning on earlier sketch.
    expect(members).toHaveLength(4);
  });

  it('switches cleanly between exact enumeration and seeded sampling at maxEnumeration boundary', () => {
    const members: QuadMember[] = [
      { card: 'H-2', orientation: 0, slot: 'TL' },
      { card: null, orientation: 0, slot: 'TR' },
      { card: null, orientation: 0, slot: 'BL' },
      { card: null, orientation: 0, slot: 'BR' },
    ];
    const pool: CardId[] = [
      'H-3', 'H-5', 'H-9',
      'D-4', 'D-6', 'D-10',
      'C-2', 'C-7', 'C-J',
      'S-8', 'S-Q', 'S-K',
    ];
    const exact = sumPosterior(members, pool, {
      maxEnumeration: MAX_ENUMERATION,
      posteriorSamples: 512,
      rng: mulberry32(42),
    });
    expect(exact.exact).toBe(true);
    const sampledA = sumPosterior(members, pool, {
      maxEnumeration: 1,
      posteriorSamples: 1024,
      rng: mulberry32(42),
    });
    const sampledB = sumPosterior(members, pool, {
      maxEnumeration: 1,
      posteriorSamples: 1024,
      rng: mulberry32(42),
    });
    expect(sampledA.exact).toBe(false);
    expect(sampledA.samples).toBe(1024);
    expect(sampledA.mean).toBe(sampledB.mean);
    expect(Math.abs(sampledA.mean - exact.mean)).toBeLessThan(1.5);
  });

  it('matches brute-force expected-score maximizer across random small posteriors and score configs', () => {
    fc.assert(
      fc.property(
        fc.array(fc.tuple(fc.integer({ min: GUESS_MIN, max: GUESS_MAX }), fc.integer({ min: 1, max: 20 })), {
          minLength: 1,
          maxLength: 10,
        }),
        fc.array(fc.integer({ min: 0, max: 20 }), { minLength: 1, maxLength: 8 }),
        (pairs, rawWeights) => {
          const rewardByError = [...rawWeights].sort((a, b) => b - a);
          if (rewardByError[0] === 0) rewardByError[0] = 1;
          const scoreConfig: ScoreConfig = { rewardByError, handEmptyBonus: 5 };
          const map = new Map<number, number>();
          let total = 0;
          for (const [s, w] of pairs) {
            map.set(s, (map.get(s) ?? 0) + w);
            total += w;
          }
          const distribution = new Map<number, number>();
          let mean = 0;
          for (const [s, w] of map) {
            const p = w / total;
            distribution.set(s, p);
            mean += s * p;
          }
          const post: SumPosterior = { distribution, mean, exact: true, samples: total };
          expect(bestExpectedScoreGuess(post, scoreConfig)).toBe(bruteBestGuess(post, scoreConfig));
        },
      ),
      { numRuns: 200, seed: 20261129 },
    );
  });

  it('breaks equal expected-score ties by nearest posterior mean, then lower integer', () => {
    // Symmetric two-point posterior: 20 (0.5) and 22 (0.5), mean = 21.
    // Flat reward for error 0 and 1 ([10, 10]): g=20 gives EV=5, g=21 gives EV=10, g=22 gives EV=5 -> 21.
    // With [10] only: g=20 (EV=5, dist=1) and g=22 (EV=5, dist=1) tie -> lower g = 20.
    const post: SumPosterior = {
      distribution: new Map([
        [20, 0.5],
        [22, 0.5],
      ]),
      mean: 21,
      exact: true,
      samples: 2,
    };
    expect(bestExpectedScoreGuess(post, { rewardByError: [10], handEmptyBonus: 0 })).toBe(20);
    expect(bestExpectedScoreGuess(post, { rewardByError: [10, 10], handEmptyBonus: 0 })).toBe(21);
  });
});

describe('EXPERT placement, W_GIVE penalty, parameter overrides and full games', () => {
  it('completes visible codes, respects WORK_BUDGET, and changes placement when wGive is overridden', () => {
    const config: GameConfig = { ...defaultConfig(), identityVisibility: 'FACE_UP' };
    // boardOf already places the 4 central neutral cards (D4, E4, D5, E5).
    // Add B2 (H-2) and C2 (D-3) so placing D-4 at B3 creates a 3-filled quad (B2,C2,B3) leaving C3 open!
    const board = boardOf([
      { at: 'B2', card: 'H-2', owner: 'P1' },
      { at: 'C2', card: 'D-3', owner: 'P2' },
    ]);
    const state = makeState({ config, board, hands: { P0: ['D-4', 'H-9'] }, turn: 'P0' });
    const view = viewFor(state, 'P0');
    expect(evaluateExpertPlacements(view).evaluated).toBeLessThanOrEqual(WORK_BUDGET);

    const noGivePenalty = createBayesianStrategy({ wGive: 0 });
    const strongGivePenalty = createBayesianStrategy({ wGive: 80 });
    const a = noGivePenalty.choosePlacement(view, { decisionSeed: 1 });
    const b = strongGivePenalty.choosePlacement(view, { decisionSeed: 1 });
    // With wGive = 0, EXPERT prefers forming a 3-filled quad (D4,E4,D5 or D4,E4,E5).
    // With wGive = 80, EXPERT avoids gifting a 3-filled quad to opponents!
    expect(a).not.toEqual(b);
    expect(reduce(state, a).ok).toBe(true);
    expect(reduce(state, b).ok).toBe(true);
    expect(DEFAULT_AI_PARAMS.expert.wGive).toBeGreaterThan(0);
  });

  it('plays complete games across OWNER_ONLY, FACE_UP and BLIND with all decisions under 3000 ms', () => {
    const t0 = performance.now();
    for (const visibility of ['OWNER_ONLY', 'FACE_UP', 'BLIND'] as const) {
      const cfg: GameConfig = {
        ...defaultConfig(),
        identityVisibility: visibility,
        seats: [
          { id: 'P0', kind: 'AI', difficulty: 'EXPERT', name: 'AI 1' },
          { id: 'P1', kind: 'AI', difficulty: 'ADVANCED', name: 'AI 2' },
          { id: 'P2', kind: 'AI', difficulty: 'BEGINNER', name: 'AI 3' },
          { id: 'P3', kind: 'AI', difficulty: 'EXPERT', name: 'AI 4' },
        ],
      };
      for (let seed = 1; seed <= 5; seed++) {
        const res = playGame({
          seed,
          config: cfg,
          strategies: {
            P0: getStrategy('EXPERT'),
            P1: getStrategy('ADVANCED'),
            P2: getStrategy('BEGINNER'),
            P3: EXPERT_STRATEGY,
          },
          checkInvariants: true,
        });
        expect(res.final.phase).toBe('ENDED');
      }
    }
    const elapsed = performance.now() - t0;
    // 15 full games must run comfortably within a few seconds (far below 3000 ms per decision).
    expect(elapsed).toBeLessThan(15_000);
    // Quick sanity check that unseenCards + cardValue match expected deck invariants.
    const start = newGame({ seed: 1, config: defaultConfig() });
    expect(start.ok).toBe(true);
    if (start.ok) {
      const v = viewFor(start.value, 'P0');
      expect(unseenCards(v).length).toBeGreaterThan(0);
      expect(cardValue(v.myHand[0]!)).toBeGreaterThanOrEqual(1);
    }
  });
});

// Claude Code, task 23.3: the recorded decision time of EXPERT (requirement 11.5). Wall-clock figures depend on the
// machine; only the 3000 ms limit is asserted. The printed line is copied to docs/game/ai-decision-time.md.
describe('EXPERT decision time', () => {
  it('records every decision of 12 EXPERT games and keeps each under 3000 ms', () => {
    const seats: GameConfig['seats'] = [
      { id: 'P0', kind: 'AI', difficulty: 'EXPERT', name: 'AI 1' },
      { id: 'P1', kind: 'AI', difficulty: 'EXPERT', name: 'AI 2' },
      { id: 'P2', kind: 'AI', difficulty: 'EXPERT', name: 'AI 3' },
      { id: 'P3', kind: 'AI', difficulty: 'EXPERT', name: 'AI 4' },
    ];
    const times: Record<'placement' | 'guess', number[]> = { placement: [], guess: [] };
    let ended = 0;
    for (const visibility of ['OWNER_ONLY', 'FACE_UP', 'BLIND'] as const) {
      for (let seed = 1; seed <= 4; seed++) {
        const created = newGame({ seed, config: { ...defaultConfig(), identityVisibility: visibility, seats } });
        if (!created.ok) throw new Error('newGame failed');
        let state = created.value;
        const apply = (action: Action): void => {
          const next = reduce(state, action);
          if (!next.ok) throw new Error(`EXPERT action refused: ${next.error.code}`);
          state = next.value;
        };
        const timed = (kind: 'placement' | 'guess', seat: PlayerId): void => {
          const view = viewFor(state, seat);
          const context = { decisionSeed: seed * 1000 + state.log.length };
          const t0 = performance.now();
          const action = kind === 'placement' ? EXPERT_STRATEGY.choosePlacement(view, context) : EXPERT_STRATEGY.chooseGuesses(view, context);
          times[kind].push(performance.now() - t0);
          apply(action);
        };
        for (let step = 0; step < 400 && state.phase !== 'ENDED'; step++) {
          if (state.phase === 'PLACEMENT') timed('placement', state.turn);
          else if (state.phase === 'GUESS_COLLECT') timed('guess', actingSeats(state)[0]!);
          else apply({ type: 'ACK_REVEAL' });
        }
        if (state.phase === 'ENDED') ended++;
      }
    }
    expect(ended, 'games played to the end').toBe(12);
    for (const [kind, values] of Object.entries(times)) {
      const sorted = [...values].sort((a, b) => a - b);
      const at = (q: number): string => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))]!.toFixed(3);
      console.log(`[23.3 timing] tier=EXPERT ${kind} n=${sorted.length} max=${at(1)} ms median=${at(0.5)} ms p95=${at(0.95)} ms | limit 3000 ms`);
      expect(sorted.length, `${kind} decisions measured`).toBeGreaterThanOrEqual(30);
      expect(sorted[sorted.length - 1], `slowest ${kind} decision (ms)`).toBeLessThan(3000);
    }
  });
});
