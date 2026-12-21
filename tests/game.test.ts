import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyTurnAction,
  awaitingResponse,
  handSize,
  newHand,
  respond,
  turnOptions,
} from '../src/engine/game.ts';
import { advanceMatch, newMatch } from '../src/engine/match.ts';
import { fullSet, isBonus, makeRng, shuffle } from '../src/engine/tiles.ts';
import { handWith, kindOf, rules } from './helpers.ts';

const discardKind = (state: ReturnType<typeof handWith>, name: string) => {
  const t = state.players[state.turn].hand.find((x) => x.kind === kindOf(name))!;
  return applyTurnAction(state, { type: 'discard', tileId: t.id });
};

test('a new hand deals 13 tiles each and 14 to the dealer, with bonus tiles replaced', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const h = newHand(rules(), 2, 0, seed);
    h.players.forEach((p, i) => {
      assert.equal(p.hand.length, i === 2 ? 14 : 13);
      assert.ok(p.hand.every((t) => !isBonus(t.kind)));
    });
    const total = h.wall.length + h.players.reduce((a, p) => a + p.hand.length + p.flowers.length, 0);
    assert.equal(total, 144);
    assert.equal(h.turn, 2);
  }
});

test('the opening draw is the dealer’s extra tile or its replacement, regardless of sort order', () => {
  // Seed 2 deals a regular extra tile, seed 16 a flower with one replacement.
  for (const seed of [2, 16]) {
    const wall = shuffle(fullSet(), makeRng(seed));
    const extra = wall[4 * 13];
    const expected = isBonus(extra.kind) ? wall[wall.length - 1] : extra;
    const hand = newHand(rules(), 2, 0, seed);
    assert.deepEqual(hand.justDrawn, expected);
    assert.ok(hand.players[2].hand.some((tile) => tile.id === expected.id));
  }
});

test('a discard nobody wants passes the turn and the next player draws', () => {
  const s = handWith({
    hands: ['1D 2D 3D 4D 5D 6D 7D 8D 9D E E S W N', '1B 4B 7B 1C 4C 7C Rd Gd Wd 2B 5B 8B 2C', '3B 6B 9B 3C 6C 9C 2D 5D 8D 3D 6D 9D 5C', '4D 7D 1C 8C 2B 9B 3C 9C 6B 8B Rd 5B 6C'],
    wall: '7C 7C 7C',
  });
  const after = discardKind(s, 'N');
  assert.equal(after.phase, 'turn');
  assert.equal(after.turn, 1);
  assert.equal(after.players[1].hand.length, 14);
  assert.equal(after.justDrawn?.kind, kindOf('7C'));
});

test('only the next player may chow, and pung beats chow', () => {
  const s = handWith({
    hands: [
      '1D 1D 2D 3D 4D 5D 6D 7D 8D 9D E S W N',
      '4B 6B 1C 2C 3C 7C 8C 9C Rd Rd Gd Gd Wd', // can chow 5B
      '1C 2C 3C 7C 8C 9C 4D 5D 6D Rd Rd Gd Wd', // nothing
      '5B 5B 1C 2C 3C 7C 8C 9C 4D 5D 6D Gd Wd', // can pung 5B
    ],
    wall: '1D 2D 3D 4D',
  });
  // Give seat 0 a 5B to throw.
  s.players[0].hand[0] = { id: 9999, kind: kindOf('5B') };
  const after = applyTurnAction(s, { type: 'discard', tileId: 9999 });
  assert.equal(after.phase, 'claim');
  assert.deepEqual(after.pending!.options[1], [{ type: 'chow', chowKind: kindOf('4B') }]);
  assert.deepEqual(after.pending!.options[2], []);
  assert.deepEqual(after.pending!.options[3], [{ type: 'pung' }]);
  let st = respond(after, 1, { type: 'chow', chowKind: kindOf('4B') });
  assert.deepEqual(awaitingResponse(st), [3]);
  st = respond(st, 3, { type: 'pung' });
  assert.equal(st.turn, 3);
  assert.equal(st.players[3].melds[0].type, 'pung');
  assert.equal(st.players[1].melds.length, 0);
  assert.equal(st.players[0].discards[0].claimed, true);
  assert.equal(st.justDrawn, null, 'a player who pungs discards without drawing');
  assert.equal(handSize(st.players[3]), 14);
});

test('a chow uses the right tiles from the hand', () => {
  const s = handWith({
    hands: ['5B E E E S S S W W W N N N Rd', '3B 4B 6B 7B 1C 2C 3C 7C 8C 9C Gd Gd Wd', '', ''],
    wall: '1D 2D',
  });
  const after = discardKind(s, '5B');
  assert.equal(after.pending!.options[1].length, 3);
  const st = respond(after, 1, { type: 'chow', chowKind: kindOf('4B') });
  assert.deepEqual(st.players[1].melds[0].tiles.map((t) => t.kind), [kindOf('4B'), kindOf('5B'), kindOf('6B')]);
  assert.deepEqual(
    st.players[1].hand.filter((t) => t.kind < 18 && t.kind >= 9).map((t) => t.kind),
    [kindOf('3B'), kindOf('7B')],
  );
});

