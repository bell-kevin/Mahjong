// The table: three opponents, the four discard ponds around the centre, and
// the round information in the middle.

import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { type HandState, type Meld, type PlayerState, seatWind } from '../engine/game.ts';
import { type MatchState } from '../engine/match.ts';
import { WIND_CHARS, WIND_NAMES } from '../engine/tiles.ts';
import { NAMES, POSITIONS, fmtPoints } from './format.ts';
import { Tile } from './Tile.tsx';
import { type Callout, HUMAN } from './useGame.ts';

export function WindBadge({ wind, dealer, size = 'md' }: { wind: number; dealer: boolean; size?: 'sm' | 'md' }) {
  return (
    <span
      className={`wind-badge wind-${size} ${dealer ? 'wind-dealer' : ''}`}
      title={`${WIND_NAMES[wind]} seat${dealer ? ' (dealer)' : ''}`}
    >
      {WIND_CHARS[wind]}
    </span>
  );
}

export function MeldView({ meld, width, showIndex }: { meld: Meld; width: number; showIndex: boolean }) {
  // A concealed kong shows its two outer tiles face down.
  return (
    <span className="meld" title={`${meld.concealed ? 'Concealed ' : ''}${meld.type}`}>
      {meld.tiles.map((t, i) => (
        <Tile
          key={t.id}
          kind={t.kind}
          width={width}
          showIndex={showIndex}
          back={meld.concealed && (i === 0 || i === 3)}
          sideways={!meld.concealed && t.id === meld.claimedTileId}
        />
      ))}
    </span>
  );
}

export function MeldsAndFlowers({
  player,
  width,
  showIndex,
}: {
  player: PlayerState;
  width: number;
  showIndex: boolean;
}) {
  if (player.melds.length === 0 && player.flowers.length === 0) return null;
  return (
    <div className="melds">
      {player.melds.map((m, i) => (
        <MeldView key={i} meld={m} width={width} showIndex={showIndex} />
      ))}
      {player.flowers.length > 0 && (
        <span className="flowers" title="Flowers and seasons">
          {player.flowers.map((t) => (
            <Tile key={t.id} kind={t.kind} width={Math.round(width * 0.8)} showIndex={showIndex} />
          ))}
        </span>
      )}
    </div>
  );
}

function OpponentPanel({
  match,
  seat,
  tileW,
  showIndex,
  callout,
  backW,
}: {
  match: MatchState;
  seat: number;
  tileW: number;
  showIndex: boolean;
  callout: Callout | null;
  backW: number;
}) {
  const hand = match.hand;
  const p = hand.players[seat];
  const active = hand.phase !== 'ended' && hand.turn === seat;
  const revealed = hand.phase === 'ended';
  const wind = seatWind(hand, seat);
  return (
    <section className={`opponent pos-${POSITIONS[seat]} ${active ? 'is-active' : ''}`} aria-label={`${NAMES[seat]}`}>
      <header className="opp-head">
        <WindBadge wind={wind} dealer={hand.dealer === seat} size="sm" />
        <span className="opp-name">{NAMES[seat]}</span>
        <span className="opp-score">{fmtPoints(match.scores[seat])}</span>
        {active && <span className="thinking" aria-label="Thinking"><i /><i /><i /></span>}
      </header>
      <div className={`opp-hand ${revealed ? 'is-revealed' : ''}`}>
        {revealed
          ? p.hand.map((t) => <Tile key={t.id} kind={t.kind} width={tileW} showIndex={showIndex} />)
          : p.hand.map((t) => <Tile key={t.id} back width={backW} />)}
      </div>
      <MeldsAndFlowers player={p} width={tileW} showIndex={showIndex} />
      {callout && callout.seat === seat && (
        <div key={callout.key} className="callout">
          {callout.text}
        </div>
      )}
    </section>
  );
}

function lastDiscardId(state: HandState): number | null {
  for (let i = state.events.length - 1; i >= 0; i--) {
    const e = state.events[i];
    if (e.type === 'discard') return e.tile.id;
  }
  return null;
}

