// One hand of Hong Kong mahjong as a pure state machine.
//
// The UI and the AI never change a HandState directly: they ask for the legal
// actions and apply one, which returns a new state. That keeps every rule in
// one place and makes the engine easy to test.

import { isCompleteShape } from './hand.ts';
import { type Rules, pointsForFaan } from './rules.ts';
import { type HandScore, type DeclaredSet, scoreWin } from './scoring.ts';
import { type Kind, type Tile, fullSet, isBonus, isSuited, makeRng, shuffle, sortTiles } from './tiles.ts';

export type MeldType = 'chow' | 'pung' | 'kong';

export interface Meld {
  type: MeldType;
  /** Lowest kind for a chow, the kind for a pung or kong. */
  kind: Kind;
  tiles: Tile[];
  /** A kong declared from the hand stays concealed. */
  concealed: boolean;
  /** Seat the claimed tile came from, or null for a concealed kong. */
  from: number | null;
  /** Id of the tile taken from a discard (or added to a pung), shown sideways. */
  claimedTileId: number | null;
}

export interface DiscardEntry {
  tile: Tile;
  /** Someone took this discard for a meld or a win. */
  claimed: boolean;
}

export interface PlayerState {
  /** Concealed tiles, kept sorted. */
  hand: Tile[];
  melds: Meld[];
  flowers: Tile[];
  discards: DiscardEntry[];
}

export type ClaimType = 'ron' | 'kong' | 'pung' | 'chow';

export interface ClaimOption {
  type: ClaimType;
  /** For a chow: the lowest kind of the run. */
  chowKind?: Kind;
}

export type Response = { type: 'pass' } | ClaimOption;

export interface PendingClaim {
  /** "discard": players may claim a discard. "robKong": players may win on a tile added to a pung. */
  reason: 'discard' | 'robKong';
  tile: Tile;
  from: number;
  /** Options per seat (empty for seats that cannot claim). */
  options: ClaimOption[][];
  responses: (Response | null)[];
}

export type TurnAction =
  | { type: 'discard'; tileId: number }
  | { type: 'tsumo' }
  | { type: 'concealedKong'; kind: Kind }
  | { type: 'addedKong'; kind: Kind };

export interface WinResult {
  type: 'win';
  winner: number;
  /** The player who discarded the winning tile (or whose kong was robbed); null when self-drawn. */
  loser: number | null;
  selfDrawn: boolean;
  winningTile: Tile;
  score: HandScore;
  /** Base points from the faan table. */
  basePoints: number;
  /** Change in points for each seat; sums to zero. */
  payments: number[];
}

export interface DrawResult {
  type: 'draw';
  payments: number[];
}

export type HandResult = WinResult | DrawResult;

export type GameEvent =
  | { type: 'deal' }
  | { type: 'draw'; seat: number; replacement: boolean }
  | { type: 'flower'; seat: number; tile: Tile }
  | { type: 'discard'; seat: number; tile: Tile }
  | { type: 'claim'; seat: number; claim: MeldType; tile: Tile; from: number }
  | { type: 'concealedKong'; seat: number; kind: Kind }
  | { type: 'addedKong'; seat: number; kind: Kind }
  | { type: 'win'; seat: number; selfDrawn: boolean }
  | { type: 'exhausted' };

export type Phase = 'turn' | 'claim' | 'ended';

export interface HandState {
  rules: Rules;
  /** Remaining wall. Draws come from the front, replacement tiles from the back. */
  wall: Tile[];
  players: PlayerState[];
  dealer: number;
  /** 0 = East round ... 3 = North round. */
  roundWind: number;
  /** Seat whose turn it is (or who just discarded while a claim is pending). */
  turn: number;
  phase: Phase;
  /** The tile the current player just drew, if they drew this turn. */
  justDrawn: Tile | null;
  /** 0 normally, 1 if justDrawn replaced a kong or flower, 2+ after kongs in a row. */
  replacement: number;
  /** Kongs declared since this player's last discard, for "two kongs in a row". */
  kongChain: number;
  pending: PendingClaim | null;
  /** Nobody has claimed a tile or declared a kong yet (for Heavenly and Earthly hands). */
  noCallsYet: boolean;
  /** Number of discards made this hand. */
  discardCount: number;
  result: HandResult | null;
  events: GameEvent[];
}

