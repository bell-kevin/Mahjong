import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreWin } from '../src/engine/scoring.ts';
import { pointsForFaan } from '../src/engine/rules.ts';
import { parseKinds } from '../src/engine/tiles.ts';
import { ctx, names, rules } from './helpers.ts';

const R = rules();
const k = (s: string) => parseKinds(s)[0];

test('not a winning hand scores null', () => {
  assert.equal(scoreWin(ctx('1D 2D 3D 4B 5B 6B 7C 8C 9C E E E Rd Gd'), R), null);
});

test('common hand: all chows, won on a discard, concealed', () => {
  const s = scoreWin(ctx('1D 2D 3D 4B 5B 6B 7C 8C 9C 2C 3C 4C 5D 5D'), R)!;
  assert.deepEqual(names(s.items), ['Common Hand', 'Fully Concealed']);
  assert.equal(s.faan, 2);
});

test('self-drawn adds 1 and no flowers adds 1', () => {
  const s = scoreWin(ctx('1D 2D 3D 4B 5B 6B 7C 8C 9C 2C 3C 4C 5D 5D', { selfDrawn: true, flowers: [] }), R)!;
  assert.deepEqual(names(s.items), ['Common Hand', 'Fully Concealed', 'No Flowers', 'Self-Drawn']);
  assert.equal(s.faan, 4);
});

test('own flower and own season score; all four flowers score 2 instead', () => {
  const south = scoreWin(ctx('1D 2D 3D 4B 5B 6B 7C 8C 9C 2C 3C 4C 5D 5D', { flowers: parseKinds('F2 S2 S3') }), R)!;
  assert.ok(names(south.items).includes('Own Flower'));
  assert.ok(names(south.items).includes('Own Season'));
  const all = scoreWin(ctx('1D 2D 3D 4B 5B 6B 7C 8C 9C 2C 3C 4C 5D 5D', { flowers: parseKinds('F1 F2 F3 F4') }), R)!;
  assert.ok(names(all.items).includes('All Four Flowers'));
  assert.ok(!names(all.items).includes('Own Flower'));
});

test('dragon and wind pungs: seat wind and prevailing wind each count', () => {
  // South seat in the South round: a South pung is worth 2.
  const s = scoreWin(
    ctx('1D 2D 3D 4B 5B 6B 2C 3C 4C S S S Rd Rd', { roundWind: 1, melds: [], winningKind: k('1D') }),
    R,
  )!;
  assert.ok(names(s.items).includes('Seat Wind'));
  assert.ok(names(s.items).includes('Prevailing Wind'));
  const d = scoreWin(ctx('1D 2D 3D 4B 5B 6B 2C 3C 4C Gd Gd Gd N N', { winningKind: k('1D') }), R)!;
  assert.ok(names(d.items).includes('Green Dragon Pung'));
});

test('a non-seat, non-prevailing wind pung is worth nothing', () => {
  const s = scoreWin(ctx('1D 2D 3D 4B 5B 6B 2C 3C 4C N N N Rd Rd', { winningKind: k('1D') }), R)!;
  assert.deepEqual(names(s.items), ['Fully Concealed']);
});

test('mixed one suit and all one suit', () => {
  const mixed = scoreWin(ctx('1B 2B 3B 4B 5B 6B 7B 8B 9B E E E Wd Wd', { winningKind: k('9B') }), R)!;
  assert.ok(names(mixed.items).includes('Mixed One Suit'));
  const pure = scoreWin(ctx('1B 2B 3B 4B 5B 6B 7B 8B 9B 2B 3B 4B 6B 6B', { winningKind: k('9B') }), R)!;
  assert.ok(names(pure.items).includes('All One Suit'));
  assert.ok(names(pure.items).includes('Common Hand'));
  assert.equal(pure.faan, 7 + 1 + 1);
});

