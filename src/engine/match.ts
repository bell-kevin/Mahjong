// A match is a series of hands: the dealer keeps the deal after winning or a
// drawn hand, otherwise it passes to the right (the next seat). Once every
// seat has dealt, the prevailing wind moves on (East round, South round, ...).

import { type HandResult, type HandState, newHand } from './game.ts';
import { type Rules } from './rules.ts';
import { WIND_NAMES } from './tiles.ts';

export const STARTING_POINTS = 500;

export interface HandSummary {
  roundWind: number;
  dealer: number;
  result: HandResult;
}

export interface MatchState {
  rules: Rules;
  scores: number[];
  dealer: number;
  roundWind: number;
  /** How many times the current dealer has kept the deal in a row. */
  dealerStreak: number;
  handNumber: number;
  hand: HandState;
  history: HandSummary[];
  over: boolean;
}

export function newMatch(rules: Rules, seed: number): MatchState {
  return {
    rules,
    scores: [STARTING_POINTS, STARTING_POINTS, STARTING_POINTS, STARTING_POINTS],
    dealer: 0,
    roundWind: 0,
    dealerStreak: 0,
    handNumber: 1,
    hand: newHand(rules, 0, 0, seed),
    history: [],
    over: false,
  };
}

/** Rounds in a match: 1 for East only, 4 for a full game. */
export function roundCount(rules: Rules): number {
  return rules.length === 'east' ? 1 : 4;
}

/** Applies the finished hand's payments and deals the next hand (or ends the match). */
export function advanceMatch(match: MatchState, seed: number): MatchState {
  const result = match.hand.result;
  if (!result) throw new Error('Hand is not over');
  const scores = match.scores.map((s, i) => round2(s + result.payments[i]));
  const history = [...match.history, { roundWind: match.roundWind, dealer: match.dealer, result }];

  const dealerKeeps = result.type === 'draw' || result.winner === match.dealer;
  let dealer = match.dealer;
  let roundWind = match.roundWind;
  let dealerStreak = match.dealerStreak;
  if (dealerKeeps) {
    dealerStreak++;
  } else {
    dealer = (dealer + 1) % 4;
    dealerStreak = 0;
    if (dealer === 0) roundWind++;
  }
  const over = roundWind >= roundCount(match.rules);
  return {
    ...match,
    scores,
    history,
    dealer: over ? match.dealer : dealer,
    roundWind: over ? match.roundWind : roundWind,
    dealerStreak,
    handNumber: match.handNumber + (over ? 0 : 1),
    hand: over ? match.hand : newHand(match.rules, dealer, roundWind, seed),
    over,
  };
}

export function roundLabel(match: MatchState): string {
  return `${WIND_NAMES[match.roundWind]} round, hand ${match.dealer + 1}`;
}

function round2(n: number) {
  return Math.round(n * 100) / 100;
}
