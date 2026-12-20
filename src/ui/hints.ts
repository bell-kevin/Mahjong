// Help for the player: which tiles would complete the hand, and whether
// winning on them would reach the table's minimum faan.

import { evaluateWin, type HandState } from '../engine/game.ts';
import { waitingKinds } from '../engine/hand.ts';
import { type Kind } from '../engine/tiles.ts';

export interface Wait {
  kind: Kind;
  /** Faan if won on a discard (self-drawn adds 1), or null if below the shape. */
  faan: number | null;
  /** Enough faan to win on a discard. */
  enough: boolean;
  /** Enough faan only if self-drawn. */
  enoughSelfDrawn: boolean;
}

/**
 * Waits for `seat`, optionally after discarding `withoutTileId`.
 * Returns an empty list when the hand is not ready.
 */
export function waitsFor(state: HandState, seat: number, withoutTileId?: number): Wait[] {
  const p = state.players[seat];
  const hand = withoutTileId === undefined ? p.hand : p.hand.filter((t) => t.id !== withoutTileId);
  if (hand.length + p.melds.length * 3 !== 13) return [];
  const kinds = waitingKinds(
    hand.map((t) => t.kind),
    p.melds.length,
    state.rules.sevenPairs,
  );
  if (kinds.length === 0) return [];
  // Score each wait as if this were the hand, without the situational
  // bonuses of the current moment (the last tile, Heavenly Hand, ...).
  const probe: HandState = {
    ...state,
    phase: 'turn',
    discardCount: Math.max(state.discardCount, 5),
    noCallsYet: false,
    wall: state.wall.length > 0 ? state.wall : [{ id: -1, kind: 0 }],
    replacement: 0,
    pending: null,
    players: state.players.map((pl, i) => (i === seat ? { ...pl, hand } : pl)),
  };
  return kinds.map((kind) => {
    const tile = { id: -2, kind };
    const ron = evaluateWin(probe, seat, tile, { selfDrawn: false });
    const selfProbe: HandState = {
      ...probe,
      players: probe.players.map((pl, i) => (i === seat ? { ...pl, hand: [...hand, tile] } : pl)),
    };
    const tsumo = evaluateWin(selfProbe, seat, tile, { selfDrawn: true });
    const min = state.rules.minFaan;
    return {
      kind,
      faan: ron?.faan ?? null,
      enough: (ron?.faan ?? -1) >= min,
      enoughSelfDrawn: (tsumo?.faan ?? -1) >= min,
    };
  });
}
