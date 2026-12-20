// Pop-up screens: the end of a hand, the end of the match, settings and rules.

import { type ReactNode, useEffect, useRef, useState } from 'react';
import { type HandState } from '../engine/game.ts';
import { type MatchState, STARTING_POINTS } from '../engine/match.ts';
import { DEFAULT_RULES, type Rules, pointsForFaan } from '../engine/rules.ts';
import { WIND_NAMES } from '../engine/tiles.ts';
import { RulesContent } from './RulesContent.tsx';
import { NAMES, fmtPoints } from './format.ts';
import { MeldView } from './Table.tsx';
import { Tile } from './Tile.tsx';
import { type Felt, type Settings, type Speed, HUMAN } from './useGame.ts';

export function Modal({
  title,
  onClose,
  children,
  wide,
  footer,
}: {
  title: string;
  onClose?: () => void;
  children: ReactNode;
  wide?: boolean;
  footer?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) {
      d.showModal();
      // showModal focuses the first button; move focus to the main action instead.
      d.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    }
  }, []);
  return (
    <dialog
      ref={ref}
      className={`modal ${wide ? 'modal-wide' : ''}`}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose?.();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose?.();
      }}
    >
      <div className="modal-inner">
        <header className="modal-head">
          <h2>{title}</h2>
          {onClose && (
            <button className="icon-btn" onClick={onClose} aria-label="Close">
              ✕
            </button>
          )}
        </header>
        <div className="modal-body">{children}</div>
        {footer && <footer className="modal-foot">{footer}</footer>}
      </div>
    </dialog>
  );
}