test('a win beats a pung, and with two winners the next in turn order wins (head bump)', () => {
  const winHand = '1C 2C 3C 4C 5C 6C 7C 8C 9C Rd Rd Rd 5B'; // waits on 5B: 7 + more
  const s = handWith({
    hands: ['5B 1D 2D 3D 4D 5D 6D 7D 8D 9D E S W N', '2D 2D 5B 5B 1C 2C 3C 7C 8C 9C E S W', winHand, winHand.replace(/C/g, 'D').replace('Rd', 'Gd').replace('Rd', 'Gd').replace('Rd', 'Gd')],
    wall: '1D 2D 3D',
    rules: { minFaan: 1 },
  });
  const after = discardKind(s, '5B');
  assert.deepEqual(after.pending!.options[1], [{ type: 'pung' }]);
  assert.ok(after.pending!.options[2].some((o) => o.type === 'ron'));
  assert.ok(after.pending!.options[3].some((o) => o.type === 'ron'));
  let st = respond(after, 1, { type: 'pung' });
  st = respond(st, 3, { type: 'ron' });
  st = respond(st, 2, { type: 'ron' });
  assert.equal(st.phase, 'ended');
  assert.equal(st.result!.type, 'win');
  const r = st.result!;
  if (r.type === 'win') {
    assert.equal(r.winner, 2);
    assert.equal(r.loser, 0);
  }
});

test('a hand below the minimum faan cannot win', () => {
  // All chows, open-ish: Common Hand + Fully Concealed = 2 faan, below 3.
  const s = handWith({
    hands: ['5B 1D 2D 3D 4D 5D 6D 7D 8D 9D E S W N', '1D 2D 3D 4C 5C 6C 7C 8C 9C 2C 3C 4C 5B', '', ''],
    wall: '1D 2D 3D',
  });
  s.players[1].flowers = [{ id: 5000, kind: kindOf('F3') }];
  const after = discardKind(s, '5B');
  assert.ok(!after.pending?.options[1].some((o) => o.type === 'ron'));
  const lower = handWith({
    hands: ['5B 1D 2D 3D 4D 5D 6D 7D 8D 9D E S W N', '1D 2D 3D 4C 5C 6C 7C 8C 9C 2C 3C 4C 5B', '', ''],
    wall: '1D 2D 3D',
    rules: { minFaan: 1 },
  });
  lower.players[1].flowers = [{ id: 5001, kind: kindOf('F3') }];
  assert.ok(discardKind(lower, '5B').pending!.options[1].some((o) => o.type === 'ron'));
});

test('payments: discarder pays all, or half with the rest shared; self-drawn is 1.5x', () => {
  const setup = (payment: 'discarderPaysAll' | 'discarderPaysHalf') =>
    handWith({
      hands: ['Rd 1D 2D 3D 4D 5D 6D 7D 8D 9D E S W N', '1C 2C 3C 4C 5C 6C 7C 8C 9C Rd Rd 5B 5B', '', ''],
      wall: '1D 2D 3D',
      rules: { payment },
    });
  // Seat 1 wins with a Red Dragon pung + mixed one suit... 1-9C + Rd pung + 5B pair is not one suit.
  // Score: Red Dragon 1 + Fully Concealed 1 + No Flowers 1 = 3.
  let st = discardKind(setup('discarderPaysAll'), 'Rd');
  st = respond(st, 1, { type: 'ron' });
  assert.equal(st.result!.type, 'win');
  assert.deepEqual(st.result!.payments, [-8, 8, 0, 0]);

  let half = discardKind(setup('discarderPaysHalf'), 'Rd');
  half = respond(half, 1, { type: 'ron' });
  assert.deepEqual(half.result!.payments, [-4, 8, -2, -2]);

  const self = handWith({
    hands: ['1C 2C 3C 4C 5C 6C 7C 8C 9C Rd Rd 5B 5B Rd', '', '', ''],
    wall: '1D',
    justDrawn: true,
  });
  self.justDrawn = self.players[0].hand.find((t) => t.kind === kindOf('Rd'))!;
  const opts = turnOptions(self);
  assert.ok(opts.canTsumo);
  const won = applyTurnAction(self, { type: 'tsumo' });
  // Red Dragon 1 + Concealed 1 + No Flowers 1 + Self-drawn 1 = 4 faan = 16; each pays 8.
  assert.deepEqual(won.result!.payments, [24, -8, -8, -8]);
});

