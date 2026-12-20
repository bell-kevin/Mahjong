import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  decompositions,
  isCompleteShape,
  isSevenPairs,
  isThirteenOrphans,
  regularShanten,
  shanten,
  waitingKinds,
} from '../src/engine/hand.ts';
import { countKinds, fullSet, parseKinds, shortName } from '../src/engine/tiles.ts';

const c = (s: string) => countKinds(parseKinds(s));

test('the full set has 144 tiles: four of each suit and honor tile plus 8 bonus tiles', () => {
  const set = fullSet();
  assert.equal(set.length, 144);
  assert.equal(new Set(set.map((t) => t.id)).size, 144);
  const counts = countKinds(set.map((t) => t.kind));
  assert.ok(counts.every((n) => n === 4));
  assert.equal(set.filter((t) => t.kind >= 34).length, 8);
});

test('a standard hand splits into four sets and a pair', () => {
  const d = decompositions(c('1D 2D 3D 4B 5B 6B 7C 8C 9C E E E Rd Rd'), 4);
  assert.equal(d.length, 1);
  assert.equal(d[0].pair, parseKinds('Rd')[0]);
});

test('ambiguous hands give every reading', () => {
  // 111222333 can be three pungs or three chows.
  const d = decompositions(c('1D 1D 1D 2D 2D 2D 3D 3D 3D 5B 6B 7B N N'), 4);
  assert.equal(d.length, 2);
});

test('incomplete and wrong-sized hands are not complete', () => {
  assert.equal(isCompleteShape(parseKinds('1D 2D 3D 4B 5B 6B 7C 8C 9C E E E Rd Gd'), 0, false), false);
  assert.equal(isCompleteShape(parseKinds('1D 2D 3D E E'), 1, false), false);
  assert.equal(isCompleteShape(parseKinds('1D 2D 3D E E'), 3, false), true);
});

test('honors never form chows', () => {
  assert.equal(isCompleteShape(parseKinds('E S W 1D 2D 3D 4D 5D 6D 7D 8D 9D Rd Rd'), 0, false), false);
});

test('runs do not wrap from 9 to 1 or cross suits', () => {
  assert.equal(isCompleteShape(parseKinds('8D 9D 1B 2D 3D 4D 5D 6D 7D E E E N N'), 0, false), false);
});

test('thirteen orphans', () => {
  const k = parseKinds('1D 9D 1B 9B 1C 9C E S W N Rd Gd Wd Wd');
  assert.ok(isThirteenOrphans(countKinds(k)));
  assert.ok(isCompleteShape(k, 0, false));
  assert.deepEqual(waitingKinds(parseKinds('1D 9D 1B 9B 1C 9C E S W N Rd Gd Wd'), 0, false).length, 13);
});

test('seven pairs only counts when the rule is on, and needs seven different pairs', () => {
  const k = parseKinds('1D 1D 3D 3D 5B 5B 7B 7B 9C 9C E E Wd Wd');
  assert.ok(isSevenPairs(countKinds(k)));
  assert.equal(isCompleteShape(k, 0, false), false);
  assert.equal(isCompleteShape(k, 0, true), true);
  assert.equal(isSevenPairs(c('1D 1D 1D 1D 5B 5B 7B 7B 9C 9C E E Wd Wd')), false);
});

test('waits for a two-sided wait', () => {
  const waits = waitingKinds(parseKinds('2D 3D 4B 5B 6B 7C 8C 9C E E E Rd Rd'), 0, false).map(shortName);
  assert.deepEqual(waits, ['1D', '4D']);
});

test('nine gates waits on all nine tiles of its suit', () => {
  const waits = waitingKinds(parseKinds('1C 1C 1C 2C 3C 4C 5C 6C 7C 8C 9C 9C 9C'), 0, false);
  assert.equal(waits.length, 9);
});

test('shanten counts tiles away from ready', () => {
  assert.equal(regularShanten(c('1D 2D 3D 4B 5B 6B 7C 8C 9C E E E Rd Rd'), 4), -1);
  assert.equal(regularShanten(c('2D 3D 4B 5B 6B 7C 8C 9C E E E Rd Rd'), 4), 0);
  assert.equal(regularShanten(c('1D 2D 4B 5B 6B 7C 8C 9C E E E Rd Gd'), 4), 1);
  // Nothing connects at all: the worst a 13-tile hand can be.
  assert.equal(regularShanten(c('1D 4D 7D 1B 4B 7B 1C 4C 7C E S W N'), 4), 8);
  assert.equal(shanten(c('1D 9D 1B 9B 1C 9C E S W N Rd Gd Wd'), 0, false), 0);
  assert.equal(shanten(c('1D 9D 1B 9B 1C 9C E S W N Rd Gd 5D'), 0, false), 1);
});