export function HandResultDialog({
  match,
  onNext,
  onView,
  showIndex,
}: {
  match: MatchState;
  onNext: () => void;
  onView: () => void;
  showIndex: boolean;
}) {
  const hand = match.hand;
  const result = hand.result!;
  const last = isLastHand(match, hand);
  const footer = (
    <>
      <button className="btn btn-ghost" onClick={onView}>
        See the table
      </button>
      <button className="btn btn-primary" onClick={onNext} data-autofocus>
        {last ? 'Final results' : 'Next hand'}
      </button>
    </>
  );
  if (result.type === 'draw') {
    return (
      <Modal title="Draw: the wall ran out" footer={footer}>
        <p className="lead">Nobody won this hand, so no points change hands. The dealer keeps the deal.</p>
        <ScoreTable match={match} payments={result.payments} />
      </Modal>
    );
  }
  const w = result.winner;
  const p = hand.players[w];
  const title =
    w === HUMAN
      ? result.selfDrawn
        ? 'You win, self-drawn!'
        : 'You win!'
      : `${NAMES[w]} wins${result.selfDrawn ? ', self-drawn' : result.loser === HUMAN ? ' on your discard' : ` on ${NAMES[result.loser!]}'s discard`}`;
  const tileW = 34;
  return (
    <Modal title={title} footer={footer} wide>
      <div className="result-hand">
        {p.melds.map((m, i) => (
          <MeldView key={i} meld={m} width={tileW} showIndex={showIndex} />
        ))}
        <span className="meld">
          {p.hand.map((t) => (
            <span key={t.id} className={t.id === result.winningTile.id ? 'is-winning' : ''}>
              <Tile kind={t.kind} width={tileW} showIndex={showIndex} />
            </span>
          ))}
        </span>
        {p.flowers.length > 0 && (
          <span className="flowers">
            {p.flowers.map((t) => (
              <Tile key={t.id} kind={t.kind} width={26} showIndex={showIndex} />
            ))}
          </span>
        )}
      </div>
      <table className="faan-table">
        <tbody>
          {result.score.items.length === 0 && (
            <tr>
              <td>
                Chicken hand: nothing extra <span className="zh">雞糊</span>
              </td>
              <td className="num">0</td>
            </tr>
          )}
          {result.score.items.map((it, i) => (
            <tr key={i}>
              <td>
                {it.name} <span className="zh">{it.chinese}</span>
              </td>
              <td className="num">{it.faan}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td>
              Total{result.score.limit ? ' (limit hand)' : ''}
              {result.score.rawFaan > result.score.faan ? `, capped at ${hand.rules.maxFaan}` : ''}
            </td>
            <td className="num">{result.score.faan} faan</td>
          </tr>
        </tfoot>
      </table>
      <p className="muted">
        {result.score.faan} faan is worth {result.basePoints} {result.basePoints === 1 ? 'point' : 'points'}.{' '}
        {result.selfDrawn
          ? `Self-drawn: each player pays half (${fmtPoints(result.basePoints / 2)}).`
          : hand.rules.payment === 'discarderPaysAll'
            ? `${result.loser === HUMAN ? 'You pay' : `${NAMES[result.loser!]} pays`} it all.`
            : `${result.loser === HUMAN ? 'You pay' : `${NAMES[result.loser!]} pays`} half, the other two a quarter each.`}
      </p>
      <ScoreTable match={match} payments={result.payments} />
    </Modal>
  );
}

function isLastHand(match: MatchState, hand: HandState): boolean {
  const r = hand.result;
  if (!r) return false;
  const dealerKeeps = r.type === 'draw' || r.winner === match.dealer;
  if (dealerKeeps) return false;
  const rounds = match.rules.length === 'east' ? 1 : 4;
  return match.dealer === 3 && match.roundWind === rounds - 1;
}

function ScoreTable({ match, payments }: { match: MatchState; payments: number[] }) {
  return (
    <table className="score-table">
      <thead>
        <tr>
          <th>Player</th>
          <th className="num">This hand</th>
          <th className="num">Total</th>
        </tr>
      </thead>
      <tbody>
        {[0, 1, 2, 3].map((s) => (
          <tr key={s} className={s === HUMAN ? 'is-me' : ''}>
            <td>{NAMES[s]}</td>
            <td className={`num ${payments[s] > 0 ? 'pos' : payments[s] < 0 ? 'neg' : ''}`}>
              {payments[s] > 0 ? '+' : ''}
              {fmtPoints(payments[s])}
            </td>
            <td className="num">{fmtPoints(match.scores[s] + payments[s])}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function MatchOverDialog({ match, onNewGame }: { match: MatchState; onNewGame: () => void }) {
  const order = [0, 1, 2, 3].sort((a, b) => match.scores[b] - match.scores[a]);
  const medals = ['🥇', '🥈', '🥉', ''];
  const myPlace = order.indexOf(HUMAN);
  const wins = match.history.filter((h) => h.result.type === 'win' && h.result.winner === HUMAN).length;
  return (
    <Modal
      title={myPlace === 0 ? 'You won the match!' : 'Match over'}
      footer={
        <button className="btn btn-primary" onClick={onNewGame} data-autofocus>
          Play again
        </button>
      }
    >
      <p className="lead">
        {match.history.length} hands played. You won {wins} of them and finished {['first', 'second', 'third', 'fourth'][myPlace]}.
      </p>
      <ol className="standings">
        {order.map((s, i) => (
          <li key={s} className={s === HUMAN ? 'is-me' : ''}>
            <span className="medal">{medals[i]}</span>
            <span>{NAMES[s]}</span>
            <span className="num">{fmtPoints(match.scores[s])}</span>
            <span className={`num ${match.scores[s] >= STARTING_POINTS ? 'pos' : 'neg'}`}>
              {match.scores[s] >= STARTING_POINTS ? '+' : ''}
              {fmtPoints(match.scores[s] - STARTING_POINTS)}
            </span>
          </li>
        ))}
      </ol>
    </Modal>
  );
}

function Choice<T extends string | number | boolean>({
  label,
  value,
  options,
  onChange,
  hint,
}: {
  label: string;
  value: T;
  options: [T, string][];
  onChange: (v: T) => void;
  hint?: string;
}) {
  return (
    <fieldset className="choice">
      <legend>{label}</legend>
      <div className="segmented">
        {options.map(([v, text]) => (
          <button
            key={String(v)}
            type="button"
            className={v === value ? 'is-on' : ''}
            aria-pressed={v === value}
            onClick={() => onChange(v)}
          >
            {text}
          </button>
        ))}
      </div>
      {hint && <p className="hint">{hint}</p>}
    </fieldset>
  );
}

export function SettingsDialog({
  settings,
  current,
  onChange,
  onNewGame,
  onClose,
}: {
  settings: Settings;
  current: Rules;
  onChange: (s: Settings) => void;
  onNewGame: (rules: Rules) => void;
  onClose: () => void;
}) {
  const [rules, setRules] = useState<Rules>(settings.rules);
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => onChange({ ...settings, [k]: v });
  const setRule = <K extends keyof Rules>(k: K, v: Rules[K]) => {
    const next = { ...rules, [k]: v };
    setRules(next);
    onChange({ ...settings, rules: next });
  };
  const changed = JSON.stringify(rules) !== JSON.stringify(current);
  return (
    <Modal
      title="Settings"
      onClose={onClose}
      wide
      footer={
        <>
          <button
            className="btn btn-ghost"
            onClick={() => {
              setRules(DEFAULT_RULES);
              onChange({ ...settings, rules: DEFAULT_RULES });
            }}
          >
            Default rules
          </button>
          <button
            className="btn btn-primary"
            onClick={() => {
              onChange({ ...settings, rules });
              onNewGame(rules);
              onClose();
            }}
          >
            New game{changed ? ' with these rules' : ''}
          </button>
        </>
      }
    >
      <div className="settings-grid">
        <section>
          <h3>Play</h3>
          <Choice
            label="Opponents"
            value={settings.difficulty}
            options={[
              ['easy', 'Easy'],
              ['normal', 'Normal'],
              ['hard', 'Hard'],
            ]}
            onChange={(v) => set('difficulty', v)}
            hint="Hard players read the table and play safe when someone looks ready."
          />
          <Choice<Speed>
            label="Speed"
            value={settings.speed}
            options={[
              ['slow', 'Slow'],
              ['normal', 'Normal'],
              ['fast', 'Fast'],
            ]}
            onChange={(v) => set('speed', v)}
          />
          <Choice
            label="Hints"
            value={settings.hints}
            options={[
              [true, 'On'],
              [false, 'Off'],
            ]}
            onChange={(v) => set('hints', v)}
            hint="Marks a good discard with a star and shows which tiles you are waiting on."
          />
          <Choice
            label="Numbers on tiles"
            value={settings.indices}
            options={[
              [true, 'On'],
              [false, 'Off'],
            ]}
            onChange={(v) => set('indices', v)}
            hint="Small corner numbers and wind letters for players new to the characters."
          />
          <Choice
            label="Sound"
            value={settings.sound}
            options={[
              [true, 'On'],
              [false, 'Off'],
            ]}
            onChange={(v) => set('sound', v)}
          />
          <Choice<Felt>
            label="Table"
            value={settings.felt}
            options={[
              ['jade', 'Jade'],
              ['navy', 'Navy'],
              ['wine', 'Wine'],
            ]}
            onChange={(v) => set('felt', v)}
          />
        </section>
        <section>
          <h3>Table rules</h3>
          <p className="hint">Rule changes start with the next new game.</p>
          <Choice
            label="Minimum faan to win"
            value={rules.minFaan}
            options={[
              [0, '0'],
              [1, '1'],
              [3, '3 (standard)'],
            ]}
            onChange={(v) => setRule('minFaan', v)}
          />
          <Choice
            label="Maximum faan"
            value={rules.maxFaan}
            options={[
              [10, '10'],
              [13, '13 (standard)'],
            ]}
            onChange={(v) => setRule('maxFaan', v)}
          />
          <Choice
            label="Win on a discard"
            value={rules.payment}
            options={[
              ['discarderPaysAll', 'Discarder pays all'],
              ['discarderPaysHalf', 'Discarder pays half'],
            ]}
            onChange={(v) => setRule('payment', v)}
          />
          <Choice
            label="Points table"
            value={rules.pointTable}
            options={[
              ['half', 'Half spicy (半辣)'],
              ['full', 'Full spicy (全辣)'],
            ]}
            onChange={(v) => setRule('pointTable', v)}
            hint={`Half spicy: 3 faan = ${pointsForFaan(3, 'half')}, 7 = ${pointsForFaan(7, 'half')}, 13 = ${pointsForFaan(13, 'half')}. Full spicy doubles every faan.`}
          />
          <Choice
            label="Seven Pairs (4 faan)"
            value={rules.sevenPairs}
            options={[
              [false, 'Off (old style)'],
              [true, 'On'],
            ]}
            onChange={(v) => setRule('sevenPairs', v)}
          />
          <Choice
            label="Game length"
            value={rules.length}
            options={[
              ['east', 'East round'],
              ['full', `Full game (${WIND_NAMES.length} rounds)`],
            ]}
            onChange={(v) => setRule('length', v)}
          />
        </section>
      </div>
    </Modal>
  );
}

export function RulesDialog({ onClose, rules }: { onClose: () => void; rules: Rules }) {
  return (
    <Modal title="How to play Hong Kong mahjong" onClose={onClose} wide>
      <RulesContent rules={rules} />
    </Modal>
  );
}
