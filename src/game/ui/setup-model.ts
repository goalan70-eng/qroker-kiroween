// Setup model (task 19.1; requirements 2.5, 2.7, 15.1, 15.2): the options of the setup screen as plain data, their
// validation, and the seat list they stand for. Pure: no clock, randomness, or global state.
//
// What is NOT here
//   * The seed is not parsed here. `parseSeed` lives in core/seed, which ui/ files other than the controller may not
//     import. `SetupOptions.seedText` is raw text; `controller.startFromSetup` parses it.
//   * No storage. `SetupPrefs` (everything except the seed) is the JSON-serializable shape that Task 20.2/20.4 will keep
//     under `PREFS_KEY`. Task 20 reads the stored JSON and passes it to `sanitizeSetupPrefs`, which never throws and
//     falls back to the defaults field by field, so a corrupt or old record cannot break the setup screen.
//
// All three AI tiers are offered: `BEGINNER` (Beginner/초급), `ADVANCED` (Advanced/고급), `EXPERT` (Expert/전문가).

import { DEV_PLACEHOLDER_SCORE_CONFIG, validateScoreConfig } from '../core/score';
import { BOARD_SIZE } from '../core/geometry';
import {
  DEFAULT_TURN_ORDER,
  STARTING_HAND_RANGE,
  COMPLETED_CODE_RANGE,
  isGameLimit,
  isTurnOrder,
  type TurnOrder,
  type Difficulty,
  type ErrorCode,
  type GameConfig,
  type IdentityVisibility,
  type PlayerId,
  type ScoreConfig,
  type SeatConfig,
} from '../core/types';

export const MIN_HUMANS = 1;
export const MAX_HUMANS = 4;

/** The tiers the setup screen offers: Beginner (초급), Advanced (고급), Expert (전문가). */
export const SETUP_DIFFICULTIES: readonly Difficulty[] = Object.freeze(['BEGINNER', 'ADVANCED', 'EXPERT'] as const);
/** The identity visibilities the setup screen offers. The first is the default (OQ-1, provisional). */
export const SETUP_VISIBILITIES: readonly IdentityVisibility[] = Object.freeze(['OWNER_ONLY', 'BLIND', 'BLIND_SCORE_ONLY'] as const);

const DEFAULT_DIFFICULTY: Difficulty = 'BEGINNER';
const DEFAULT_VISIBILITY: IdentityVisibility = 'OWNER_ONLY';
const SEAT_IDS = DEFAULT_TURN_ORDER;

/** One entry per seat P0..P3; only the entries of AI seats are used. */
export type SetupDifficulties = readonly [Difficulty, Difficulty, Difficulty, Difficulty];

export const DEFAULT_PLACEMENT_SECONDS = 20;
export const DEFAULT_PREDICTION_SECONDS = 10;
export const MAX_TURN_SECONDS = 1000;
export const DEFAULT_SETUP_SCORING = DEV_PLACEHOLDER_SCORE_CONFIG.config;
// The engine still accepts larger hands when replaying existing saves.
export const SETUP_LIMITS = {
  startingHandSize: { ...STARTING_HAND_RANGE, max: 10 },
  completedCodeLimit: COMPLETED_CODE_RANGE,
} as const;

function gameLimitOverrides(source: Record<string, unknown>): Pick<SetupPrefs, keyof typeof SETUP_LIMITS> {
  const { startingHandSize, completedCodeLimit } = source;
  const handRange = SETUP_LIMITS.startingHandSize;
  return {
    ...(isGameLimit(startingHandSize, handRange) && startingHandSize !== handRange.default ? { startingHandSize } : {}),
    ...(isGameLimit(completedCodeLimit, COMPLETED_CODE_RANGE) && completedCodeLimit !== COMPLETED_CODE_RANGE.default ? { completedCodeLimit } : {}),
  };
}

/** Validates the editable rows and keeps the largest possible game total finite. */
export function readSetupScoring(value: unknown): ScoreConfig | undefined {
  const checked = validateScoreConfig(value);
  if (!checked.ok) return undefined;
  const { rewardByError, handEmptyBonus } = checked.value;
  const maxBoardCodes = (BOARD_SIZE - 1) ** 2;
  if (rewardByError.length !== DEFAULT_SETUP_SCORING.rewardByError.length ||
      !Number.isFinite((rewardByError[0] ?? 0) * maxBoardCodes + handEmptyBonus)) return undefined;
  return Object.freeze({ rewardByError: Object.freeze([...rewardByError]), handEmptyBonus });
}

