import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chooseResponse, chooseTurnAction, type Difficulty } from '../src/engine/ai.ts';
import { applyTurnAction, awaitingResponse, handSize, respond, type HandState } from '../src/engine/game.ts';
import { advanceMatch, newMatch } from '../src/engine/match.ts';
import { makeRng } from '../src/engine/tiles.ts';
import { handWith, kindOf, rules } from './helpers.ts';

function playOut(state: HandState, levels: Difficulty[], seed: number): HandState {
  const rng = makeRng(seed);
  let h = state;
  let steps = 0;
  while (h.phase !== 'ended') {
    assert.ok(++steps < 1000, 'hand should finish');
    if (h.phase === 'turn') h = applyTurnAction(h, chooseTurnAction(h, levels[h.turn], rng));
    else {
      const seat = awaitingResponse(h)[0];
      h = respond(h, seat, chooseResponse(h, seat, levels[seat], rng));
    }
    for (const p of h.players) {
      const n = handSize(p);
      assert.ok(n === 13 || n === 14, `hand size ${n}`);
    }
  }
  return h;
}

test('AI players finish whole matches with consistent tiles and zero-sum scores', () => {
  const levels: Difficulty[] = ['easy', 'normal', 'hard', 'hard'];
  let wins = 0;
  for (let g = 0; g < 3; g++) {
    let m = newMatch(rules(), 100 + g);
    let hands = 0;
    while (!m.over && hands < 12) {
      const h = playOut(m.hand, levels, g * 31 + hands);
      const tilesLeft = h.wall.length + h.players.reduce((a, p) => a + p.hand.length + p.flowers.length + p.discards.filter((d) => !d.claimed).length + p.melds.reduce((b, md) => b + md.tiles.length, 0), 0);
      assert.equal(tilesLeft, 144, 'no tile is lost or duplicated');
      assert.equal(h.result!.payments.reduce((a, b) => a + b, 0), 0);
      const r = h.result!;
      if (r.type === 'win') {
        wins++;
        assert.ok(r.score.faan >= 3);
      }
      m = advanceMatch({ ...m, hand: h }, 999 + hands);
      hands++;
    }
    assert.equal(Math.round(m.scores.reduce((a, b) => a + b, 0)), 2000);
  }
  assert.ok(wins > 0, 'somebody should win now and then');
});

test('the AI always takes a win', () => {
  const s = handWith({
    hands: ['Rd 1D 2D 3D 4D 5D 6D 7D 8D 9D E S W N', '1C 2C 3C 4C 5C 6C 7C 8C 9C Rd Rd 5B 5B', '', ''],
    wall: '1D 2D 3D',
  });
  const t = s.players[0].hand.find((x) => x.kind === kindOf('Rd'))!;
  const after = applyTurnAction(s, { type: 'discard', tileId: t.id });
  assert.deepEqual(chooseResponse(after, 1, 'easy', makeRng(1)), { type: 'ron' });
});

test('the AI pungs a valuable dragon', () => {
  const s = handWith({
    hands: ['Gd 1D 2D 3D 4D 5D 6D 7D 8D 9D E S W N', '1C 2C 4C 5C 7C 8B 9B 3D 4D Gd Gd 6B 9D', '', ''],
    wall: '1D 2D 3D',
  });
  const t = s.players[0].hand.find((x) => x.kind === kindOf('Gd'))!;
  const after = applyTurnAction(s, { type: 'discard', tileId: t.id });
  assert.deepEqual(chooseResponse(after, 1, 'hard', makeRng(1)), { type: 'pung' });
});

test('the AI discards an isolated tile rather than break a set', () => {
  const s = handWith({
    hands: ['1D 2D 3D 4B 5B 6B 7C 8C 9C Rd Rd Rd 5D N', '', '', ''],
    wall: '1D',
  });
  const action = chooseTurnAction(s, 'hard', makeRng(3));
  assert.equal(action.type, 'discard');
  if (action.type === 'discard') {
    const kind = s.players[0].hand.find((t) => t.id === action.tileId)!.kind;
    assert.ok([kindOf('5D'), kindOf('N')].includes(kind));
  }
});