function Pond({ state, seat, width, showIndex }: { state: HandState; seat: number; width: number; showIndex: boolean }) {
  const p = state.players[seat];
  const lastDiscard = lastDiscardId(state);
  const tiles = p.discards.filter((d) => !d.claimed);
  return (
    <div className={`pond pond-${POSITIONS[seat]}`} role="group" aria-label={`${NAMES[seat]}'s discards`}>
      {tiles.map((d) => (
        <Tile
          key={d.tile.id}
          kind={d.tile.kind}
          width={width}
          showIndex={showIndex}
          className={d.tile.id === lastDiscard ? 'is-last-discard' : ''}
        />
      ))}
    </div>
  );
}

function CenterInfo({ match }: { match: MatchState }) {
  const hand = match.hand;
  const arrowSeat = hand.phase === 'ended' ? null : hand.turn;
  return (
    <div className="center-info" aria-live="polite">
      <div className="round-wind" title={`${WIND_NAMES[match.roundWind]} round`}>
        {WIND_CHARS[match.roundWind]}
      </div>
      <div className="round-text">
        <div>{WIND_NAMES[match.roundWind]} round</div>
        <div>Hand {match.handNumber}</div>
        <div className="wall-count" title="Tiles left in the wall">
          <b>{hand.wall.length}</b> left
        </div>
      </div>
      {arrowSeat !== null && <div className={`turn-arrow arrow-${POSITIONS[arrowSeat]}`} aria-hidden="true" />}
    </div>
  );
}

/** Columns in the ponds above and below the centre, and in the side ponds. */
const COLS = { wide: { tb: 7, side: 4 }, narrow: { tb: 6, side: 3 } };

/**
 * Picks a pond tile size that fits the space the centre of the table has,
 * shrinking as the ponds fill up so the table never overflows.
 */
function fitPondWidth(box: { w: number; h: number }, state: HandState, maxW: number, narrow: boolean): number {
  const { tb: TB_COLS, side: SIDE_COLS } = COLS[narrow ? 'narrow' : 'wide'];
  if (box.w === 0 || box.h === 0) return maxW;
  const n = (seat: number) => state.players[seat].discards.filter((d) => !d.claimed).length;
  const rows = (count: number, cols: number) => Math.max(2, Math.ceil(count / cols));
  const tb = rows(n(2), TB_COLS) + rows(n(HUMAN), TB_COLS);
  const side = Math.max(rows(n(1), SIDE_COLS), rows(n(3), SIDE_COLS), 3);
  const rowH = 1.34; // tile height per unit of width
  const gaps = 6 * 2 + 2 * (tb + side);
  const byHeight = (box.h - gaps) / (rowH * tb + Math.max(rowH * side, 4.2));
  // Side ponds flank the middle column, which is as wide as the top pond or the centre box.
  const byWidth = (box.w - 30) / (SIDE_COLS * 2 + Math.max(TB_COLS, 4.4) + 0.4);
  return Math.max(11, Math.min(maxW, Math.floor(Math.min(byHeight, byWidth))));
}

export function TableCenter({
  match,
  pondW: maxPondW,
  showIndex,
  narrow,
}: {
  match: MatchState;
  pondW: number;
  showIndex: boolean;
  narrow: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setBox((b) => (Math.abs(b.w - width) < 1 && Math.abs(b.h - height) < 1 ? b : { w: width, h: height }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const pondW = fitPondWidth(box, match.hand, maxPondW, narrow);
  const cols = COLS[narrow ? 'narrow' : 'wide'];
  return (
    <div className="table-center" ref={ref}>
      <div
        className="ponds"
        style={{ '--pond-w': `${pondW}px`, '--tb-cols': cols.tb, '--side-cols': cols.side } as CSSProperties}
      >
        {[2, 3, 1, HUMAN].map((seat) => (
          <Pond key={seat} state={match.hand} seat={seat} width={pondW} showIndex={showIndex} />
        ))}
        <CenterInfo match={match} />
      </div>
    </div>
  );
}

export function Opponents({
  match,
  tileW,
  showIndex,
  callout,
  backW,
}: {
  match: MatchState;
  tileW: number;
  showIndex: boolean;
  callout: Callout | null;
  backW: number;
}) {
  return (
    <>
      {[3, 2, 1].map((seat) => (
        <OpponentPanel
          key={seat}
          match={match}
          seat={seat}
          tileW={tileW}
          showIndex={showIndex}
          callout={callout}
          backW={backW}
        />
      ))}
    </>
  );
}
