// Faan (番) scoring for Hong Kong Old Style mahjong.
//
// Values follow the common Hong Kong table (see README for sources):
//   1 faan: self-drawn, fully concealed, common hand (all chows), mixed
//           orphans, each dragon pung, seat wind pung, prevailing wind pung,
//           no flowers, own flower, own season, robbing a kong, last tile,
//           win on a replacement tile
//   2 faan: all four flowers, all four seasons
//   3 faan: all pungs, mixed one suit, small three dragons (+ its two dragon pungs)
//   4 faan: seven pairs (optional rule)
//   5 faan: great three dragons (+ its three dragon pungs)
//   6 faan: small four winds
//   7 faan: all one suit
//   8 faan: win on a replacement tile after two kongs in a row
//  10 faan (limit): all honors, four concealed pungs, all terminals, nine gates
//  13 faan (limit): great four winds, all kongs, thirteen orphans,
//                   heavenly hand, earthly hand

import { type Decomposition, type SetPart, decompositions, isSevenPairs, isThirteenOrphans, setKinds } from './hand.ts';
import { type Rules } from './rules.ts';
import {
  type Kind,
  EAST,
  FLOWER,
  PLAY_KINDS,
  SEASON,
  countKinds,
  isDragon,
  isHonor,
  isTerminal,
  isTerminalOrHonor,
  isWind,
  suitIndex,
} from './tiles.ts';

export interface DeclaredSet {
  type: 'chow' | 'pung' | 'kong';
  kind: Kind;
  /** Only kongs can be declared concealed. */
  concealed: boolean;
}

export interface WinContext {
  /** Concealed tiles, including the winning tile. */
  concealed: Kind[];
  /** Sets already declared (exposed melds and concealed kongs). */
  melds: DeclaredSet[];
  winningKind: Kind;
  selfDrawn: boolean;
  /** 0 = East ... 3 = North. */
  seatWind: number;
  roundWind: number;
  /** Bonus tiles (flowers and seasons) the winner has. */
  flowers: Kind[];
  robbingKong?: boolean;
  /** Won with the last tile of the wall, or the discard after it. */
  lastTile?: boolean;
  /** 1 = winning tile was a replacement for a kong or bonus tile, 2 = after two kongs in a row. */
  replacement?: number;
  heavenly?: boolean;
  earthly?: boolean;
}

export interface ScoreItem {
  name: string;
  chinese: string;
  faan: number;
}

export interface HandScore {
  /** Faan after the table maximum is applied. */
  faan: number;
  /** Faan before the maximum. */
  rawFaan: number;
  items: ScoreItem[];
  limit: boolean;
  /** How the hand was read: the sets used for scoring (empty for special hands). */
  sets: { type: 'chow' | 'pung' | 'kong' | 'pair'; kind: Kind; concealed: boolean }[];
  special?: 'thirteenOrphans' | 'sevenPairs';
}

const item = (name: string, chinese: string, faan: number): ScoreItem => ({ name, chinese, faan });

/** Scores a complete hand, or returns null if the tiles do not make a winning hand. */
export function scoreWin(ctx: WinContext, rules: Rules): HandScore | null {
  const counts = countKinds(ctx.concealed);
  const candidates: HandScore[] = [];
  const setsNeeded = 4 - ctx.melds.length;

  for (const d of decompositions(counts, setsNeeded)) candidates.push(scoreRegular(ctx, d, rules));

  if (ctx.melds.length === 0 && isThirteenOrphans(counts)) {
    candidates.push(limitHand([item('Thirteen Orphans', '十三么', 13)], rules, [], 'thirteenOrphans', ctx));
  }
  if (ctx.melds.length === 0 && rules.sevenPairs && isSevenPairs(counts)) {
    candidates.push(scoreSevenPairs(ctx, counts, rules));
  }
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.faan - a.faan || b.rawFaan - a.rawFaan);
  return candidates[0];
}

function situationLimits(ctx: WinContext): ScoreItem[] {
  const out: ScoreItem[] = [];
  if (ctx.heavenly) out.push(item('Heavenly Hand', '天糊', 13));
  if (ctx.earthly) out.push(item('Earthly Hand', '地糊', 13));
  return out;
}

