// Computer opponents.
//
// The AI only uses what a real player can see: its own tiles, every discard,
// every exposed meld and every revealed flower. It works out how far its hand
// is from winning (shanten) along a few plans that reach the table's minimum
// faan: a plain hand with valuable pungs, a one-suit hand, or an all-pungs
// hand. It discards the tile that keeps it closest to a winning hand worth
// enough, prefers tiles that leave the most useful draws, and on Normal and
// Hard it plays safe when an opponent looks close to winning.

import {
  type ClaimOption,
  type HandState,
  type PlayerState,
  type Response,
  type TurnAction,
  awaitingResponse,
  seatWind,
  turnOptions,
} from './game.ts';
import { regularShanten, sevenPairsShanten, thirteenOrphansShanten } from './hand.ts';
import {
  type Kind,
  type Rng,
  EAST,
  FLOWER,
  PLAY_KINDS,
  SEASON,
  countKinds,
  isDragon,
  isHonor,
  isSuited,
  isTerminalOrHonor,
  suitIndex,
} from './tiles.ts';

export type Difficulty = 'easy' | 'normal' | 'hard';

interface MeldShape {
  type: 'chow' | 'pung' | 'kong';
  kind: Kind;
  concealed: boolean;
}

interface Outlook {
  seatWind: number;
  roundWind: number;
  minFaan: number;
  sevenPairs: boolean;
  flowers: Kind[];
}

function outlookFor(state: HandState, seat: number): Outlook {
  return {
    seatWind: seatWind(state, seat),
    roundWind: state.roundWind,
    minFaan: state.rules.minFaan,
    sevenPairs: state.rules.sevenPairs,
    flowers: state.players[seat].flowers.map((t) => t.kind),
  };
}

const isValueHonor = (k: Kind, o: Outlook) => isDragon(k) || k === EAST + o.seatWind || k === EAST + o.roundWind;
const valueOf = (k: Kind, o: Outlook) =>
  (isDragon(k) ? 1 : 0) + (k === EAST + o.seatWind ? 1 : 0) + (k === EAST + o.roundWind ? 1 : 0);

function flowerFaan(o: Outlook): number {
  if (o.flowers.length === 0) return 1;
  let f = 0;
  if (o.flowers.includes(FLOWER + o.seatWind)) f++;
  if (o.flowers.includes(SEASON + o.seatWind)) f++;
  return f;
}

/**
 * How far a hand is from a win worth the table minimum, lower is better.
 * Roughly "shanten plus the faan still missing", minimised over plans.
 */
export function planCost(counts: number[], melds: MeldShape[], o: Outlook): number {
  const need = 4 - melds.length;
  const open = melds.some((m) => !m.concealed);
  // Faan that is already certain or likely from honors.
  let honorFaan = 0;
  for (const m of melds) if (m.type !== 'chow') honorFaan += valueOf(m.kind, o);
  let honorPotential = 0;
  for (let k = 27; k < PLAY_KINDS; k++) {
    if (counts[k] >= 3) honorFaan += valueOf(k, o);
    else if (counts[k] === 2) honorPotential += valueOf(k, o) * 0.6;
  }
  const baseFaan = honorFaan + honorPotential + flowerFaan(o) + (open ? 0 : 1.1);
  const penalty = (faan: number) => Math.max(0, o.minFaan - faan) * 0.9;

  // Plain hand.
  let best = regularShanten(counts, need) + penalty(baseFaan + allChowBonus(counts, melds));

  // One suit (with or without honors).
  for (let s = 0; s < 3; s++) {
    if (melds.some((m) => !isHonor(m.kind) && suitIndex(m.kind) !== s)) continue;
    const filtered = counts.map((n, k) => (isHonor(k) || suitIndex(k) === s ? n : 0));
    const offSuit = counts.reduce((a, n, k) => a + (filtered[k] === n ? 0 : n), 0);
    if (offSuit > 5) continue; // too far to be worth chasing
    const honors = counts.slice(27).some((n) => n > 0) || melds.some((m) => isHonor(m.kind));
    const flushFaan = honors ? 3 : 7;
    const sh = regularShanten(filtered, need);
    best = Math.min(best, sh + penalty(baseFaan + flushFaan) + 0.15);
  }

  // All pungs.
  if (!melds.some((m) => m.type === 'chow')) {
    let pungs = 0;
    let pairs = 0;
    for (let k = 0; k < PLAY_KINDS; k++) {
      if (counts[k] >= 3) pungs++;
      else if (counts[k] === 2) pairs++;
    }
    pungs = Math.min(pungs, need);
    const left = need - pungs;
    const withPair = pairs > 0 ? 2 * left - Math.min(pairs - 1, left) - 1 : Infinity;
    const without = 2 * left - Math.min(pairs, left);
    const sh = Math.min(withPair, without);
    best = Math.min(best, sh + penalty(baseFaan + 3) + 0.25);
  }

  if (melds.length === 0) {
    best = Math.min(best, thirteenOrphansShanten(counts) + 0.5);
    if (o.sevenPairs) best = Math.min(best, sevenPairsShanten(counts) + penalty(4 + flowerFaan(o) + 1) + 0.3);
  }
  return best;
}

