// The in-game rules and help screen.

import { useState } from 'react';
import { type Rules, pointsForFaan } from '../engine/rules.ts';
import { type Kind, parseKinds } from '../engine/tiles.ts';
import { Tile } from './Tile.tsx';

function Tiles({ text, width = 26 }: { text: string; width?: number }) {
  return (
    <span className="tile-row">
      {parseKinds(text).map((k: Kind, i) => (
        <Tile key={i} kind={k} width={width} showIndex />
      ))}
    </span>
  );
}

const TABS = ['Basics', 'Tiles', 'A turn', 'Claiming', 'Winning', 'Scoring', 'Controls'] as const;
type Tab = (typeof TABS)[number];

const FAAN_TABLE: [string, string, string][] = [
  ['Self-drawn', '自摸', '1'],
  ['Fully concealed (no claimed melds)', '門前清', '1'],
  ['Common hand (four chows)', '平糊', '1'],
  ['Each pung or kong of dragons', '三元牌', '1 each'],
  ['Pung or kong of your seat wind', '門風', '1'],
  ['Pung or kong of the prevailing wind', '圈風', '1'],
  ['No flowers or seasons', '無花', '1'],
  ['Your own flower / your own season', '正花', '1 each'],
  ['All four flowers / all four seasons', '一台花', '2 each'],
  ['Mixed orphans (all pungs of 1s, 9s and honors)', '混么九', '1'],
  ['Robbing a kong', '搶槓', '1'],
  ['Win on the last tile or last discard', '海底撈月', '1'],
  ['Win on a replacement tile', '槓上開花', '1'],
  ['All pungs', '對對糊', '3'],
  ['Mixed one suit (one suit plus honors)', '混一色', '3'],
  ['Small three dragons (two dragon pungs + a dragon pair)', '小三元', '3'],
  ['Seven pairs (only if turned on)', '七對子', '4'],
  ['Great three dragons', '大三元', '5'],
  ['Small four winds', '小四喜', '6'],
  ['All one suit', '清一色', '7'],
  ['Win on a replacement after two kongs in a row', '槓上槓', '8'],
  ['All honors', '字一色', '10 (limit)'],
  ['Four concealed pungs', '坎坎糊', '10 (limit)'],
  ['All terminals (only 1s and 9s)', '清么九', '10 (limit)'],
  ['Nine gates', '九子連環', '10 (limit)'],
  ['Great four winds', '大四喜', '13 (limit)'],
  ['All kongs', '十八羅漢', '13 (limit)'],
  ['Thirteen orphans', '十三么', '13 (limit)'],
  ['Heavenly hand (dealer wins on the deal)', '天糊', '13 (limit)'],
  ['Earthly hand (win on the dealer’s first discard)', '地糊', '13 (limit)'],
];