test('concealed kong draws a replacement from the back of the wall', () => {
  const s = handWith({
    hands: ['E E E E 1D 2D 3D 4D 5D 6D 7D 8D 9D Rd', '', '', ''],
    wall: '1B 2B 3B 9C',
  });
  const opts = turnOptions(s);
  assert.deepEqual(opts.concealedKongs, [kindOf('E')]);
  const after = applyTurnAction(s, { type: 'concealedKong', kind: kindOf('E') });
  assert.equal(after.players[0].melds[0].concealed, true);
  assert.equal(after.justDrawn!.kind, kindOf('9C'));
  assert.equal(after.replacement, 1);
  assert.equal(handSize(after.players[0]), 14);
});

test('a drawn flower is set aside and replaced from the back', () => {
  const s = handWith({
    hands: ['1D 2D 3D 4D 5D 6D 7D 8D 9D E S W N Rd', '1B 4B 7B 1C 4C 7C Rd Gd Wd 2B 5B 8B 2C', '', ''],
    wall: 'F2 3C 4C 9C',
  });
  const after = discardKind(s, 'Rd');
  assert.equal(after.players[1].flowers[0].kind, kindOf('F2'));
  assert.equal(after.justDrawn!.kind, kindOf('9C'));
  assert.equal(after.replacement, 1);
});

test('robbing a kong: another player can win on the tile added to a pung', () => {
  const s = handWith({
    hands: ['5B 1D 2D 3D 4D 5D 6D 7D 8D 9D E S W', '1C 2C 3C 4C 5C 6C 7C 8C 9C Rd Rd Rd 5B', '', ''],
    wall: '1D 2D 3D',
  });
  s.players[0].melds.push({
    type: 'pung',
    kind: kindOf('5B'),
    tiles: [5101, 5102, 5103].map((id) => ({ id, kind: kindOf('5B') })),
    concealed: false,
    from: 3,
    claimedTileId: 5101,
  });
  s.players[0].hand.pop(); // keep 11 tiles + meld = 14
  const opts = turnOptions(s);
  assert.deepEqual(opts.addedKongs, [kindOf('5B')]);
  const after = applyTurnAction(s, { type: 'addedKong', kind: kindOf('5B') });
  assert.equal(after.phase, 'claim');
  assert.equal(after.pending!.reason, 'robKong');
  const won = respond(after, 1, { type: 'ron' });
  assert.equal(won.result!.type, 'win');
  const r = won.result!;
  if (r.type === 'win') {
    assert.ok(r.score.items.some((i) => i.name === 'Robbing a Kong'));
    assert.equal(r.loser, 0);
  }
  // If nobody robs, the kong completes and a replacement is drawn.
  const passed = respond(after, 1, { type: 'pass' });
  assert.equal(passed.players[0].melds[0].type, 'kong');
  assert.equal(passed.justDrawn!.kind, kindOf('3D'));
});

test('the hand is a draw when the wall runs out', () => {
  const s = handWith({
    hands: ['1D 2D 3D 4D 5D 6D 7D 8D 9D E S W N Rd', '1B 4B 7B 1C 4C 7C Rd Gd Wd 2B 5B 8B 2C', '', ''],
    wall: '',
  });
  const after = discardKind(s, 'N');
  assert.equal(after.phase, 'ended');
  assert.equal(after.result!.type, 'draw');
});

test('no melds can be claimed from the last discard, only a win', () => {
  const s = handWith({
    hands: ['5B 1D 2D 3D 4D 5D 6D 7D 8D 9D E S W N', '5B 5B 1C 2C 3C 7C 8C 9C 4D 5D 6D Gd Wd', '', ''],
    wall: '',
  });
  const after = discardKind(s, '5B');
  assert.equal(after.phase, 'ended');
});

test('match: the dealer keeps the deal on a win or draw, otherwise it passes; East round ends after four dealers', () => {
  let m = newMatch(rules(), 7);
  m = { ...m, hand: { ...m.hand, phase: 'ended', result: { type: 'draw', payments: [0, 0, 0, 0] } } };
  m = advanceMatch(m, 8);
  assert.equal(m.dealer, 0);
  assert.equal(m.dealerStreak, 1);
  for (let i = 1; i <= 4; i++) {
    m = {
      ...m,
      hand: {
        ...m.hand,
        phase: 'ended',
        result: {
          type: 'win',
          winner: (m.dealer + 1) % 4,
          loser: m.dealer,
          selfDrawn: false,
          winningTile: { id: 1, kind: 0 },
          score: { faan: 3, rawFaan: 3, items: [], limit: false, sets: [] },
          basePoints: 8,
          payments: [0, 0, 0, 0].map((_, s) => (s === m.dealer ? -8 : s === (m.dealer + 1) % 4 ? 8 : 0)),
        },
      },
    };
    m = advanceMatch(m, 9 + i);
  }
  assert.equal(m.over, true);
  assert.deepEqual(m.scores.reduce((a, b) => a + b, 0), 2000);
});