function scoringOverride(scoring: ScoreConfig | undefined): Pick<SetupPrefs, 'scoring'> {
  if (scoring === undefined || (scoring.handEmptyBonus === DEFAULT_SETUP_SCORING.handEmptyBonus &&
      scoring.rewardByError.every((reward, i) => reward === DEFAULT_SETUP_SCORING.rewardByError[i]))) return {};
  return { scoring };
}

// null is explicitly unlimited. An absent preference uses the phase's default.
export function validTurnSeconds(value: unknown): value is number | null {
  return value === null || (typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= MAX_TURN_SECONDS);
}

/** Store only overrides; older preferences use the same defaults as a new installation. */
function timerOverrides(source: Record<string, unknown>) {
  const { placementSeconds, predictionSeconds } = source;
  return {
    ...(validTurnSeconds(placementSeconds) && placementSeconds !== DEFAULT_PLACEMENT_SECONDS ? { placementSeconds } : {}),
    ...(validTurnSeconds(predictionSeconds) && predictionSeconds !== DEFAULT_PREDICTION_SECONDS ? { predictionSeconds } : {}),
  };
}

function turnOrderOverride(value: unknown): Pick<SetupPrefs, 'turnOrder'> {
  if (value === 'RANDOM') return { turnOrder: value };
  if (!isTurnOrder(value) || value.every((seat, index) => seat === DEFAULT_TURN_ORDER[index])) return {};
  return { turnOrder: Object.freeze([...value] as const) };
}

/** Everything of the setup except the seed. Plain, JSON-serializable data. */
export interface SetupPrefs extends Pick<GameConfig, 'startingHandSize' | 'completedCodeLimit'> {
  readonly scoring?: ScoreConfig;
  readonly turnOrder?: TurnOrder | 'RANDOM';
  readonly placementSeconds?: number | null;
  readonly predictionSeconds?: number | null;
  /** Integer 1..4: seats P0..P(k-1) are human. */
  readonly humanCount: number;
  readonly difficulties: SetupDifficulties;
  readonly identityVisibility: IdentityVisibility;
}

export interface SetupOptions extends SetupPrefs {
  /** Raw text of the seed field; parsed by the controller. */
  readonly seedText: string;
}

export const DEFAULT_SETUP_PREFS: SetupPrefs = Object.freeze({
  humanCount: 1,
  difficulties: Object.freeze([DEFAULT_DIFFICULTY, DEFAULT_DIFFICULTY, DEFAULT_DIFFICULTY, DEFAULT_DIFFICULTY]) as SetupDifficulties,
  identityVisibility: DEFAULT_VISIBILITY,
});

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isHumanCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= MIN_HUMANS && v <= MAX_HUMANS;
const isTier = (v: unknown): v is Difficulty => typeof v === 'string' && (SETUP_DIFFICULTIES as readonly string[]).includes(v);
const isVisibility = (v: unknown): v is IdentityVisibility =>
  typeof v === 'string' && (SETUP_VISIBILITIES as readonly string[]).includes(v);

/**
 * Prefs from untrusted data (for example stored JSON). Never throws; every field that is missing or not allowed
 * (such as an unknown tier or a human count outside 1..4) falls back to its default on its own.
 */
export function sanitizeSetupPrefs(raw: unknown): SetupPrefs {
  const source = isRecord(raw) ? raw : {};
  const list: unknown = source.difficulties;
  const tiers = SEAT_IDS.map((_, i) => {
    const entry: unknown = Array.isArray(list) ? (list as unknown[])[i] : undefined;
    return isTier(entry) ? entry : DEFAULT_DIFFICULTY;
  }) as unknown as SetupDifficulties;
  return Object.freeze({
    ...timerOverrides(source),
    ...gameLimitOverrides(source),
    ...turnOrderOverride(source.turnOrder),
    ...scoringOverride(readSetupScoring(source.scoring)),
    humanCount: isHumanCount(source.humanCount) ? source.humanCount : DEFAULT_SETUP_PREFS.humanCount,
    difficulties: Object.freeze(tiers),
    identityVisibility: isVisibility(source.identityVisibility) ? source.identityVisibility : DEFAULT_VISIBILITY,
  });
}

export interface SetupProblem {
  readonly field: 'seedText' | 'humanCount' | 'difficulties' | 'identityVisibility' | 'placementSeconds' | 'predictionSeconds' | 'scoring' | 'turnOrder' | keyof typeof SETUP_LIMITS;
  /** Engine-style validation code for the field. */
  readonly code: ErrorCode;
  /** The AI seat of a `difficulties` problem. */
  readonly seat?: PlayerId;
}