/** Wind of a seat this hand: 0 = East (the dealer) ... 3 = North. */
export function seatWind(state: HandState, seat: number): number {
  return (seat - state.dealer + 4) % 4;
}

export function newHand(rules: Rules, dealer: number, roundWind: number, seed: number): HandState {
  const rng = makeRng(seed);
  const wall = shuffle(fullSet(), rng);
  const players: PlayerState[] = [0, 1, 2, 3].map(() => ({ hand: [], melds: [], flowers: [], discards: [] }));
  // Deal 13 tiles each, four at a time like a real table, then one more to the dealer.
  for (let round = 0; round < 3; round++) {
    for (let i = 0; i < 4; i++) {
      const seat = (dealer + i) % 4;
      players[seat].hand.push(...wall.splice(0, 4));
    }
  }
  for (let i = 0; i < 4; i++) players[(dealer + i) % 4].hand.push(wall.shift()!);
  // Track the dealer's extra tile before sorting the hand for display.
  const extra = wall.shift()!;
  players[dealer].hand.push(extra);

  const state: HandState = {
    rules,
    wall,
    players,
    dealer,
    roundWind,
    turn: dealer,
    phase: 'turn',
    justDrawn: extra,
    replacement: 0,
    kongChain: 0,
    pending: null,
    noCallsYet: true,
    discardCount: 0,
    result: null,
    events: [{ type: 'deal' }],
  };

  // Bonus tiles go face up and are replaced from the back of the wall,
  // starting with the dealer, until nobody holds one.
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < 4; i++) {
      const seat = (dealer + i) % 4;
      const p = players[seat];
      for (const t of p.hand.filter((t) => isBonus(t.kind))) {
        p.hand = p.hand.filter((x) => x.id !== t.id);
        p.flowers.push(t);
        state.events.push({ type: 'flower', seat, tile: t });
        const r = wall.pop()!;
        p.hand.push(r);
        if (t.id === state.justDrawn?.id) state.justDrawn = r;
        changed = true;
      }
    }
  }
  for (const p of players) p.hand = sortTiles(p.hand);
  return state;
}

function clone(state: HandState): HandState {
  return structuredClone(state);
}

const concealedKinds = (p: PlayerState) => p.hand.map((t) => t.kind);
const declared = (p: PlayerState): DeclaredSet[] => p.melds.map((m) => ({ type: m.type, kind: m.kind, concealed: m.concealed }));
const countOf = (p: PlayerState, kind: Kind) => p.hand.filter((t) => t.kind === kind).length;

/** Score the hand `seat` would have with `kind` as the winning tile, or null if it does not win. */
export function evaluateWin(
  state: HandState,
  seat: number,
  winning: Tile,
  opts: { selfDrawn: boolean; robbingKong?: boolean },
): HandScore | null {
  const p = state.players[seat];
  const concealed = opts.selfDrawn ? concealedKinds(p) : [...concealedKinds(p), winning.kind];
  if (!isCompleteShape(concealed, p.melds.length, state.rules.sevenPairs)) return null;
  const heavenly = opts.selfDrawn && seat === state.dealer && state.discardCount === 0 && state.noCallsYet;
  const earthly =
    !opts.selfDrawn &&
    !opts.robbingKong &&
    seat !== state.dealer &&
    state.discardCount === 1 &&
    state.noCallsYet &&
    state.pending?.from === state.dealer;
  return scoreWin(
    {
      concealed,
      melds: declared(p),
      winningKind: winning.kind,
      selfDrawn: opts.selfDrawn,
      seatWind: seatWind(state, seat),
      roundWind: state.roundWind,
      flowers: p.flowers.map((t) => t.kind),
      robbingKong: opts.robbingKong,
      lastTile: state.wall.length === 0,
      replacement: opts.selfDrawn ? state.replacement : 0,
      heavenly,
      earthly,
    },
    state.rules,
  );
}

/** A win is only allowed when it reaches the table minimum. */
function qualifies(score: HandScore | null, rules: Rules): score is HandScore {
  return score !== null && score.faan >= rules.minFaan;
}

// ---------------------------------------------------------------------------
// Legal actions