test('all pungs with exposed melds', () => {
  const s = scoreWin(
    ctx('5C 5C 5C 8D 8D', {
      winningKind: k('5C'),
      melds: [
        { type: 'pung', kind: k('2D'), concealed: false },
        { type: 'pung', kind: k('7B'), concealed: false },
        { type: 'kong', kind: k('9C'), concealed: false },
      ],
    }),
    R,
  )!;
  assert.deepEqual(names(s.items), ['All Pungs']);
  assert.equal(s.faan, 3);
});

test('mixed orphans comes with all pungs', () => {
  const s = scoreWin(
    ctx('1D 1D 1D 9C 9C', {
      winningKind: k('9C'),
      melds: [
        { type: 'pung', kind: k('9B'), concealed: false },
        { type: 'pung', kind: k('N'), concealed: false },
        { type: 'pung', kind: k('E'), concealed: false },
      ],
    }),
    R,
  )!;
  assert.ok(names(s.items).includes('Mixed Orphans'));
  assert.ok(names(s.items).includes('All Pungs'));
});

test('small and great three dragons', () => {
  const small = scoreWin(ctx('Rd Rd Rd Gd Gd Gd Wd Wd 1D 2D 3D 4D 5D 6D', { winningKind: k('1D') }), R)!;
  assert.ok(names(small.items).includes('Small Three Dragons'));
  // 3 for the pattern plus 1 for each dragon pung = 5 from the dragons.
  const dragonFaan = small.items.filter((i) => /Dragon/.test(i.name)).reduce((a, i) => a + i.faan, 0);
  assert.equal(dragonFaan, 5);
  const great = scoreWin(ctx('Rd Rd Rd Gd Gd Gd Wd Wd Wd 1D 2D 3D 4D 4D', { winningKind: k('1D') }), R)!;
  const greatFaan = great.items.filter((i) => /Dragon/.test(i.name)).reduce((a, i) => a + i.faan, 0);
  assert.equal(greatFaan, 8);
});

test('small four winds', () => {
  const s = scoreWin(ctx('E E E S S S W W W N N 1D 2D 3D', { winningKind: k('1D') }), R)!;
  assert.ok(names(s.items).includes('Small Four Winds'));
});

test('limit hands score the limit and nothing else', () => {
  const winds = scoreWin(ctx('E E E S S S W W W N N N 5D 5D', { winningKind: k('5D') }), R)!;
  assert.ok(winds.limit);
  assert.deepEqual(names(winds.items), ['Great Four Winds']);
  assert.equal(winds.faan, 13);

  const honors = scoreWin(ctx('E E E S S S Rd Rd Rd Gd Gd Gd Wd Wd', { winningKind: k('Wd') }), R)!;
  assert.deepEqual(names(honors.items), ['All Honors']);
  assert.equal(honors.faan, 10);

  const orphans = scoreWin(ctx('1D 1D 1D 9D 9D 9D 1B 1B 1B 9C 9C 9C 1C 1C', { winningKind: k('1C') }), R)!;
  assert.deepEqual(names(orphans.items), ['All Terminals']);

  const thirteen = scoreWin(ctx('1D 9D 1B 9B 1C 9C E S W N Rd Gd Wd Wd'), R)!;
  assert.deepEqual(names(thirteen.items), ['Thirteen Orphans']);
  assert.equal(thirteen.faan, 13);

  const gates = scoreWin(ctx('1C 1C 1C 2C 3C 4C 5C 5C 6C 7C 8C 9C 9C 9C', { winningKind: k('5C'), selfDrawn: true }), R)!;
  assert.deepEqual(names(gates.items), ['Nine Gates']);
});