export function RulesContent({ rules }: { rules: Rules }) {
  const [tab, setTab] = useState<Tab>('Basics');
  return (
    <div className="rules">
      <nav className="tabs" role="tablist" aria-label="Rules sections">
        {TABS.map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'is-on' : ''} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </nav>
      <div className="rules-body" role="tabpanel">
        {tab === 'Basics' && (
          <>
            <p>
              This is <b>Hong Kong (Cantonese) mahjong</b> in the "old style" (舊章) most Hong Kong tables play: four
              players, 144 tiles, and a winning hand needs at least <b>{rules.minFaan} faan</b> (番, points of value).
              You play against three computer players.
            </p>
            <p>
              The goal is to be first to make a complete hand of <b>14 tiles</b>: four sets and a pair. A set is a{' '}
              <b>chow</b> (three in a row of one suit, like <Tiles text="3D 4D 5D" />), a <b>pung</b> (three the same, like{' '}
              <Tiles text="Rd Rd Rd" />) or a <b>kong</b> (four the same, which counts as one set).
            </p>
            <p>
              Example of a winning hand: <Tiles text="1B 2B 3B 6C 7C 8C 4D 4D 4D E E E 9D 9D" width={22} />
            </p>
            <p>
              Play goes counterclockwise: East (the dealer) first, then the player on their right. You sit at the bottom,
              so Kai on your right plays after you. Your seat wind is the character on your badge.
            </p>
            <p>
              A game has rounds named after the winds. The dealer keeps the deal after winning or after a drawn hand;
              otherwise the deal passes to the right. When every player has dealt, the round ends.{' '}
              {rules.length === 'east' ? 'This game plays the East round only.' : 'This game plays all four rounds.'}
            </p>
          </>
        )}
        {tab === 'Tiles' && (
          <>
            <p>
              <b>Dots</b> (筒) <Tiles text="1D 2D 3D 4D 5D 6D 7D 8D 9D" width={22} />
            </p>
            <p>
              <b>Bamboo</b> (索) <Tiles text="1B 2B 3B 4B 5B 6B 7B 8B 9B" width={22} /> The 1 is the bird.
            </p>
            <p>
              <b>Characters</b> (萬) <Tiles text="1C 2C 3C 4C 5C 6C 7C 8C 9C" width={22} /> The top character is the number.
            </p>
            <p>
              <b>Winds</b> <Tiles text="E S W N" width={22} /> East, South, West, North. <b>Dragons</b>{' '}
              <Tiles text="Rd Gd Wd" width={22} /> Red (中), Green (發) and White (白, the blue frame). Winds and dragons are{' '}
              <b>honors</b>: they make pungs and pairs but never chows. 1s and 9s are <b>terminals</b>.
            </p>
            <p>
              <b>Flowers and seasons</b> <Tiles text="F1 F2 F3 F4 S1 S2 S3 S4" width={22} /> are bonus tiles. When you get
              one it goes face up beside your melds and you draw a replacement. Flower or season number 1 belongs to East,
              2 to South, 3 to West, 4 to North; your own ones are worth a faan.
            </p>
            <p>There are four of every suit and honor tile and one of each bonus tile: 144 in all.</p>
          </>
        )}
        {tab === 'A turn' && (
          <>
            <p>
              Everyone gets 13 tiles and the dealer 14. On your turn you <b>draw</b> a tile (the game does this for you,
              and shows it a little apart on the right) and then <b>discard</b> one face up into your pond in the middle.
            </p>
            <p>Before discarding you may also:</p>
            <ul>
              <li>
                <b>Declare Mahjong</b> if the tile you drew completes your hand (self-drawn).
              </li>
              <li>
                <b>Declare a concealed kong</b> if you hold all four of a tile. It stays concealed, and you draw a
                replacement tile from the back of the wall.
              </li>
              <li>
                <b>Add to a kong</b>: put the fourth tile onto a pung you claimed. Careful: another player who needs that
                tile can <b>rob the kong</b> and win with it.
              </li>
            </ul>
            <p>If the wall runs out before anyone wins, the hand is a draw and nobody pays.</p>
          </>
        )}
        {tab === 'Claiming' && (
          <>
            <p>When someone discards, the other players can claim the tile:</p>
            <ul>
              <li>
                <b>Mahjong</b>: anyone may take it if it completes their hand with enough faan. This beats every other
                claim. If two players want it, the first one in turn order after the discarder gets it.
              </li>
              <li>
                <b>Pung</b> or <b>Kong</b>: anyone holding two (or three) of the tile may take it and lay the set face up.
                A pung beats a chow.
              </li>
              <li>
                <b>Chow</b>: only the next player (on the discarder's right) may take it to finish a run.
              </li>
            </ul>
            <p>
              After a pung or chow you discard without drawing; after a kong you draw a replacement first. Claimed sets
              are open: they give up the Fully Concealed faan. Nothing can be claimed for a meld from the very last
              discard, only for a win.
            </p>
            <p>When you can claim, buttons appear above your hand. Press Pass to let the tile go.</p>
          </>
        )}
        {tab === 'Winning' && (
          <>
            <p>
              You win with four sets and a pair, or with a special hand (<b>Thirteen Orphans</b>: one of each 1, 9,
              wind and dragon plus a pair of any of them
              {rules.sevenPairs ? (
                <>
                  ; or <b>Seven Pairs</b>, which this table allows
                </>
              ) : null}
              ).
            </p>
            <p>
              The hand must also be worth at least <b>{rules.minFaan} faan</b>. A complete hand worth less can't be
              declared. Plain chows alone rarely get there, so aim for something extra: a pung of dragons, your seat or the
              round's wind, one suit, all pungs, flowers or a concealed hand.
            </p>
            <p>
              With hints on, the game shows the tiles you are waiting on. A number under a tile is the faan you'd score
              winning on a discard; "self" means it's only enough if you draw it yourself; ✕ means not enough faan.
            </p>
          </>
        )}
        {tab === 'Scoring' && (
          <>
            <p>
              Add up the faan of everything in the winning hand (the game picks the best way to read it). Limit hands
              score the limit and nothing else. The most a hand can score is <b>{rules.maxFaan} faan</b>.
            </p>
            <table className="faan-table">
              <thead>
                <tr>
                  <th>Pattern</th>
                  <th />
                  <th className="num">Faan</th>
                </tr>
              </thead>
              <tbody>
                {FAAN_TABLE.map(([name, zh, f]) => (
                  <tr key={name}>
                    <td>{name}</td>
                    <td className="zh">{zh}</td>
                    <td className="num">{f}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p>
              <b>Points.</b> Faan turn into points on the {rules.pointTable === 'half' ? 'half spicy (半辣)' : 'full spicy (全辣)'}{' '}
              table:{' '}
              {[3, 4, 5, 6, 7, 8, 10, 13].map((f) => `${f} faan = ${pointsForFaan(f, rules.pointTable)}`).join(', ')}.
            </p>
            <p>
              <b>Who pays.</b> On a self-drawn win each other player pays half the points, so the winner collects 1.5
              times the table value. On a discard,{' '}
              {rules.payment === 'discarderPaysAll'
                ? 'the discarder pays the full value alone.'
                : 'the discarder pays half and the other two pay a quarter each.'}{' '}
              Robbing a kong counts as winning on that player's discard. Everyone starts with 500 points.
            </p>
          </>
        )}
        {tab === 'Controls' && (
          <>
            <ul>
              <li>
                <b>Discard:</b> tap or click a tile to raise it, then tap it again, press Discard, or double-click it.
              </li>
              <li>
                <b>Keyboard:</b> ← and → choose a tile, Enter or Space discards it, M declares Mahjong, P passes on a
                claim, Esc lowers the tile, ? opens these rules.
              </li>
              <li>
                <b>Hints:</b> the starred tile is what the Hard computer player would discard.
              </li>
              <li>
                <b>Your game is saved</b> in this browser as you play, so you can close the page and carry on later.
              </li>
              <li>
                Settings (⚙) change the opponents' strength, speed, sound, the table color and the table rules.
              </li>
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