export interface TurnOptions {
  canTsumo: boolean;
  tsumoScore: HandScore | null;
  concealedKongs: Kind[];
  addedKongs: Kind[];
  /** Tile ids that may be discarded. */
  discards: number[];
}

export function turnOptions(state: HandState): TurnOptions {
  const none: TurnOptions = { canTsumo: false, tsumoScore: null, concealedKongs: [], addedKongs: [], discards: [] };
  if (state.phase !== 'turn') return none;
  const p = state.players[state.turn];
  let tsumoScore: HandScore | null = null;
  if (state.justDrawn) {
    const s = evaluateWin(state, state.turn, state.justDrawn, { selfDrawn: true });
    if (qualifies(s, state.rules)) tsumoScore = s;
  }
  const kongsAllowed = state.wall.length > 0;
  const concealedKongs: Kind[] = [];
  const addedKongs: Kind[] = [];
  if (kongsAllowed) {
    const seen = new Set<Kind>();
    for (const t of p.hand) {
      if (seen.has(t.kind)) continue;
      seen.add(t.kind);
      if (countOf(p, t.kind) === 4) concealedKongs.push(t.kind);
      if (p.melds.some((m) => m.type === 'pung' && m.kind === t.kind)) addedKongs.push(t.kind);
    }
  }
  return {
    canTsumo: tsumoScore !== null,
    tsumoScore,
    concealedKongs,
    addedKongs,
    discards: p.hand.map((t) => t.id),
  };
}

function claimOptionsFor(state: HandState, seat: number, tile: Tile, from: number): ClaimOption[] {
  const p = state.players[seat];
  const options: ClaimOption[] = [];
  if (qualifies(evaluateWin(state, seat, tile, { selfDrawn: false }), state.rules)) options.push({ type: 'ron' });
  // Melds need a replacement or a later draw, so they stop once the wall is empty.
  if (state.wall.length === 0) return options;
  const n = countOf(p, tile.kind);
  if (n >= 3) options.push({ type: 'kong' });
  if (n >= 2) options.push({ type: 'pung' });
  if (seat === (from + 1) % 4 && isSuited(tile.kind)) {
    const k = tile.kind;
    const r = k % 9;
    const has = (kind: Kind) => p.hand.some((t) => t.kind === kind);
    for (const start of [k - 2, k - 1, k]) {
      const sr = r - (k - start);
      if (sr < 0 || sr > 6) continue;
      const others = [start, start + 1, start + 2].filter((x) => x !== k);
      if (others.every(has)) options.push({ type: 'chow', chowKind: start });
    }
  }
  return options;
}

// ---------------------------------------------------------------------------
// Applying actions

export function applyTurnAction(prev: HandState, action: TurnAction): HandState {
  if (prev.phase !== 'turn') throw new Error('Not in a turn');
  const state = clone(prev);
  const seat = state.turn;
  const p = state.players[seat];
  const opts = turnOptions(prev);

  switch (action.type) {
    case 'tsumo': {
      if (!opts.tsumoScore || !state.justDrawn) throw new Error('Cannot win now');
      finishWin(state, seat, null, state.justDrawn, opts.tsumoScore);
      return state;
    }
    case 'discard': {
      const tile = p.hand.find((t) => t.id === action.tileId);
      if (!tile) throw new Error('Tile not in hand');
      p.hand = p.hand.filter((t) => t.id !== tile.id);
      p.discards.push({ tile, claimed: false });
      state.discardCount++;
      state.justDrawn = null;
      state.replacement = 0;
      state.kongChain = 0;
      state.events.push({ type: 'discard', seat, tile });
      // Pending is set first: Earthly Hand needs to know whose discard is open.
      state.pending = { reason: 'discard', tile, from: seat, options: [[], [], [], []], responses: [null, null, null, null] };
      const options = [0, 1, 2, 3].map((s) => (s === seat ? [] : claimOptionsFor(state, s, tile, seat)));
      state.pending.options = options;
      if (options.every((o) => o.length === 0)) {
        state.pending = null;
        nextDraw(state, (seat + 1) % 4);
      } else {
        state.phase = 'claim';
      }
      return state;
    }
    case 'concealedKong': {
      if (!opts.concealedKongs.includes(action.kind)) throw new Error('No concealed kong');
      const tiles = p.hand.filter((t) => t.kind === action.kind);
      p.hand = p.hand.filter((t) => t.kind !== action.kind);
      p.melds.push({ type: 'kong', kind: action.kind, tiles, concealed: true, from: null, claimedTileId: null });
      state.noCallsYet = false;
      state.events.push({ type: 'concealedKong', seat, kind: action.kind });
      state.kongChain++;
      drawTile(state, seat, true, state.kongChain);
      return state;
    }
    case 'addedKong': {
      if (!opts.addedKongs.includes(action.kind)) throw new Error('No added kong');
      const tile = p.hand.find((t) => t.kind === action.kind)!;
      // Other players may rob the kong by winning on this tile.
      const options = [0, 1, 2, 3].map((s) => {
        if (s === seat) return [];
        const score = evaluateWin(state, s, tile, { selfDrawn: false, robbingKong: true });
        return qualifies(score, state.rules) ? [{ type: 'ron' } as ClaimOption] : [];
      });
      state.events.push({ type: 'addedKong', seat, kind: action.kind });
      if (options.every((o) => o.length === 0)) {
        completeAddedKong(state, seat, tile);
      } else {
        state.pending = { reason: 'robKong', tile, from: seat, options, responses: options.map(() => null) };
        state.phase = 'claim';
      }
      return state;
    }
  }
}

