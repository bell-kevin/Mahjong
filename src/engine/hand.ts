// Breaking a hand into sets and a pair, special hands, waits and shanten
// (how many tiles a hand is away from being ready).

import { type Kind, PLAY_KINDS, countKinds, isHonor, isSuited, isTerminalOrHonor } from './tiles.ts';

export type SetType = 'chow' | 'pung' | 'kong';

/** A set inside a decomposition; `kind` is the lowest tile of a chow. */
export interface SetPart {
  type: SetType;
  kind: Kind;
}

export interface Decomposition {
  sets: SetPart[];
  pair: Kind;
}

export const THIRTEEN_ORPHAN_KINDS: Kind[] = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];

/**
 * Every way to split `counts` into `setsNeeded` sets (chows or pungs) plus
 * one pair. Returns an empty list when the tiles do not form a complete hand.
 */
export function decompositions(counts: number[], setsNeeded: number): Decomposition[] {
  const total = counts.reduce((a, b) => a + b, 0);
  if (total !== setsNeeded * 3 + 2) return [];
  const results: Decomposition[] = [];
  const c = [...counts];
  for (let p = 0; p < PLAY_KINDS; p++) {
    if (c[p] < 2) continue;
    c[p] -= 2;
    const sets: SetPart[] = [];
    extractSets(c, 0, sets, (found) => results.push({ sets: [...found], pair: p }));
    c[p] += 2;
  }
  return results;
}

function extractSets(c: number[], start: number, sets: SetPart[], done: (sets: SetPart[]) => void): void {
  let i = start;
  while (i < PLAY_KINDS && c[i] === 0) i++;
  if (i === PLAY_KINDS) {
    done(sets);
    return;
  }
  if (c[i] >= 3) {
    c[i] -= 3;
    sets.push({ type: 'pung', kind: i });
    extractSets(c, i, sets, done);
    sets.pop();
    c[i] += 3;
  }
  if (isSuited(i) && i % 9 <= 6 && c[i + 1] > 0 && c[i + 2] > 0) {
    c[i]--;
    c[i + 1]--;
    c[i + 2]--;
    sets.push({ type: 'chow', kind: i });
    extractSets(c, i, sets, done);
    sets.pop();
    c[i]++;
    c[i + 1]++;
    c[i + 2]++;
  }
}

export function isThirteenOrphans(counts: number[]): boolean {
  let pair = false;
  let total = 0;
  for (let k = 0; k < PLAY_KINDS; k++) {
    total += counts[k];
    if (counts[k] === 0) continue;
    if (!isTerminalOrHonor(k)) return false;
  }
  if (total !== 14) return false;
  for (const k of THIRTEEN_ORPHAN_KINDS) {
    if (counts[k] === 0) return false;
    if (counts[k] === 2) pair = true;
  }
  return pair;
}

/** Seven different pairs (four of a kind does not count as two pairs). */
export function isSevenPairs(counts: number[]): boolean {
  let pairs = 0;
  for (let k = 0; k < PLAY_KINDS; k++) {
    if (counts[k] === 2) pairs++;
    else if (counts[k] !== 0) return false;
  }
  return pairs === 7;
}

/** True if the concealed tiles (plus `meldCount` declared sets) make a winning shape. */
export function isCompleteShape(concealed: Kind[], meldCount: number, sevenPairs: boolean): boolean {
  const c = countKinds(concealed);
  const need = 4 - meldCount;
  if (decompositions(c, need).length > 0) return true;
  if (meldCount === 0 && isThirteenOrphans(c)) return true;
  if (meldCount === 0 && sevenPairs && isSevenPairs(c)) return true;
  return false;
}

/** Kinds that would complete the hand (shape only, ignores faan). */
export function waitingKinds(concealed: Kind[], meldCount: number, sevenPairs: boolean): Kind[] {
  const waits: Kind[] = [];
  const counts = countKinds(concealed);
  for (let k = 0; k < PLAY_KINDS; k++) {
    if (counts[k] >= 4) continue;
    if (isCompleteShape([...concealed, k], meldCount, sevenPairs)) waits.push(k);
  }
  return waits;
}

// ---------------------------------------------------------------------------
// Shanten: -1 means complete, 0 means ready (one tile away), 1 means two away, ...

/** Shanten for the usual "sets + pair" shape with `setsNeeded` sets still to make. */
export function regularShanten(counts: number[], setsNeeded: number): number {
  const c = [...counts];
  let best = 2 * setsNeeded; // no sets, no partial sets, no pair
  const search = (i: number, sets: number, partials: number, pair: number) => {
    while (i < PLAY_KINDS && c[i] === 0) i++;
    if (i >= PLAY_KINDS) {
      const usable = Math.min(partials, setsNeeded - sets);
      const s = 2 * setsNeeded - 2 * sets - usable - pair;
      if (s < best) best = s;
      return;
    }
    // Prune: even using every remaining tile perfectly cannot beat best.
    if (c[i] >= 3) {
      c[i] -= 3;
      search(i, sets + 1, partials, pair);
      c[i] += 3;
    }
    if (isSuited(i) && i % 9 <= 6 && c[i + 1] > 0 && c[i + 2] > 0) {
      c[i]--;
      c[i + 1]--;
      c[i + 2]--;
      search(i, sets + 1, partials, pair);
      c[i]++;
      c[i + 1]++;
      c[i + 2]++;
    }
    if (c[i] >= 2) {
      c[i] -= 2;
      if (pair === 0) search(i, sets, partials, 1);
      search(i, sets, partials + 1, pair);
      c[i] += 2;
    }
    if (isSuited(i) && i % 9 <= 7 && c[i + 1] > 0) {
      c[i]--;
      c[i + 1]--;
      search(i, sets, partials + 1, pair);
      c[i]++;
      c[i + 1]++;
    }
    if (isSuited(i) && i % 9 <= 6 && c[i + 2] > 0) {
      c[i]--;
      c[i + 2]--;
      search(i, sets, partials + 1, pair);
      c[i]++;
      c[i + 2]++;
    }
    // Leave this tile as an isolated tile.
    c[i]--;
    search(i, sets, partials, pair);
    c[i]++;
  };
  search(0, 0, 0, 0);
  return best;
}

export function thirteenOrphansShanten(counts: number[]): number {
  let distinct = 0;
  let pair = 0;
  for (const k of THIRTEEN_ORPHAN_KINDS) {
    if (counts[k] > 0) distinct++;
    if (counts[k] >= 2) pair = 1;
  }
  return 13 - distinct - pair;
}

export function sevenPairsShanten(counts: number[]): number {
  let pairs = 0;
  let kinds = 0;
  for (let k = 0; k < PLAY_KINDS; k++) {
    if (counts[k] >= 2) pairs++;
    if (counts[k] > 0) kinds++;
  }
  return 6 - pairs + Math.max(0, 7 - kinds);
}

/** Best shanten over every winning shape allowed. */
export function shanten(counts: number[], meldCount: number, sevenPairs: boolean): number {
  let s = regularShanten(counts, 4 - meldCount);
  if (meldCount === 0) {
    s = Math.min(s, thirteenOrphansShanten(counts));
    if (sevenPairs) s = Math.min(s, sevenPairsShanten(counts));
  }
  return s;
}

/** Kinds in a set part, e.g. a chow from 3 Dots gives [2, 3, 4]. */
export function setKinds(part: SetPart): Kind[] {
  if (part.type === 'chow') return [part.kind, part.kind + 1, part.kind + 2];
  if (part.type === 'kong') return [part.kind, part.kind, part.kind, part.kind];
  return [part.kind, part.kind, part.kind];
}

export { isHonor };