function limitHand(
  limits: ScoreItem[],
  rules: Rules,
  sets: HandScore['sets'],
  special: HandScore['special'],
  ctx: WinContext,
): HandScore {
  const all = [...limits, ...situationLimits(ctx)].sort((a, b) => b.faan - a.faan);
  const best = all[0];
  return {
    faan: Math.min(best.faan, rules.maxFaan),
    rawFaan: best.faan,
    items: [best],
    limit: true,
    sets,
    special,
  };
}

function finish(items: ScoreItem[], rules: Rules, sets: HandScore['sets'], special?: HandScore['special']): HandScore {
  const raw = items.reduce((s, i) => s + i.faan, 0);
  return { faan: Math.min(raw, rules.maxFaan), rawFaan: raw, items, limit: false, sets, special };
}

function flowerItems(ctx: WinContext): ScoreItem[] {
  const items: ScoreItem[] = [];
  if (ctx.flowers.length === 0) return [item('No Flowers', '無花', 1)];
  const flowers = ctx.flowers.filter((k) => k >= FLOWER && k < SEASON);
  const seasons = ctx.flowers.filter((k) => k >= SEASON);
  if (flowers.length === 4) items.push(item('All Four Flowers', '一台花', 2));
  else if (flowers.includes(FLOWER + ctx.seatWind)) items.push(item('Own Flower', '正花', 1));
  if (seasons.length === 4) items.push(item('All Four Seasons', '一台花', 2));
  else if (seasons.includes(SEASON + ctx.seatWind)) items.push(item('Own Season', '正花', 1));
  return items;
}

function situationItems(ctx: WinContext, concealedBonus: boolean): ScoreItem[] {
  const items: ScoreItem[] = [];
  if (ctx.selfDrawn) items.push(item('Self-Drawn', '自摸', 1));
  if (concealedBonus && ctx.melds.every((m) => m.concealed)) items.push(item('Fully Concealed', '門前清', 1));
  if (ctx.robbingKong) items.push(item('Robbing a Kong', '搶槓', 1));
  if (ctx.lastTile) items.push(item(ctx.selfDrawn ? 'Last Tile from the Wall' : 'Last Discard', ctx.selfDrawn ? '海底撈月' : '河底撈魚', 1));
  if (ctx.replacement && ctx.replacement >= 2) items.push(item('Win on Two Kongs in a Row', '槓上槓', 8));
  else if (ctx.replacement) items.push(item('Win on a Replacement Tile', '槓上開花', 1));
  return items;
}

function suitItems(kinds: Kind[]): ScoreItem[] {
  const suits = new Set(kinds.filter((k) => !isHonor(k)).map(suitIndex));
  const honors = kinds.some(isHonor);
  if (suits.size === 1 && honors) return [item('Mixed One Suit', '混一色', 3)];
  if (suits.size === 1 && !honors) return [item('All One Suit', '清一色', 7)];
  return [];
}

