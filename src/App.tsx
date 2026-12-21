import { type CSSProperties, useCallback, useEffect, useRef, useState } from 'react';
import { turnOptions } from './engine/game.ts';
import { HandResultDialog, MatchOverDialog, RulesDialog, SettingsDialog } from './ui/Dialogs.tsx';
import { MyArea } from './ui/MyArea.tsx';
import { Opponents, TableCenter } from './ui/Table.tsx';
import { TileDefs } from './ui/Tile.tsx';
import { HUMAN, useGame } from './ui/useGame.ts';

function useViewport() {
  const read = () => ({ w: window.innerWidth, h: window.innerHeight });
  const [size, setSize] = useState(read);
  useEffect(() => {
    const on = () => setSize(read());
    window.addEventListener('resize', on);
    window.addEventListener('orientationchange', on);
    return () => {
      window.removeEventListener('resize', on);
      window.removeEventListener('orientationchange', on);
    };
  }, []);
  return size;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.floor(v)));

/** Tile sizes for the screen: phones in portrait get a stacked layout, everything else a square table. */
function useLayout() {
  const { w, h } = useViewport();
  const portrait = w < h * 0.95 && w < 820;
  const short = !portrait && h < 520;
  if (portrait) {
    // On a narrow phone one row of 14 tiles is too small to tap, so the hand
    // goes on two rows of seven with tiles twice the size.
    const oneRow = (w - 30) / 15;
    // Keep the larger tiles on short portrait phones too, while
    // leaving cramped viewports enough height for the table and actions.
    const twoRows = oneRow < 36 && h >= 520;
    const tileW = twoRows ? clamp(Math.min((w - 30) / 7.8, h * 0.07), 28, 56) : clamp(Math.min(oneRow, h * 0.062), 20, 54);
    return {
      portrait,
      short,
      twoRows,
      narrow: w < 520,
      tileW,
      meldW: clamp(twoRows ? tileW * 0.55 : tileW * 0.78, 18, 40),
      oppW: clamp(w / 30, 12, 22),
      // Tile backs fit one row of 13 in a third of the screen.
      backW: clamp((w / 3 - 26) / 13.6, 6, 14),
      pondW: clamp(Math.min((w - 36) / 13, h * 0.034), 15, 30),
    };
  }
  // Phones on their side have height to spare for bigger tiles once the opponent across shrinks to one line.
  const tileW = clamp(Math.min((w - 40) / 15.5, h * (short ? 0.11 : 0.072)), 24, 58);
  const side = clamp(w * 0.17, 120, 230);
  const oppW = clamp(Math.min(side / 9, h * 0.04), 13, 26);
  return {
    portrait,
    short,
    twoRows: false,
    narrow: h < 500,
    tileW,
    meldW: clamp(tileW * 0.68, 17, 40),
    oppW,
    backW: oppW,
    pondW: clamp(Math.min((w - side * 2 - 40) / 15, h * 0.043), 16, 38),
  };
}