export type SetupValidation =
  | { readonly ok: true; readonly value: SetupOptions }
  | { readonly ok: false; readonly problems: readonly SetupProblem[] };

/** The AI seats (those without a human) for `humanCount` humans. An invalid count gives no seats. */
export function aiSeatIds(humanCount: number): readonly PlayerId[] {
  return isHumanCount(humanCount) ? SEAT_IDS.slice(humanCount) : [];
}

/**
 * Checks `options` (any value) and returns a normalized, frozen `SetupOptions` or one problem per bad field. Only
 * the difficulties of AI seats are checked; the entries of human seats are not used and are normalized to the default
 * tier. The seed text must be a string; its content is not examined here.
 */
export function validateSetup(options: unknown): SetupValidation {
  if (!isRecord(options)) return { ok: false, problems: [{ field: 'humanCount', code: 'INVALID_CONFIG' }] };
  const problems: SetupProblem[] = [];
  if (typeof options.seedText !== 'string') problems.push({ field: 'seedText', code: 'INVALID_CONFIG' });
  const humans = options.humanCount;
  if (!isHumanCount(humans)) problems.push({ field: 'humanCount', code: 'INVALID_CONFIG' });
  const list: unknown = options.difficulties;
  if (!Array.isArray(list) || list.length !== SEAT_IDS.length) {
    problems.push({ field: 'difficulties', code: 'INVALID_CONFIG' });
  } else {
    // An invalid human count leaves no AI seat to name; the count problem is already reported.
    for (const seat of aiSeatIds(humans as number)) {
      if (!isTier((list as unknown[])[SEAT_IDS.indexOf(seat)])) problems.push({ field: 'difficulties', code: 'INVALID_CONFIG', seat });
    }
  }
  if (!isVisibility(options.identityVisibility)) problems.push({ field: 'identityVisibility', code: 'INVALID_CONFIG' });
  for (const field of ['placementSeconds', 'predictionSeconds'] as const) {
    if (options[field] !== undefined && !validTurnSeconds(options[field])) problems.push({ field, code: 'INVALID_CONFIG' });
  }
  for (const field of ['startingHandSize', 'completedCodeLimit'] as const) {
    if (options[field] !== undefined && !isGameLimit(options[field], SETUP_LIMITS[field])) {
      problems.push({ field, code: 'INVALID_CONFIG' });
    }
  }
  const turnOrder = options.turnOrder;
  if (turnOrder !== undefined && turnOrder !== 'RANDOM' && !isTurnOrder(turnOrder)) {
    problems.push({ field: 'turnOrder', code: 'INVALID_CONFIG' });
  }
  const scoring = readSetupScoring(options.scoring);
  if (options.scoring !== undefined && scoring === undefined) problems.push({ field: 'scoring', code: 'INVALID_SCORE_CONFIG' });
  if (problems.length > 0) return { ok: false, problems };
  const count = humans as number;
  const tiers = SEAT_IDS.map((_, i) => (i >= count ? (list as Difficulty[])[i] : DEFAULT_DIFFICULTY)) as unknown as SetupDifficulties;
  return {
    ok: true,
    value: Object.freeze({
      ...timerOverrides(options),
      ...gameLimitOverrides(options),
      ...turnOrderOverride(turnOrder),
      ...scoringOverride(scoring),
      seedText: options.seedText as string,
      humanCount: count,
      difficulties: Object.freeze(tiers),
      identityVisibility: options.identityVisibility as IdentityVisibility,
    }),
  };
}

/**
 * The four seats for validated `prefs` (call `validateSetup` first): P0..P(k-1) human, the rest AI with the chosen
 * tier. Names are the English literals of `defaultConfig`: `You` for a single human, `Player 1`.. for two or more,
 * `AI 1`.. numbered among the AI seats. For `DEFAULT_SETUP_PREFS` the result equals the seats of `defaultConfig()`.
 */
export function seatsFor(prefs: SetupPrefs): readonly [SeatConfig, SeatConfig, SeatConfig, SeatConfig] {
  const seats = SEAT_IDS.map((id, i): SeatConfig => {
    if (i < prefs.humanCount) {
      return Object.freeze({ id, kind: 'HUMAN', name: prefs.humanCount === 1 ? 'You' : `Player ${i + 1}` });
    }
    return Object.freeze({ id, kind: 'AI', difficulty: prefs.difficulties[i] as Difficulty, name: `AI ${i - prefs.humanCount + 1}` });
  });
  return Object.freeze(seats) as unknown as readonly [SeatConfig, SeatConfig, SeatConfig, SeatConfig];
}