function completeAddedKong(state: HandState, seat: number, tile: Tile) {
  const p = state.players[seat];
  p.hand = p.hand.filter((t) => t.id !== tile.id);
  const meld = p.melds.find((m) => m.type === 'pung' && m.kind === tile.kind)!;
  meld.type = 'kong';
  meld.tiles.push(tile);
  state.noCallsYet = false;
  state.kongChain++;
  drawTile(state, seat, true, state.kongChain);
}

/** Records one player's answer to a pending claim; resolves once everyone with options has answered. */
export function respond(prev: HandState, seat: number, response: Response): HandState {
  const pending = prev.pending;
  if (prev.phase !== 'claim' || !pending) throw new Error('No claim pending');
  if (pending.options[seat].length === 0) throw new Error('This seat cannot claim');
  if (response.type !== 'pass' && !pending.options[seat].some((o) => sameClaim(o, response))) {
    throw new Error('Illegal claim');
  }
  const state = clone(prev);
  state.pending!.responses[seat] = response;
  const waiting = state.pending!.options.some((o, s) => o.length > 0 && state.pending!.responses[s] === null);
  if (!waiting) resolveClaims(state);
  return state;
}

function sameClaim(a: ClaimOption, b: ClaimOption) {
  return a.type === b.type && (a.type !== 'chow' || a.chowKind === b.chowKind);
}

/** Seats that still have to answer the pending claim. */
export function awaitingResponse(state: HandState): number[] {
  if (state.phase !== 'claim' || !state.pending) return [];
  const p = state.pending;
  return [0, 1, 2, 3].filter((s) => p.options[s].length > 0 && p.responses[s] === null);
}

