// Tiles, the wall and a small seeded random number generator.
//
// Every one of the 144 physical tiles has an id (0..143) and a kind (0..41):
//   0-8   Dots 1-9          (筒 / 餅)
//   9-17  Bamboo 1-9        (索 / 條)
//   18-26 Characters 1-9    (萬)
//   27-30 Winds: East, South, West, North
//   31-33 Dragons: Red (中), Green (發), White (白)
//   34-37 Flowers 1-4: Plum, Orchid, Chrysanthemum, Bamboo (bonus tiles)
//   38-41 Seasons 1-4: Spring, Summer, Autumn, Winter (bonus tiles)
// Kinds 0-33 come four times each (136 tiles); flowers and seasons once (8).

export type Kind = number;

export interface Tile {
  id: number;
  kind: Kind;
}

export type Suit = 'dots' | 'bamboo' | 'characters' | 'wind' | 'dragon' | 'flower' | 'season';

export const DOTS = 0;
export const BAMBOO = 9;
export const CHARACTERS = 18;
export const EAST = 27;
export const SOUTH = 28;
export const WEST = 29;
export const NORTH = 30;
export const RED = 31;
export const GREEN = 32;
export const WHITE = 33;
export const FLOWER = 34;
export const SEASON = 38;

/** Number of playing (non-bonus) kinds. */
export const PLAY_KINDS = 34;

export function suitOf(kind: Kind): Suit {
  if (kind < 9) return 'dots';
  if (kind < 18) return 'bamboo';
  if (kind < 27) return 'characters';
  if (kind < 31) return 'wind';
  if (kind < 34) return 'dragon';
  if (kind < 38) return 'flower';
  return 'season';
}

/** 1-9 for suited tiles, 1-4 for winds/flowers/seasons (E=1), 1-3 for dragons (Red=1). */
export function rankOf(kind: Kind): number {
  if (kind < 27) return (kind % 9) + 1;
  if (kind < 31) return kind - 27 + 1;
  if (kind < 34) return kind - 31 + 1;
  if (kind < 38) return kind - 34 + 1;
  return kind - 38 + 1;
}

export const isSuited = (k: Kind) => k < 27;
export const isHonor = (k: Kind) => k >= 27 && k < 34;
export const isWind = (k: Kind) => k >= 27 && k < 31;
export const isDragon = (k: Kind) => k >= 31 && k < 34;
export const isBonus = (k: Kind) => k >= 34;
export const isTerminal = (k: Kind) => k < 27 && (k % 9 === 0 || k % 9 === 8);
export const isTerminalOrHonor = (k: Kind) => isTerminal(k) || isHonor(k);
/** Suit index 0-2 for suited tiles, -1 otherwise. */
export const suitIndex = (k: Kind) => (k < 27 ? Math.floor(k / 9) : -1);

export const WIND_NAMES = ['East', 'South', 'West', 'North'] as const;
export const WIND_CHARS = ['東', '南', '西', '北'] as const;
const DRAGON_NAMES = ['Red Dragon', 'Green Dragon', 'White Dragon'];
const FLOWER_NAMES = ['Plum', 'Orchid', 'Chrysanthemum', 'Bamboo'];
const SEASON_NAMES = ['Spring', 'Summer', 'Autumn', 'Winter'];

export function tileName(kind: Kind): string {
  const r = rankOf(kind);
  switch (suitOf(kind)) {
    case 'dots':
      return `${r} Dots`;
    case 'bamboo':
      return `${r} Bamboo`;
    case 'characters':
      return `${r} Characters`;
    case 'wind':
      return `${WIND_NAMES[r - 1]} Wind`;
    case 'dragon':
      return DRAGON_NAMES[r - 1];
    case 'flower':
      return `${FLOWER_NAMES[r - 1]} (flower ${r})`;
    case 'season':
      return `${SEASON_NAMES[r - 1]} (season ${r})`;
  }
}

/** Short label such as "3D", "7B", "9C", "E", "Rd", "F2", "S4". */
export function shortName(kind: Kind): string {
  const r = rankOf(kind);
  switch (suitOf(kind)) {
    case 'dots':
      return `${r}D`;
    case 'bamboo':
      return `${r}B`;
    case 'characters':
      return `${r}C`;
    case 'wind':
      return 'ESWN'[r - 1];
    case 'dragon':
      return ['Rd', 'Gd', 'Wd'][r - 1];
    case 'flower':
      return `F${r}`;
    case 'season':
      return `S${r}`;
  }
}

/** Parses the short names used in tests and docs, e.g. "1D 2D 3D E E E Rd". */
export function parseKinds(text: string): Kind[] {
  return text
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((t) => {
      const m = /^([1-9])([DBC])$/.exec(t);
      if (m) return { D: DOTS, B: BAMBOO, C: CHARACTERS }[m[2] as 'D' | 'B' | 'C'] + Number(m[1]) - 1;
      const honors: Record<string, Kind> = { E: EAST, S: SOUTH, W: WEST, N: NORTH, Rd: RED, Gd: GREEN, Wd: WHITE };
      if (t in honors) return honors[t];
      const b = /^([FS])([1-4])$/.exec(t);
      if (b) return (b[1] === 'F' ? FLOWER : SEASON) + Number(b[2]) - 1;
      throw new Error(`Unknown tile "${t}"`);
    });
}

/** Sort order used for hands: suits, then winds, then dragons. */
export function compareKinds(a: Kind, b: Kind): number {
  return a - b;
}

export function sortTiles(tiles: Tile[]): Tile[] {
  return [...tiles].sort((a, b) => a.kind - b.kind || a.id - b.id);
}

/** All 144 tiles in a fixed order. */
export function fullSet(): Tile[] {
  const tiles: Tile[] = [];
  let id = 0;
  for (let kind = 0; kind < PLAY_KINDS; kind++) {
    for (let copy = 0; copy < 4; copy++) tiles.push({ id: id++, kind });
  }
  for (let kind = FLOWER; kind < SEASON + 4; kind++) tiles.push({ id: id++, kind });
  return tiles;
}

/** Counts of each playing kind (length 34). Bonus tiles are ignored. */
export function countKinds(kinds: Iterable<Kind>): number[] {
  const c = new Array<number>(PLAY_KINDS).fill(0);
  for (const k of kinds) if (k < PLAY_KINDS) c[k]++;
  return c;
}

// ---------------------------------------------------------------------------
// Random numbers. A seeded generator keeps games reproducible in tests.

export type Rng = () => number;

/** mulberry32: small, fast and good enough for shuffling tiles. */
export function makeRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomSeed(): number {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    return crypto.getRandomValues(new Uint32Array(1))[0];
  }
  return Math.floor(Math.random() * 2 ** 32);
}

export function shuffle<T>(items: T[], rng: Rng): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
