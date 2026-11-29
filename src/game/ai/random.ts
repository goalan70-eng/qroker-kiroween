/**
 * The BEGINNER strategy (`RandomStrategy` with code-completion priority) of the QRoker game.
 *
 * Placement policy (owner-requested revision):
 * - Inspect all legal `(card, cell, orientation)` candidates from `enumeratePlacements(view)` without truncating.
 * - Priority 1 (definite completions): candidates that complete at least one 2x2 quad where all four cards are
 *   visible in `view` and valid (`isValidMember`).
 * - Priority 2 (potential completions): if no definite completion exists, candidates that complete a 2x2 quad
 *   whose three existing cells are occupied, every visible member is valid, the placed card is valid for its slot,
 *   and every hidden member has at least one compatible card in `unseenCards(view)`.
 * - Priority 3 (fallback): if neither exists, all legal candidates.
 * - Choose uniformly at random from the highest non-empty priority pool using one draw of `decisionRng(ctx)`.
 *
 * Guess policy:
 * - Uniform integer in `GUESS_MIN..GUESS_MAX` (4..52) per pending Quad_Key in `view.pendingQuadKeys` order.
 *
 * Imports: `./strategy`, `core/fragment-layout`, `core/geometry`, `core/score`, `core/types`, `core/view` — all
 * inside `AI_ALLOWED_CORE_MODULES`. Pure and deterministic: no DOM, no node:, no `Math.random`, no clock.
 */

import { isValidMember } from '../core/fragment-layout';
import { BOARD_SIZE, candidateQuads, quadCells, slotOf } from '../core/geometry';
import { GUESS_MAX, GUESS_MIN } from '../core/score';
import type { GridPosition, Orientation, Slot } from '../core/types';
import { unseenCards } from '../core/view';
import type { PlayerView } from '../core/view';
import { decisionRng, enumeratePlacements, pickIndex, toPlaceAction } from './strategy';
import type { AIStrategy, AiContext, PlaceAction, PlacementCandidate, SubmitGuessesAction } from './strategy';

/** Number of distinct Guess values, 4..52 inclusive. */
const GUESS_VALUES = GUESS_MAX - GUESS_MIN + 1;

/**
 * Work constant of BEGINNER (requirement 11.4): an upper bound of the candidates one placement decision evaluates,
 * 48 hand cards x 60 legal cells x 2 orientations. It is a hard bound of the game, not a truncation point: BEGINNER
 * evaluates ALL candidates.
 */
export const WORK_BUDGET = 48 * 60 * 2;

const cellIndex = (p: GridPosition): number => p.row * BOARD_SIZE + p.col;

type AvailabilityTable = Readonly<Record<Orientation, Readonly<Record<Slot, boolean>>>>;

/** Whether at least one unseen card can validly occupy `(orientation, slot)`. */
function unseenAvailability(view: PlayerView): AvailabilityTable {
  const pool = unseenCards(view);
  const hasAny = (orientation: Orientation, slot: Slot): boolean =>
    pool.some((card) => isValidMember(card, orientation, slot));
  const row = (orientation: Orientation): Readonly<Record<Slot, boolean>> =>
    Object.freeze({
      TL: hasAny(orientation, 'TL'),
      TR: hasAny(orientation, 'TR'),
      BL: hasAny(orientation, 'BL'),
      BR: hasAny(orientation, 'BR'),
    });
  return Object.freeze({ 0: row(0), 180: row(180) });
}

type QuadCompletion = 'NONE' | 'POTENTIAL' | 'DEFINITE';

/** Classifies whether placing `candidate` completes the quad at `topLeft` definitely, potentially, or not at all. */
function classifyQuad(
  view: PlayerView,
  topLeft: GridPosition,
  candidate: PlacementCandidate,
  available: AvailabilityTable,
): QuadCompletion {
  let hasHidden = false;
  for (const cell of quadCells(topLeft)) {
    const slot = slotOf(topLeft, cell);
    if (cell.row === candidate.pos.row && cell.col === candidate.pos.col) {
      if (!isValidMember(candidate.card, candidate.orientation, slot)) return 'NONE';
      continue;
    }
    const seen = view.board[cellIndex(cell)];
    if (seen === null || seen === undefined) return 'NONE';
    if (seen.card !== null) {
      if (!isValidMember(seen.card, seen.orientation, slot)) return 'NONE';
    } else {
      if (!available[seen.orientation][slot]) return 'NONE';
      hasHidden = true;
    }
  }
  return hasHidden ? 'POTENTIAL' : 'DEFINITE';
}