function resolveClaims(state: HandState) {
  const pending = state.pending!;
  const { tile, from } = pending;
  const order = [1, 2, 3].map((i) => (from + i) % 4);
  const responses = pending.responses;

  // A win beats everything. With several winners, the first in turn order
  // after the discarder takes it ("head bump", 截糊).
  const winner = order.find((s) => responses[s]?.type === 'ron');
  if (winner !== undefined) {
    const score = evaluateWin(state, winner, tile, {
      selfDrawn: false,
      robbingKong: pending.reason === 'robKong',
    })!;
    if (pending.reason === 'discard') markClaimed(state, from, tile);
    else {
      // The robbed tile leaves the kong player's hand.
      const kp = state.players[from];
      kp.hand = kp.hand.filter((t) => t.id !== tile.id);
    }
    state.pending = null;
    finishWin(state, winner, from, tile, score);
    return;
  }

  if (pending.reason === 'robKong') {
    state.pending = null;
    state.phase = 'turn';
    completeAddedKong(state, from, tile);
    return;
  }

  // Pung and kong beat chow. Only one player can hold a pair or triplet of
  // the discard, so there is never a tie.
  const melder =
    order.find((s) => responses[s]?.type === 'pung' || responses[s]?.type === 'kong') ??
    order.find((s) => responses[s]?.type === 'chow');
  state.pending = null;
  if (melder === undefined) {
    nextDraw(state, (from + 1) % 4);
    return;
  }
  const response = responses[melder] as ClaimOption;
  const p = state.players[melder];
  markClaimed(state, from, tile);
  state.noCallsYet = false;
  let used: Tile[];
  if (response.type === 'chow') {
    const kinds = [0, 1, 2].map((i) => response.chowKind! + i).filter((k) => k !== tile.kind);
    used = kinds.map((k) => p.hand.find((t) => t.kind === k)!);
  } else {
    const need = response.type === 'kong' ? 3 : 2;
    used = p.hand.filter((t) => t.kind === tile.kind).slice(0, need);
  }
  const usedIds = new Set(used.map((t) => t.id));
  p.hand = p.hand.filter((t) => !usedIds.has(t.id));
  const meldTiles = sortTiles([...used, tile]);
  p.melds.push({
    type: response.type as MeldType,
    kind: response.type === 'chow' ? response.chowKind! : tile.kind,
    tiles: meldTiles,
    concealed: false,
    from,
    claimedTileId: tile.id,
  });
  state.events.push({ type: 'claim', seat: melder, claim: response.type as MeldType, tile, from });
  state.turn = melder;
  state.phase = 'turn';
  state.justDrawn = null;
  state.replacement = 0;
  state.kongChain = 0;
  if (response.type === 'kong') {
    state.kongChain = 1;
    drawTile(state, melder, true, 1);
  }
}

function markClaimed(state: HandState, from: number, tile: Tile) {
  const d = state.players[from].discards;
  const entry = d.find((e) => e.tile.id === tile.id);
  if (entry) entry.claimed = true;
}

function nextDraw(state: HandState, seat: number) {
  state.turn = seat;
  state.kongChain = 0;
  drawTile(state, seat, false, 0);
}

/** Draws for `seat`, replacing bonus tiles from the back of the wall. Ends the hand if the wall runs out. */
function drawTile(state: HandState, seat: number, fromBack: boolean, replacement: number) {
  const p = state.players[seat];
  let rep = replacement;
  let back = fromBack;
  for (;;) {
    if (state.wall.length === 0) {
      exhaust(state);
      return;
    }
    const tile = back ? state.wall.pop()! : state.wall.shift()!;
    state.events.push({ type: 'draw', seat, replacement: back });
    if (isBonus(tile.kind)) {
      p.flowers.push(tile);
      state.events.push({ type: 'flower', seat, tile });
      back = true;
      rep = Math.max(rep, 1);
      continue;
    }
    p.hand = sortTiles([...p.hand, tile]);
    state.justDrawn = tile;
    state.replacement = rep;
    state.turn = seat;
    state.phase = 'turn';
    return;
  }
}

function exhaust(state: HandState) {
  state.phase = 'ended';
  state.justDrawn = null;
  state.pending = null;
  state.result = { type: 'draw', payments: [0, 0, 0, 0] };
  state.events.push({ type: 'exhausted' });
}

function finishWin(state: HandState, winner: number, loser: number | null, tile: Tile, score: HandScore) {
  const base = pointsForFaan(score.faan, state.rules.pointTable);
  const payments = [0, 0, 0, 0];
  if (loser === null) {
    // Self-drawn: everyone pays half, so the winner collects 1.5 times the table value.
    for (let s = 0; s < 4; s++) if (s !== winner) payments[s] -= base / 2;
  } else if (state.rules.payment === 'discarderPaysAll') {
    payments[loser] -= base;
  } else {
    payments[loser] -= base / 2;
    for (let s = 0; s < 4; s++) if (s !== winner && s !== loser) payments[s] -= base / 4;
  }
  payments[winner] = -payments.reduce((a, b) => a + b, 0);
  const p = state.players[winner];
  if (loser !== null) p.hand = sortTiles([...p.hand, tile]);
  state.phase = 'ended';
  state.pending = null;
  state.result = { type: 'win', winner, loser, selfDrawn: loser === null, winningTile: tile, score, basePoints: base, payments };
  state.events.push({ type: 'win', seat: winner, selfDrawn: loser === null });
}

/** Total tiles a player holds, counting each meld as three (a kong is still one set). */
export function handSize(p: PlayerState): number {
  return p.hand.length + p.melds.length * 3;
}
