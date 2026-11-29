/**
 * The EXPERT strategy (`BayesianStrategy`, labeled Advanced / 고급 in the UI) of the QRoker game (task 23.1).
 *
 * Placement:
 * - Evaluates candidates up to `params.workBudget` (`WORK_BUDGET = 48 * 60 * 2`, so real states are never truncated).
 * - For each 2x2 quad containing the candidate cell:
 *   - Uses exact without-replacement validity probability (`quadValidProbability`) over `unseenCards(view)`.
 *   - Complete quad (`occupied === 4`): `+wComplete * P(valid)`.
 *   - 3-filled quad (`occupied === 3`): `+(wPartial[3] - wGive * P(next seat can fill empty slot)) * P(valid)`.
 *   - 2-filled quad (`occupied === 2`): `+wPartial[2] * P(valid)`.
 * - Breaks ties within `scoreEpsilon` via one draw of `decisionRng(ctx)`.
 *
 * Guess:
 * - For each pending code in `view.pendingQuadKeys`, builds the without-replacement posterior over hidden sums
 *   (`sumPosterior`: exact up to `maxEnumeration`, seeded sampling above).
 * - Picks the integer `g` in `GUESS_MIN..GUESS_MAX` (4..52) maximizing `Σ_s P(s) * score(g, s, scoreConfig)`.
 * - Tie-breaks (design.md): nearest to the posterior mean, then lower `g`.
 *
 * Imports: `core/fragment-layout`, `core/geometry`, `core/score`, `core/types`, `core/view`, `./heuristic`,
 * `./params`, `./strategy`, `./unseen`. All core imports lie inside `AI_ALLOWED_CORE_MODULES`. Pure and deterministic.
 */

import { isValidMember } from '../core/fragment-layout';
import { BOARD_SIZE, candidateQuads, fromNotation, quadCells, slotOf } from '../core/geometry';
import { GUESS_MAX, GUESS_MIN, score } from '../core/score';
import type { CardId, GridPosition, ScoreConfig, Slot } from '../core/types';
import { unseenCards } from '../core/view';
import type { PlayerView } from '../core/view';
import type { PlacementEvaluation, QuadMember, ScoredCandidate } from './heuristic';
import { DEFAULT_EXPERT_PARAMS, resolveExpertParams } from './params';
import type { ExpertParams } from './params';
import { chooseSeeded, decisionRng, enumeratePlacements, takeBudget, toPlaceAction } from './strategy';
import type { AIStrategy, AiContext, PlaceAction, PlacementCandidate, SubmitGuessesAction } from './strategy';
import { quadValidProbability, slotCompletionProbability, sumPosterior } from './unseen';
import type { HiddenSlotSpec, SumPosterior } from './unseen';

export const WORK_BUDGET = DEFAULT_EXPERT_PARAMS.workBudget;
export const W_COMPLETE = DEFAULT_EXPERT_PARAMS.wComplete;
export const W_PARTIAL = DEFAULT_EXPERT_PARAMS.wPartial;
export const W_GIVE = DEFAULT_EXPERT_PARAMS.wGive;
export const MAX_ENUMERATION = DEFAULT_EXPERT_PARAMS.maxEnumeration;
export const POSTERIOR_SAMPLES = DEFAULT_EXPERT_PARAMS.posteriorSamples;
export const SCORE_EPSILON = DEFAULT_EXPERT_PARAMS.scoreEpsilon;

const EV_EPSILON = 1e-12;
const cellIndex = (p: GridPosition): number => p.row * BOARD_SIZE + p.col;

type SlotGiveTable = Readonly<Record<Slot, number>>;

function slotGiveTable(pool: readonly CardId[]): SlotGiveTable {
  return Object.freeze({
    TL: slotCompletionProbability(pool, 'TL'),
    TR: slotCompletionProbability(pool, 'TR'),
    BL: slotCompletionProbability(pool, 'BL'),
    BR: slotCompletionProbability(pool, 'BR'),
  });
}

function scoreExpertQuad(
  view: PlayerView,
  topLeft: GridPosition,
  candidate: PlacementCandidate,
  pool: readonly CardId[],
  giveProb: SlotGiveTable,
  params: ExpertParams,
): number {
  let occupied = 0;
  let emptySlot: Slot | null = null;
  const hidden: HiddenSlotSpec[] = [];

  for (const cell of quadCells(topLeft)) {
    const slot = slotOf(topLeft, cell);
    if (cell.row === candidate.pos.row && cell.col === candidate.pos.col) {
      occupied++;
      if (!isValidMember(candidate.card, candidate.orientation, slot)) return 0;
      continue;
    }
    const seen = view.board[cellIndex(cell)];
    if (seen === null || seen === undefined) {
      emptySlot = slot;
      continue;
    }
    occupied++;
    if (seen.card !== null) {
      if (!isValidMember(seen.card, seen.orientation, slot)) return 0;
    } else {
      hidden.push({ orientation: seen.orientation, slot });
    }
  }

  if (occupied <= 1) return 0;
  const pValid = quadValidProbability(hidden, pool);
  if (pValid === 0) return 0;

  if (occupied >= 4) return params.wComplete * pValid;
  if (occupied === 3) {
    const base = params.wPartial[3] ?? 0;
    const pGive = emptySlot === null ? 0 : giveProb[emptySlot];
    return (base - params.wGive * pGive) * pValid;
  }
  return (params.wPartial[occupied] ?? 0) * pValid;
}