/** Classification of BEGINNER's candidate pool for a placement view. */
export interface BeginnerPlacementPool {
  readonly kind: 'DEFINITE' | 'POTENTIAL' | 'ALL';
  readonly candidates: readonly PlacementCandidate[];
  readonly evaluated: number;
}

/**
 * Selects BEGINNER's active placement pool: definite code completions if any exist, else potential code completions
 * (when hidden board cells could validly complete the 2x2 group), else all legal placements.
 */
export function beginnerPlacementPool(view: PlayerView): BeginnerPlacementPool {
  const all = enumeratePlacements(view);
  if (all.length === 0) return Object.freeze({ kind: 'ALL', candidates: all, evaluated: 0 });
  const available = unseenAvailability(view);
  const definite: PlacementCandidate[] = [];
  const potential: PlacementCandidate[] = [];
  for (const candidate of all) {
    let best: QuadCompletion = 'NONE';
    for (const topLeft of candidateQuads(candidate.pos)) {
      const outcome = classifyQuad(view, topLeft, candidate, available);
      if (outcome === 'DEFINITE') {
        best = 'DEFINITE';
        break;
      }
      if (outcome === 'POTENTIAL') best = 'POTENTIAL';
    }
    if (best === 'DEFINITE') definite.push(candidate);
    else if (best === 'POTENTIAL') potential.push(candidate);
  }
  if (definite.length > 0) {
    return Object.freeze({ kind: 'DEFINITE', candidates: Object.freeze(definite), evaluated: all.length });
  }
  if (potential.length > 0) {
    return Object.freeze({ kind: 'POTENTIAL', candidates: Object.freeze(potential), evaluated: all.length });
  }
  return Object.freeze({ kind: 'ALL', candidates: all, evaluated: all.length });
}

/**
 * Code-completing placement with uniform tie-breaking over the highest-priority pool (definite > potential > all).
 *
 * @throws RangeError if the viewer has no legal placement.
 */
function choosePlacement(view: PlayerView, ctx: AiContext): PlaceAction {
  const pool = beginnerPlacementPool(view);
  if (pool.candidates.length === 0) {
    throw new RangeError(
      `BEGINNER.choosePlacement: no legal placement for ${view.viewer} (phase ${view.phase}, turn ${view.turn}, hand ${view.myHand.length})`,
    );
  }
  const candidate = pool.candidates[pickIndex(pool.candidates.length, decisionRng(ctx))];
  return toPlaceAction(view, candidate as PlacementCandidate);
}

/**
 * Uniform Guess in 4..52 for every pending Quad_Key, one draw per key in key order.
 *
 * @throws RangeError if the viewer must not or cannot submit now.
 */
function chooseGuesses(view: PlayerView, ctx: AiContext): SubmitGuessesAction {
  if (view.phase !== 'GUESS_COLLECT') {
    throw new RangeError(`BEGINNER.chooseGuesses: phase is ${view.phase}, not GUESS_COLLECT`);
  }
  if (view.pendingQuadKeys.length === 0) {
    throw new RangeError('BEGINNER.chooseGuesses: no pending Quad_Key');
  }
  if (view.guessSubmitted[view.viewer]) {
    throw new RangeError(`BEGINNER.chooseGuesses: ${view.viewer} has already submitted`);
  }
  const rng = decisionRng(ctx);
  const guesses: Record<string, number> = {};
  for (const key of view.pendingQuadKeys) {
    guesses[key] = GUESS_MIN + pickIndex(GUESS_VALUES, rng);
  }
  return { type: 'SUBMIT_GUESSES', player: view.viewer, guesses };
}

/** The BEGINNER strategy. Stateless and frozen: one shared instance is safe. */
export const BEGINNER_STRATEGY: AIStrategy = Object.freeze({
  id: 'BEGINNER',
  choosePlacement,
  chooseGuesses,
});