function allChowBonus(counts: number[], melds: MeldShape[]): number {
  // A hand with no pairs of honors and no pungs leans toward Common Hand (1 faan).
  if (melds.some((m) => m.type !== 'chow')) return 0;
  for (let k = 0; k < PLAY_KINDS; k++) if (counts[k] >= 3) return 0;
  return 0.5;
}

/** Copies of each kind this seat has not seen (4 minus everything visible to it). */
export function unseenCounts(state: HandState, seat: number): number[] {
  const seen = countKinds(state.players[seat].hand.map((t) => t.kind));
  for (const p of state.players) {
    for (const d of p.discards) if (!d.claimed && d.tile.kind < PLAY_KINDS) seen[d.tile.kind]++;
    for (const m of p.melds) {
      // Concealed kongs show their tiles in this game, like most HK tables showing two.
      for (const t of m.tiles) seen[t.kind]++;
    }
  }
  return seen.map((n) => Math.max(0, 4 - n));
}

function meldShapes(p: PlayerState): MeldShape[] {
  return p.melds.map((m) => ({ type: m.type, kind: m.kind, concealed: m.concealed }));
}

/** Number of unseen tiles that would lower the plan cost of a 13-tile hand. */
function usefulDraws(counts: number[], melds: MeldShape[], o: Outlook, unseen: number[], current: number): number {
  let total = 0;
  for (let k = 0; k < PLAY_KINDS; k++) {
    if (unseen[k] === 0) continue;
    counts[k]++;
    if (planCost(counts, melds, o) < current - 0.01) total += unseen[k];
    counts[k]--;
  }
  return total;
}

/** How likely an opponent is to win off `kind`: 0 (safe) .. 1 (dangerous). */
function danger(state: HandState, seat: number, kind: Kind, unseen: number[]): number {
  let worst = 0;
  for (let s = 0; s < 4; s++) {
    if (s === seat) continue;
    const p = state.players[s];
    const threat = threatLevel(state, s);
    if (threat === 0) continue;
    let d = 1;
    if (p.discards.some((e) => e.tile.kind === kind)) d *= 0.35; // they let it go before
    if (isHonor(kind)) d *= unseen[kind] <= 1 ? 0.15 : 0.6;
    else if (isTerminalOrHonor(kind)) d *= 0.75;
    if (unseen[kind] === 0) d *= 0.05;
    // A player chasing one suit wants that suit.
    const suits = new Set(p.melds.filter((m) => !isHonor(m.kind)).map((m) => suitIndex(m.kind)));
    if (p.melds.length >= 2 && suits.size === 1 && isSuited(kind)) {
      d *= suits.has(suitIndex(kind)) ? 1.6 : 0.4;
    }
    worst = Math.max(worst, Math.min(1, d) * threat);
  }
  return worst;
}

function threatLevel(state: HandState, seat: number): number {
  const p = state.players[seat];
  const open = p.melds.filter((m) => !m.concealed).length;
  const late = state.wall.length < 30;
  if (open >= 3) return 1;
  if (open === 2) return late ? 0.8 : 0.5;
  if (late && state.wall.length < 15) return 0.4;
  return 0;
}

