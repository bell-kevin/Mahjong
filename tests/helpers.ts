import { type HandState, newHand } from '../src/engine/game.ts';
import { DEFAULT_RULES, type Rules } from '../src/engine/rules.ts';
import { type Kind, type Tile, parseKinds, sortTiles } from '../src/engine/tiles.ts';
import { type WinContext } from '../src/engine/scoring.ts';

export const rules = (over: Partial<Rules> = {}): Rules => ({ ...DEFAULT_RULES, ...over });

let nextId = 1000;
export const tiles = (text: string): Tile[] => parseKinds(text).map((kind) => ({ id: nextId++, kind }));

/** A win context with sensible defaults: South seat, East round, one flower that is not the seat's. */
export function ctx(concealed: string, over: Partial<WinContext> = {}): WinContext {
  const kinds = parseKinds(concealed);
  return {
    concealed: kinds,
    melds: [],
    winningKind: kinds[kinds.length - 1],
    selfDrawn: false,
    seatWind: 1,
    roundWind: 0,
    flowers: parseKinds('F3'),
    ...over,
  };
}

export const names = (items: { name: string }[]) => items.map((i) => i.name).sort();

/**
 * A hand in progress with chosen concealed tiles for each seat and a chosen wall
 * (front of the wall is drawn first). Seat 0 deals unless `dealer` says otherwise.
 */
export function handWith(opts: {
  hands: string[];
  wall: string;
  turn?: number;
  dealer?: number;
  rules?: Partial<Rules>;
  justDrawn?: boolean;
}): HandState {
  const base = newHand(rules(opts.rules), opts.dealer ?? 0, 0, 1);
  const state: HandState = structuredClone(base);
  state.players.forEach((p, i) => {
    p.hand = sortTiles(tiles(opts.hands[i] ?? ''));
    p.melds = [];
    p.flowers = [];
    p.discards = [];
  });
  state.wall = tiles(opts.wall);
  state.turn = opts.turn ?? state.dealer;
  state.phase = 'turn';
  state.pending = null;
  state.noCallsYet = false;
  state.discardCount = 4;
  state.events = [];
  const p = state.players[state.turn];
  state.justDrawn = opts.justDrawn ? p.hand[p.hand.length - 1] : null;
  return state;
}

export const kindOf = (name: string): Kind => parseKinds(name)[0];
