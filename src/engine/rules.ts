// Table rules that players can change in Settings. The defaults follow
// Hong Kong Old Style mahjong as most Hong Kong tables play it.

export type PaymentRule = 'discarderPaysAll' | 'discarderPaysHalf';
export type PointTable = 'half' | 'full';
export type GameLength = 'east' | 'full';

export interface Rules {
  /** Fewest faan a hand needs to be allowed to win (3 is the usual Hong Kong minimum). */
  minFaan: number;
  /** Highest faan a hand can score; limit hands score this. */
  maxFaan: number;
  /** Allow Seven Pairs as a winning hand (4 faan). Not part of the old style, but common. */
  sevenPairs: boolean;
  /** Who pays when someone wins on a discard. */
  payment: PaymentRule;
  /** Faan-to-points table: "half spicy" (半辣) or "full spicy" (全辣, doubling). */
  pointTable: PointTable;
  /** East round only (at least 4 hands) or a full game of four rounds (at least 16 hands). */
  length: GameLength;
}

export const DEFAULT_RULES: Rules = {
  minFaan: 3,
  maxFaan: 13,
  sevenPairs: false,
  payment: 'discarderPaysAll',
  pointTable: 'half',
  length: 'east',
};

const HALF_SPICY = [1, 2, 4, 8, 16, 24, 32, 48, 64, 96, 128, 192, 256, 384];

/** Base points for a hand worth `faan`, before the self-drawn and payment rules. */
export function pointsForFaan(faan: number, table: PointTable): number {
  const f = Math.max(0, Math.min(13, Math.floor(faan)));
  return table === 'half' ? HALF_SPICY[f] : 2 ** f;
}