function scoreRegular(ctx: WinContext, d: Decomposition, rules: Rules): HandScore {
  // The winning tile on a discard turns a concealed pung into an exposed one,
  // unless it can be read as part of the pair or a chow instead.
  const concealedSets: (SetPart & { concealed: boolean })[] = d.sets.map((s) => ({ ...s, concealed: true }));
  if (!ctx.selfDrawn) {
    const inPairOrChow =
      d.pair === ctx.winningKind ||
      d.sets.some((s) => s.type === 'chow' && setKinds(s).includes(ctx.winningKind));
    if (!inPairOrChow) {
      const pung = concealedSets.find((s) => s.type === 'pung' && s.kind === ctx.winningKind);
      if (pung) pung.concealed = false;
    }
  }
  const sets = [
    ...ctx.melds.map((m) => ({ type: m.type, kind: m.kind, concealed: m.concealed })),
    ...concealedSets,
  ];
  const readSets: HandScore['sets'] = [...sets, { type: 'pair', kind: d.pair, concealed: true }];
  const allKinds = [...sets.flatMap((s) => setKinds(s)), d.pair, d.pair];

  const pungs = sets.filter((s) => s.type !== 'chow');
  const chows = sets.filter((s) => s.type === 'chow');
  const dragonPungs = pungs.filter((s) => isDragon(s.kind)).length;
  const windPungs = pungs.filter((s) => isWind(s.kind)).length;

  // Limit hands.
  const limits: ScoreItem[] = [];
  if (allKinds.every(isHonor)) limits.push(item('All Honors', '字一色', 10));
  if (allKinds.every(isTerminal)) limits.push(item('All Terminals', '清么九', 10));
  if (pungs.length === 4 && pungs.every((s) => s.concealed)) limits.push(item('Four Concealed Pungs', '坎坎糊', 10));
  if (ctx.melds.length === 0 && isNineGates(countKinds(ctx.concealed))) limits.push(item('Nine Gates', '九子連環', 10));
  if (windPungs === 4) limits.push(item('Great Four Winds', '大四喜', 13));
  if (pungs.filter((s) => s.type === 'kong').length === 4) limits.push(item('All Kongs', '十八羅漢', 13));
  if (limits.length > 0 || ctx.heavenly || ctx.earthly) return limitHand(limits, rules, readSets, undefined, ctx);

  const items: ScoreItem[] = [];
  if (chows.length === 4) items.push(item('Common Hand', '平糊', 1));
  if (pungs.length === 4) items.push(item('All Pungs', '對對糊', 3));
  items.push(...suitItems(allKinds));
  if (pungs.length === 4 && allKinds.every(isTerminalOrHonor)) items.push(item('Mixed Orphans', '混么九', 1));

  for (const s of pungs) {
    if (isDragon(s.kind)) items.push(item(DRAGON_PUNG_NAMES[s.kind - 31], DRAGON_PUNG_CHINESE[s.kind - 31], 1));
  }
  if (dragonPungs === 3) items.push(item('Great Three Dragons', '大三元', 5));
  else if (dragonPungs === 2 && isDragon(d.pair)) items.push(item('Small Three Dragons', '小三元', 3));

  for (const s of pungs) {
    if (!isWind(s.kind)) continue;
    const wind = s.kind - EAST;
    if (wind === ctx.seatWind) items.push(item('Seat Wind', '門風', 1));
    if (wind === ctx.roundWind) items.push(item('Prevailing Wind', '圈風', 1));
  }
  if (windPungs === 3 && isWind(d.pair)) items.push(item('Small Four Winds', '小四喜', 6));

  items.push(...flowerItems(ctx));
  items.push(...situationItems(ctx, true));
  return finish(items, rules, readSets);
}

function scoreSevenPairs(ctx: WinContext, counts: number[], rules: Rules): HandScore {
  const kinds: Kind[] = [];
  for (let k = 0; k < PLAY_KINDS; k++) if (counts[k]) kinds.push(k);
  const sets: HandScore['sets'] = kinds.map((k) => ({ type: 'pair', kind: k, concealed: true }));
  if (kinds.every(isHonor)) return limitHand([item('All Honors', '字一色', 10)], rules, sets, 'sevenPairs', ctx);
  if (ctx.heavenly || ctx.earthly) return limitHand([], rules, sets, 'sevenPairs', ctx);
  const items: ScoreItem[] = [item('Seven Pairs', '七對子', 4), ...suitItems(kinds)];
  items.push(...flowerItems(ctx));
  items.push(...situationItems(ctx, false));
  return finish(items, rules, sets, 'sevenPairs');
}

/** 1112345678999 of one suit plus any tile of that suit, fully concealed. */
function isNineGates(counts: number[]): boolean {
  for (let s = 0; s < 3; s++) {
    const base = s * 9;
    let total = 0;
    for (let k = 0; k < PLAY_KINDS; k++) if (k < base || k >= base + 9) total += counts[k];
    if (total > 0) continue;
    const c = counts.slice(base, base + 9);
    if (c[0] >= 3 && c[8] >= 3 && c.slice(1, 8).every((n) => n >= 1)) return true;
  }
  return false;
}

const DRAGON_PUNG_NAMES = ['Red Dragon Pung', 'Green Dragon Pung', 'White Dragon Pung'];
const DRAGON_PUNG_CHINESE = ['中', '發', '白'];