/** Chooses what the player whose turn it is should do. */
export function chooseTurnAction(state: HandState, difficulty: Difficulty, rng: Rng): TurnAction {
  const seat = state.turn;
  const p = state.players[seat];
  const opts = turnOptions(state);
  if (opts.canTsumo) return { type: 'tsumo' };
  const o = outlookFor(state, seat);
  const melds = meldShapes(p);
  const counts = countKinds(p.hand.map((t) => t.kind));
  const unseen = unseenCounts(state, seat);

  // Kongs: take them when they do not slow the hand down.
  for (const kind of opts.concealedKongs) {
    const after = [...counts];
    after[kind] = 0;
    const withKong = [...melds, { type: 'kong' as const, kind, concealed: true }];
    if (bestDiscardCost(after, withKong, o) <= bestDiscardCost(counts, melds, o) + 0.01 || difficulty === 'easy') {
      return { type: 'concealedKong', kind };
    }
  }
  for (const kind of opts.addedKongs) {
    if (difficulty === 'easy' || danger(state, seat, kind, unseen) < 0.5) return { type: 'addedKong', kind };
  }

  const kinds = [...new Set(p.hand.map((t) => t.kind))];
  const scored = kinds.map((kind) => {
    counts[kind]--;
    const cost = planCost(counts, melds, o);
    counts[kind]++;
    return { kind, cost };
  });
  scored.sort((a, b) => a.cost - b.cost);
  const bestCost = scored[0].cost;

  let pick: Kind;
  if (difficulty === 'easy') {
    const near = scored.filter((s) => s.cost <= bestCost + (rng() < 0.15 ? 1 : 0.01));
    pick = near[Math.floor(rng() * near.length)].kind;
  } else if (difficulty === 'normal') {
    // Normal: the closest discard, a little defense, and the odd slip.
    const slip = rng() < 0.08 ? 1 : 0.01;
    const near = scored.filter((s) => s.cost <= bestCost + slip);
    near.sort((a, b) => danger(state, seat, a.kind, unseen) - danger(state, seat, b.kind, unseen) || rng() - 0.5);
    pick = rng() < 0.5 ? near[0].kind : near[Math.floor(rng() * near.length)].kind;
  } else {
    const window = 0.6;
    const candidates = scored.filter((s) => s.cost <= bestCost + window);
    const evaluated = candidates.map((s) => {
      counts[s.kind]--;
      const draws = usefulDraws(counts, melds, o, unseen, s.cost);
      counts[s.kind]++;
      const risk = danger(state, seat, s.kind, unseen);
      // Keep honors that could still pair up; drop lone ones that are dead.
      const keepValue = isValueHonor(s.kind, o) && counts[s.kind] >= 2 ? 0.4 : 0;
      const deadHonor = isHonor(s.kind) && unseen[s.kind] === 0 && counts[s.kind] === 1 ? -0.3 : 0;
      const defenseWeight = s.cost >= 2 ? 3 : 1.2;
      const value = -s.cost * 10 + draws * 0.25 - keepValue + -deadHonor - risk * defenseWeight * 4;
      return { kind: s.kind, value };
    });
    evaluated.sort((a, b) => b.value - a.value);
    pick = evaluated[0].kind;
  }
  // Discard the tile of that kind (any copy is the same).
  const tile = p.hand.filter((t) => t.kind === pick).at(-1)!;
  return { type: 'discard', tileId: tile.id };
}

/** Lowest plan cost reachable by discarding one tile from a hand of 14. */
function bestDiscardCost(counts: number[], melds: MeldShape[], o: Outlook): number {
  let best = Infinity;
  for (let k = 0; k < PLAY_KINDS; k++) {
    if (counts[k] === 0) continue;
    counts[k]--;
    best = Math.min(best, planCost(counts, melds, o));
    counts[k]++;
  }
  return best;
}

/** Chooses how `seat` answers a pending claim. */
export function chooseResponse(state: HandState, seat: number, difficulty: Difficulty, rng: Rng): Response {
  const pending = state.pending;
  if (!pending) return { type: 'pass' };
  const options = pending.options[seat];
  const ron = options.find((o) => o.type === 'ron');
  if (ron) return ron;
  const p = state.players[seat];
  const o = outlookFor(state, seat);
  const melds = meldShapes(p);
  const counts = countKinds(p.hand.map((t) => t.kind));
  const now = planCost(counts, melds, o);
  const kind = pending.tile.kind;

  let best: { option: ClaimOption; cost: number } | null = null;
  for (const option of options) {
    const after = [...counts];
    let meld: MeldShape;
    if (option.type === 'chow') {
      for (const k of [0, 1, 2].map((i) => option.chowKind! + i)) if (k !== kind) after[k]--;
      meld = { type: 'chow', kind: option.chowKind!, concealed: false };
    } else {
      after[kind] -= option.type === 'kong' ? 3 : 2;
      meld = { type: option.type === 'kong' ? 'kong' : 'pung', kind, concealed: false };
    }
    const withMeld = [...melds, meld];
    // After a pung or chow the player discards; after a kong they draw first.
    const cost = option.type === 'kong' ? planCost(after, withMeld, o) - 0.3 : bestDiscardCost(after, withMeld, o);
    if (!best || cost < best.cost) best = { option, cost };
  }
  if (!best) return { type: 'pass' };

  const valuable = isValueHonor(kind, o) && best.option.type !== 'chow';
  const gain = now - best.cost;
  // Claiming gives up the concealed bonus, so it needs a real gain.
  const threshold = difficulty === 'easy' ? 0.2 : best.option.type === 'chow' ? 0.9 : 0.6;
  if (valuable && gain > -1) return best.option;
  if (gain >= threshold) return best.option;
  if (difficulty === 'easy' && gain > -0.5 && rng() < 0.25) return best.option;
  return { type: 'pass' };
}

/** Convenience: the seats the AI must answer for, in order. */
export function aiSeatsToRespond(state: HandState, humanSeat: number): number[] {
  return awaitingResponse(state).filter((s) => s !== humanSeat);
}

/** Suggestion for the human: the discard the Hard AI would make. */
export function suggestDiscard(state: HandState, rng: Rng): number | null {
  if (state.phase !== 'turn') return null;
  const action = chooseTurnAction(state, 'hard', rng);
  return action.type === 'discard' ? action.tileId : null;
}
