// Your side of the table: your melds and flowers, the action bar and your hand.

import { type ReactNode, type Ref, useMemo } from 'react';
import { type ClaimOption, type Response, type TurnAction, seatWind, turnOptions } from '../engine/game.ts';
import { type MatchState } from '../engine/match.ts';
import { type Rng, tileName } from '../engine/tiles.ts';
import { suggestDiscard } from '../engine/ai.ts';
import { waitsFor } from './hints.ts';
import { NAMES, fmtPoints } from './format.ts';
import { MeldsAndFlowers, WindBadge } from './Table.tsx';
import { Tile } from './Tile.tsx';
import { type Callout, type Settings, HUMAN } from './useGame.ts';

interface Props {
  tilesRef: Ref<HTMLDivElement>;
  match: MatchState;
  settings: Settings;
  selected: number | null;
  setSelected: (id: number | null) => void;
  act: (a: TurnAction) => void;
  respond: (r: Response) => void;
  tileW: number;
  meldW: number;
  rng: Rng;
  callout: Callout | null;
  narrow: boolean;
  twoRows: boolean;
}

function claimLabel(o: ClaimOption): string {
  switch (o.type) {
    case 'ron':
      return 'Mahjong!';
    case 'kong':
      return 'Kong';
    case 'pung':
      return 'Pung';
    case 'chow':
      return 'Chow';
  }
}

