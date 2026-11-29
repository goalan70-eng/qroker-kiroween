/**
 * Typed parameter defaults and override helpers for ADVANCED (Intermediate) and EXPERT (Advanced) AI strategies
 * (task 23.2).
 *
 * Pure and deterministic: no DOM, no node:, no randomness, no clock, no score table literals.
 */

/** Hard candidate upper bound of the game: 48 non-neutral cards x 60 empty cells x 2 orientations. */
export const GAME_WORK_BUDGET = 48 * 60 * 2;

/** Tuning parameters of the heuristic (ADVANCED / Intermediate) strategy. */
export interface AdvancedParams {
  readonly wComplete: number;
  readonly wPartial: readonly number[];
  readonly workBudget: number;
  readonly scoreEpsilon: number;
}

/** Tuning parameters of the Bayesian (EXPERT / Advanced) strategy. */
export interface ExpertParams extends AdvancedParams {
  /** Penalty scaled by completion probability when leaving a 3-filled quad for subsequent seats. */
  readonly wGive: number;
  /** Maximum candidate-set product for exact without-replacement posterior enumeration. */
  readonly maxEnumeration: number;
  /** Number of seeded samples when the candidate-set product exceeds `maxEnumeration`. */
  readonly posteriorSamples: number;
}

/** Combined tuning parameters for heuristic and Bayesian strategies. */
export interface AiParams {
  readonly advanced: AdvancedParams;
  readonly expert: ExpertParams;
}

export const DEFAULT_ADVANCED_PARAMS: AdvancedParams = Object.freeze({
  wComplete: 100,
  wPartial: Object.freeze([0, 0, 5, 15]),
  workBudget: GAME_WORK_BUDGET,
  scoreEpsilon: 1e-9,
});

export const DEFAULT_EXPERT_PARAMS: ExpertParams = Object.freeze({
  wComplete: 100,
  wPartial: Object.freeze([0, 0, 5, 15]),
  wGive: 20,
  workBudget: GAME_WORK_BUDGET,
  scoreEpsilon: 1e-9,
  maxEnumeration: 4096,
  posteriorSamples: 2048,
});

export const DEFAULT_AI_PARAMS: AiParams = Object.freeze({
  advanced: DEFAULT_ADVANCED_PARAMS,
  expert: DEFAULT_EXPERT_PARAMS,
});

/** Merges optional overrides onto `DEFAULT_EXPERT_PARAMS` and returns a frozen copy. */
export function resolveExpertParams(overrides?: Partial<ExpertParams>): ExpertParams {
  if (!overrides) return DEFAULT_EXPERT_PARAMS;
  return Object.freeze({
    ...DEFAULT_EXPERT_PARAMS,
    ...overrides,
    wPartial: Object.freeze([...(overrides.wPartial ?? DEFAULT_EXPERT_PARAMS.wPartial)]),
  });
}