export default function App() {
  const { match, settings, setSettings, act, respond, nextHand, newGame, callout, rng } = useGame();
  const layout = useLayout();
  const tilesRef = useRef<HTMLDivElement>(null);
  const [picked, setSelected] = useState<number | null>(null);
  const [dialog, setDialog] = useState<'rules' | 'settings' | null>(null);
  // The hand number whose results are hidden so you can look at the table.
  const [viewTableFor, setViewTableFor] = useState<number | null>(null);
  const hand = match.hand;
  const viewTable = viewTableFor === match.handNumber;

  // A selection only counts while it is your turn and the tile is still yours.
  const selected =
    picked !== null && hand.phase === 'turn' && hand.turn === HUMAN && hand.players[HUMAN].hand.some((t) => t.id === picked)
      ? picked
      : null;

  const onKey = useCallback(
    (e: KeyboardEvent) => {
      if (dialog || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLInputElement) return;
      if (document.querySelector('dialog[open]')) return;
      const myTurn = hand.phase === 'turn' && hand.turn === HUMAN;
      const p = hand.players[HUMAN];
      const drawn = myTurn ? hand.justDrawn : null;
      const order = [...p.hand.filter((t) => t.id !== drawn?.id), ...(drawn ? [drawn] : [])].map((t) => t.id);
      if (e.key === '?') {
        setDialog('rules');
        return;
      }
      if (myTurn && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
        e.preventDefault();
        tilesRef.current?.focus();
        const i = selected === null ? (e.key === 'ArrowRight' ? -1 : order.length) : order.indexOf(selected);
        const next = Math.max(0, Math.min(order.length - 1, i + (e.key === 'ArrowRight' ? 1 : -1)));
        setSelected(order[next]);
      } else if (myTurn && (e.key === 'Enter' || e.key === ' ') && selected !== null) {
        // Let Enter and Space activate a focused menu or action button.
        if (e.target instanceof HTMLButtonElement && !e.target.classList.contains('hand-tile')) return;
        e.preventDefault();
        act({ type: 'discard', tileId: selected });
        setSelected(null);
      } else if (e.key === 'Escape') {
        setSelected(null);
      } else if (e.key.toLowerCase() === 'm') {
        if (myTurn && turnOptions(hand).canTsumo) act({ type: 'tsumo' });
        const ron = hand.pending?.responses[HUMAN] === null ? hand.pending.options[HUMAN].find((o) => o.type === 'ron') : undefined;
        if (ron) respond(ron);
      } else if (e.key.toLowerCase() === 'p') {
        if (hand.pending && hand.pending.options[HUMAN].length > 0 && hand.pending.responses[HUMAN] === null) respond({ type: 'pass' });
      }
    },
    [dialog, hand, selected, act, respond],
  );
  useEffect(() => {
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onKey]);

  const ended = hand.phase === 'ended';
  // Let the "Mahjong!" call and the revealed hands show for a moment before the results.
  const [resultsFor, setResultsFor] = useState<number | null>(null);
  useEffect(() => {
    if (!ended) return;
    const t = setTimeout(() => setResultsFor(match.handNumber), 1300);
    return () => clearTimeout(t);
  }, [ended, match.handNumber]);
  const resultsReady = ended && resultsFor === match.handNumber;
  const startGame = (rules: typeof match.rules) => {
    // History is empty throughout the first hand, even after dozens of turns.
    const played = match.history.length > 0 || hand.discardCount > 0 || !hand.noCallsYet || ended;
    if (!match.over && played && !confirm('Start a new game? This one will be lost.')) return false;
    setSelected(null);
    setViewTableFor(null);
    setResultsFor(null);
    newGame(rules);
    return true;
  };
  const style = {
    '--hand-w': `${layout.tileW}px`,
    '--pond-w': `${layout.pondW}px`,
    '--opp-w': `${layout.oppW}px`,
  } as CSSProperties;

  return (
    <div className={`app felt-${settings.felt} ${layout.portrait ? 'is-portrait' : 'is-landscape'} ${layout.short ? 'is-short' : ''}`} style={style}>
      <TileDefs />
      <header className="topbar">
        <h1 className="brand">
          <span className="brand-zh" aria-hidden="true">
            麻雀
          </span>
          <span>Mahjong</span>
        </h1>
        <div className="topbar-actions">
          <button className="icon-btn" onClick={() => setDialog('rules')} aria-label="Rules and help" title="Rules and help (?)">
            ?
          </button>
          <button className="icon-btn" onClick={() => setDialog('settings')} aria-label="Settings" title="Settings">
            ⚙
          </button>
          <button
            className="icon-btn"
            onClick={() => startGame(settings.rules)}
            aria-label="New game"
            title="New game"
          >
            ↻
          </button>
        </div>
      </header>

      <main className="table">
        <Opponents match={match} tileW={layout.oppW} showIndex={settings.indices} callout={callout} backW={layout.backW} />
        <TableCenter match={match} pondW={layout.pondW} showIndex={settings.indices} narrow={layout.portrait} />
        <MyArea
          tilesRef={tilesRef}
          match={match}
          settings={settings}
          selected={selected}
          setSelected={setSelected}
          act={act}
          respond={respond}
          tileW={layout.tileW}
          meldW={layout.meldW}
          rng={rng}
          callout={callout}
          narrow={layout.narrow}
          twoRows={layout.twoRows}
        />
      </main>

      {resultsReady && !match.over && viewTable && (
        <button className="btn btn-primary floating-next" onClick={() => setViewTableFor(null)}>
          Show results
        </button>
      )}
      {resultsReady && !match.over && !viewTable && !dialog && (
        <HandResultDialog match={match} onNext={nextHand} onView={() => setViewTableFor(match.handNumber)} showIndex={settings.indices} />
      )}
      {match.over && !dialog && <MatchOverDialog match={match} onNewGame={() => startGame(settings.rules)} />}
      {dialog === 'rules' && <RulesDialog rules={match.rules} onClose={() => setDialog(null)} />}
      {dialog === 'settings' && (
        <SettingsDialog
          settings={settings}
          current={match.rules}
          onChange={setSettings}
          onNewGame={startGame}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
}