test('four concealed pungs needs every pung concealed', () => {
  const selfDrawn = scoreWin(
    ctx('2D 2D 2D 5B 5B 5B 7C 7C 7C Rd Rd Rd N N', { winningKind: k('7C'), selfDrawn: true }),
    R,
  )!;
  assert.deepEqual(names(selfDrawn.items), ['Four Concealed Pungs']);
  // Winning on a discard that completes a pung makes that pung exposed.
  const onPung = scoreWin(ctx('2D 2D 2D 5B 5B 5B 7C 7C 7C Rd Rd Rd N N', { winningKind: k('7C') }), R)!;
  assert.equal(onPung.limit, false);
  assert.ok(names(onPung.items).includes('All Pungs'));
  // Winning on a discard that completes the pair keeps all four concealed.
  const onPair = scoreWin(ctx('2D 2D 2D 5B 5B 5B 7C 7C 7C Rd Rd Rd N N', { winningKind: k('N') }), R)!;
  assert.deepEqual(names(onPair.items), ['Four Concealed Pungs']);
});

test('the reading with the most faan wins', () => {
  // 111 222 333 as pungs (all pungs, 3) beats chows when the rest are pungs too.
  const s = scoreWin(ctx('1D 1D 1D 2D 2D 2D 3D 3D 3D Gd Gd Gd 9D 9D', { winningKind: k('9D'), selfDrawn: true }), R)!;
  assert.equal(s.limit, true); // four concealed pungs beats everything
  const open = scoreWin(
    ctx('1D 1D 1D 2D 2D 2D 3D 3D 3D 9D 9D', {
      winningKind: k('9D'),
      melds: [{ type: 'pung', kind: k('5D'), concealed: false }],
    }),
    R,
  )!;
  assert.ok(names(open.items).includes('All Pungs'));
  assert.ok(names(open.items).includes('All One Suit'));
});

test('situation bonuses: robbing a kong, last tile, replacement tiles', () => {
  const base = '1D 2D 3D 4B 5B 6B 7C 8C 9C 2C 3C 4C 5D 5D';
  assert.ok(names(scoreWin(ctx(base, { robbingKong: true }), R)!.items).includes('Robbing a Kong'));
  assert.ok(names(scoreWin(ctx(base, { lastTile: true }), R)!.items).includes('Last Discard'));
  assert.ok(names(scoreWin(ctx(base, { lastTile: true, selfDrawn: true }), R)!.items).includes('Last Tile from the Wall'));
  const one = scoreWin(ctx(base, { selfDrawn: true, replacement: 1 }), R)!;
  assert.ok(names(one.items).includes('Win on a Replacement Tile'));
  const two = scoreWin(ctx(base, { selfDrawn: true, replacement: 2 }), R)!;
  assert.ok(names(two.items).includes('Win on Two Kongs in a Row'));
});

test('heavenly and earthly hands are limits', () => {
  const base = '1D 2D 3D 4B 5B 6B 7C 8C 9C 2C 3C 4C 5D 5D';
  assert.equal(scoreWin(ctx(base, { heavenly: true, selfDrawn: true }), R)!.faan, 13);
  assert.deepEqual(names(scoreWin(ctx(base, { earthly: true }), R)!.items), ['Earthly Hand']);
});

test('seven pairs scores 4 when allowed and gets no concealed bonus', () => {
  const s = scoreWin(ctx('1D 1D 3D 3D 5B 5B 7B 7B 9C 9C E E Wd Wd'), rules({ sevenPairs: true }))!;
  assert.deepEqual(names(s.items), ['Seven Pairs']);
  assert.equal(s.faan, 4);
  assert.equal(scoreWin(ctx('1D 1D 3D 3D 5B 5B 7B 7B 9C 9C E E Wd Wd'), R), null);
});

test('the table maximum caps the score', () => {
  const s = scoreWin(ctx('E E E S S S W W W N N N 5D 5D', { winningKind: k('5D') }), rules({ maxFaan: 10 }))!;
  assert.equal(s.faan, 10);
  assert.equal(s.rawFaan, 13);
});

test('points tables', () => {
  assert.deepEqual([0, 3, 4, 5, 6, 7, 10, 13].map((f) => pointsForFaan(f, 'half')), [1, 8, 16, 24, 32, 48, 128, 384]);
  assert.deepEqual([0, 3, 5, 13].map((f) => pointsForFaan(f, 'full')), [1, 8, 32, 8192]);
});