/** Scores one candidate placement under the Bayesian (`EXPERT`) evaluation. */
export function scoreExpertCandidate(
  view: PlayerView,
  candidate: PlacementCandidate,
  pool: readonly CardId[] = unseenCards(view),
  params: ExpertParams = DEFAULT_EXPERT_PARAMS,
  giveProb: SlotGiveTable = slotGiveTable(pool),
): number {
  let total = 0;
  for (const topLeft of candidateQuads(candidate.pos)) {
    total += scoreExpertQuad(view, topLeft, candidate, pool, giveProb, params);
  }
  return total;
}

/** Evaluates legal candidates up to `params.workBudget` under the Bayesian (`EXPERT`) scoring model. */
export function evaluateExpertPlacements(
  view: PlayerView,
  params: ExpertParams = DEFAULT_EXPERT_PARAMS,
): PlacementEvaluation {
  const all = enumeratePlacements(view);
  const taken = takeBudget(all, params.workBudget);
  const pool = unseenCards(view);
  const giveProb = slotGiveTable(pool);
  const scored = taken.items.map(
    (candidate): ScoredCandidate =>
      Object.freeze({ candidate, score: scoreExpertCandidate(view, candidate, pool, params, giveProb) }),
  );
  return Object.freeze({
    candidates: all.length,
    evaluated: taken.evaluated,
    truncated: taken.truncated,
    scored: Object.freeze(scored),
  });
}

function bestExpertCandidates(scored: readonly ScoredCandidate[], epsilon: number): readonly ScoredCandidate[] {
  if (scored.length === 0) return [];
  let best = -Infinity;
  for (const entry of scored) if (entry.score > best) best = entry.score;
  return scored.filter((entry) => entry.score >= best - epsilon);
}

/**
 * Returns the integer Guess in `[GUESS_MIN, GUESS_MAX]` maximizing expected score under `scoreConfig`.
 * Tie-breaks: nearest to `posterior.mean`, then lower integer Guess.
 */
export function bestExpectedScoreGuess(posterior: SumPosterior, scoreConfig: ScoreConfig): number {
  let bestG = GUESS_MIN;
  let bestEv = -Infinity;
  let bestDist = Infinity;

  for (let g = GUESS_MIN; g <= GUESS_MAX; g++) {
    let ev = 0;
    for (const [sum, prob] of posterior.distribution) {
      ev += prob * score(g, sum, scoreConfig);
    }
    const dist = Math.abs(g - posterior.mean);
    if (ev > bestEv + EV_EPSILON) {
      bestG = g;
      bestEv = ev;
      bestDist = dist;
    } else if (Math.abs(ev - bestEv) <= EV_EPSILON) {
      if (dist < bestDist - EV_EPSILON) {
        bestG = g;
        bestDist = dist;
      }
      // Equal expected value and equal distance to mean: keep the lower `g` (we iterate ascending).
    }
  }

  return bestG;
}

function membersOfKey(view: PlayerView, key: string): QuadMember[] {
  const topLeft = fromNotation(key);
  if (!topLeft.ok) throw new RangeError(`EXPERT.chooseGuesses: pending key ${JSON.stringify(key)} is not a cell`);
  return quadCells(topLeft.value).map((cell): QuadMember => {
    const seen = view.board[cellIndex(cell)];
    if (seen === null || seen === undefined) {
      throw new RangeError(`EXPERT.chooseGuesses: pending code ${key} has an empty cell in the view`);
    }
    return { card: seen.card, orientation: seen.orientation, slot: slotOf(topLeft.value, cell) };
  });
}

/** Factory for an `EXPERT` (Bayesian) strategy with optional parameter overrides (task 23.2). */
export function createBayesianStrategy(overrides?: Partial<ExpertParams>): AIStrategy {
  const params = resolveExpertParams(overrides);

  function choosePlacement(view: PlayerView, ctx: AiContext): PlaceAction {
    const evaluation = evaluateExpertPlacements(view, params);
    const tied = bestExpertCandidates(evaluation.scored, params.scoreEpsilon);
    if (tied.length === 0) {
      throw new RangeError(
        `EXPERT.choosePlacement: no legal placement for ${view.viewer} (phase ${view.phase}, turn ${view.turn}, hand ${view.myHand.length})`,
      );
    }
    const chosen = chooseSeeded(tied, decisionRng(ctx));
    return toPlaceAction(view, chosen.candidate);
  }

  function chooseGuesses(view: PlayerView, ctx: AiContext): SubmitGuessesAction {
    if (view.phase !== 'GUESS_COLLECT') {
      throw new RangeError(`EXPERT.chooseGuesses: phase is ${view.phase}, not GUESS_COLLECT`);
    }
    if (view.pendingQuadKeys.length === 0) {
      throw new RangeError('EXPERT.chooseGuesses: no pending Quad_Key');
    }
    if (view.guessSubmitted[view.viewer]) {
      throw new RangeError(`EXPERT.chooseGuesses: ${view.viewer} has already submitted`);
    }
    const pool = unseenCards(view);
    const rng = decisionRng(ctx);
    const scoreConfig = view.rules.scoreConfig.config;
    const guesses: Record<string, number> = {};
    for (const key of view.pendingQuadKeys) {
      const posterior = sumPosterior(membersOfKey(view, key), pool, {
        maxEnumeration: params.maxEnumeration,
        posteriorSamples: params.posteriorSamples,
        rng,
      });
      guesses[key] = bestExpectedScoreGuess(posterior, scoreConfig);
    }
    return { type: 'SUBMIT_GUESSES', player: view.viewer, guesses };
  }

  return Object.freeze({
    id: 'EXPERT',
    choosePlacement,
    chooseGuesses,
  });
}

/** The default EXPERT strategy. Stateless and frozen: one shared instance is safe. */
export const EXPERT_STRATEGY: AIStrategy = createBayesianStrategy();