export function MyArea({ tilesRef, match, settings, selected, setSelected, act, respond, tileW, meldW, rng, callout, narrow, twoRows }: Props) {
  const hand = match.hand;
  const me = hand.players[HUMAN];
  const myTurn = hand.phase === 'turn' && hand.turn === HUMAN;
  const opts = useMemo(() => (myTurn ? turnOptions(hand) : null), [hand, myTurn]);
  const pending = hand.phase === 'claim' ? hand.pending : null;
  const myClaims = pending && pending.responses[HUMAN] === null ? pending.options[HUMAN] : [];
  const showIndex = settings.indices;

  const suggestion = useMemo(
    () => (settings.hints && myTurn ? suggestDiscard(hand, rng) : null),
    [settings.hints, myTurn, hand, rng],
  );
  const waits = useMemo(() => {
    if (!settings.hints || hand.phase === 'ended') return [];
    if (myTurn) return selected !== null ? waitsFor(hand, HUMAN, selected) : [];
    return waitsFor(hand, HUMAN);
  }, [settings.hints, hand, myTurn, selected]);

  const drawn = myTurn ? hand.justDrawn : null;
  const mainTiles = drawn ? me.hand.filter((t) => t.id !== drawn.id) : me.hand;
  const winningTileId = hand.result?.type === 'win' && hand.result.winner === HUMAN ? hand.result.winningTile.id : null;

  const clickTile = (id: number) => {
    if (!myTurn) return;
    if (selected === id) {
      act({ type: 'discard', tileId: id });
      setSelected(null);
    } else setSelected(id);
  };

  let prompt: ReactNode;
  if (hand.phase === 'ended') prompt = null;
  else if (myClaims.length > 0 && pending) {
    prompt = (
      <span className="prompt-claim">
        {pending.reason === 'robKong' ? `${NAMES[pending.from]} is adding to a kong with` : `${NAMES[pending.from]} discarded`}
        <Tile kind={pending.tile.kind} width={Math.max(22, Math.round(meldW * 0.9))} showIndex={showIndex} />
      </span>
    );
  } else if (myTurn) {
    prompt = selected !== null ? 'Tap the raised tile again to discard it.' : narrow ? 'Your turn: tap a tile twice to discard.' : 'Your turn: click a tile to pick it, click again (or double-click) to discard.';
  } else if (hand.phase === 'claim' && pending && pending.responses[HUMAN] !== null) {
    prompt = 'Waiting for the others…';
  } else {
    prompt = `${NAMES[hand.turn]} is playing…`;
  }

  return (
    <section className={`my-area ${myTurn ? 'is-active' : ''}`} aria-label="Your hand">
      <div className="my-top">
        <div className="my-info">
          <WindBadge wind={seatWind(hand, HUMAN)} dealer={hand.dealer === HUMAN} />
          <span className="opp-name">You</span>
          <span className="opp-score">{fmtPoints(match.scores[HUMAN])}</span>
        </div>
        <MeldsAndFlowers player={me} width={meldW} showIndex={showIndex} />
        {callout && callout.seat === HUMAN && (
          <div key={callout.key} className="callout callout-me">
            {callout.text}
          </div>
        )}
      </div>

      <div className="action-bar" role="toolbar" aria-label="Actions">
        <div className="prompt">{prompt}</div>
        <div className="actions">
          {myClaims.length > 0 && (
            <>
              {myClaims.map((o, i) => (
                <button
                  key={i}
                  className={`btn ${o.type === 'ron' ? 'btn-win' : 'btn-claim'}`}
                  onClick={() => respond(o)}
                >
                  {claimLabel(o)}
                  {o.type === 'chow' && (
                    <span className="chow-preview">
                      {[0, 1, 2].map((d) => (
                        <Tile key={d} kind={o.chowKind! + d} width={Math.max(16, Math.round(meldW * 0.6))} showIndex={showIndex} />
                      ))}
                    </span>
                  )}
                </button>
              ))}
              <button className="btn btn-pass" onClick={() => respond({ type: 'pass' })}>
                Pass
              </button>
            </>
          )}
          {myTurn && opts && (
            <>
              {opts.canTsumo && (
                <button className="btn btn-win" onClick={() => act({ type: 'tsumo' })}>
                  Mahjong! <small>{opts.tsumoScore?.faan} faan</small>
                </button>
              )}
              {opts.concealedKongs.map((k) => (
                <button key={`c${k}`} className="btn btn-claim" onClick={() => act({ type: 'concealedKong', kind: k })}>
                  Kong <Tile kind={k} width={Math.max(16, Math.round(meldW * 0.6))} showIndex={showIndex} />
                </button>
              ))}
              {opts.addedKongs.map((k) => (
                <button key={`a${k}`} className="btn btn-claim" onClick={() => act({ type: 'addedKong', kind: k })}>
                  Add kong <Tile kind={k} width={Math.max(16, Math.round(meldW * 0.6))} showIndex={showIndex} />
                </button>
              ))}
              {selected !== null && (
                <button
                  className="btn btn-discard"
                  onClick={() => {
                    act({ type: 'discard', tileId: selected });
                    setSelected(null);
                  }}
                >
                  Discard
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {waits.length > 0 && (
        <div className="waits" aria-live="polite">
          <span className="waits-label">{myTurn ? 'Then you wait on' : 'Ready! Waiting on'}</span>
          {waits.map((w) => (
            <span
              key={w.kind}
              className={`wait ${w.enough ? 'is-enough' : w.enoughSelfDrawn ? 'is-selfdraw' : 'is-short'}`}
              title={
                w.enough
                  ? `${tileName(w.kind)}: ${w.faan} faan`
                  : w.enoughSelfDrawn
                    ? `${tileName(w.kind)}: only enough faan if you draw it yourself`
                    : `${tileName(w.kind)}: not enough faan to win (minimum ${hand.rules.minFaan})`
              }
            >
              <Tile kind={w.kind} width={Math.max(18, Math.round(meldW * 0.7))} showIndex={showIndex} />
              <small>{w.enough ? `${w.faan}` : w.enoughSelfDrawn ? 'self' : '✕'}</small>
            </span>
          ))}
        </div>
      )}

      <div ref={tilesRef} tabIndex={myTurn ? 0 : -1} className={`my-hand ${twoRows ? 'is-two-rows' : ''}`} role="listbox" aria-label="Your tiles" aria-activedescendant={selected !== null ? `t${selected}` : undefined}>
        {mainTiles.map((t) => (
          <button
            key={t.id}
            id={`t${t.id}`}
            role="option"
            aria-selected={selected === t.id}
            className={`hand-tile ${selected === t.id ? 'is-selected' : ''} ${suggestion === t.id ? 'is-suggested' : ''} ${winningTileId === t.id ? 'is-winning' : ''}`}
            onClick={() => clickTile(t.id)}
            onDoubleClick={() => myTurn && act({ type: 'discard', tileId: t.id })}
            disabled={!myTurn}
            tabIndex={-1}
            title={tileName(t.kind)}
          >
            <Tile kind={t.kind} width={tileW} showIndex={showIndex} />
          </button>
        ))}
        {drawn && (
          <button
            key={drawn.id}
            id={`t${drawn.id}`}
            role="option"
            aria-selected={selected === drawn.id}
            className={`hand-tile is-drawn ${selected === drawn.id ? 'is-selected' : ''} ${suggestion === drawn.id ? 'is-suggested' : ''}`}
            onClick={() => clickTile(drawn.id)}
            onDoubleClick={() => act({ type: 'discard', tileId: drawn.id })}
            tabIndex={-1}
            title={`${tileName(drawn.kind)} (just drawn)`}
          >
            <Tile kind={drawn.kind} width={tileW} showIndex={showIndex} />
          </button>
        )}
      </div>
    </section>
  );
}
