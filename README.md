<a name="readme-top"></a>

# Mahjong (Hong Kong rules)

Play it here: <https://bell-kevin.github.io/Mahjong/>

A free, open source game of **Hong Kong mahjong** (香港麻雀) against three computer players. It runs in any modern
browser and is laid out for phones (portrait or landscape), tablets and desktops, with touch, mouse and keyboard
controls. There is nothing to install, no account and no tracking; your game is saved in your browser as you play.

## How to play

You sit at the bottom of the table; Kai is on your right, Mei across and Wen on your left. Play goes
counterclockwise, starting with the dealer (East).

- **Discard:** on your turn the game draws for you and shows the new tile a little apart on the right. Tap or click a
  tile to raise it, then tap it again (or press **Discard**, or double-click) to throw it.
- **Claim:** when someone discards a tile you can use, buttons appear above your hand: **Mahjong!**, **Kong**,
  **Pung**, **Chow** (each possible chow shows its three tiles) or **Pass**.
- **Kongs on your turn:** **Kong** declares a concealed kong when you hold all four of a tile; **Add kong** adds the
  fourth tile to a pung you claimed.
- **Hints** (on by default): a ★ marks the tile the Hard computer player would discard, and once your hand is one tile
  from winning the game lists the tiles you're waiting on, with the faan each would score. "self" means a tile is only
  worth enough if you draw it yourself, and ✕ means it wouldn't reach the minimum.
- **Keyboard:** ← and → choose a tile, Enter or Space discards, M declares Mahjong, P passes on a claim, Esc lowers
  the tile, ? opens the rules.
- **Settings** (⚙): opponent strength (Easy, Normal, Hard), speed, hints, corner numbers on the tiles, sound, table
  color, and the table rules below. **Rules** (?) explains everything in the game, with the full scoring table.

## Rules

The game plays Hong Kong Old Style (舊章) mahjong, the version most Hong Kong tables play:

- **Tiles:** 144: dots, bamboo and characters 1 to 9, the four winds and three dragons (four of each), plus four
  flowers and four seasons. Bonus tiles are set aside face up and replaced from the back of the wall.
- **Deal:** 13 tiles each, 14 to the dealer. Draws come from the front of the wall; replacements for kongs and bonus
  tiles from the back. If the wall runs out the hand is a draw.
- **Claims:** a win beats a pung or kong, which beats a chow. Only the next player may chow. If two players can win on
  the same discard, the first in turn order after the discarder takes it (head bump, 截糊). Only a win can be claimed
  from the very last discard.
- **Kongs:** exposed (from a discard), concealed (all four in hand) or added to a claimed pung. Another player can win
  by **robbing** a tile added to a pung.
- **Winning:** four sets (chows, pungs or kongs) and a pair, or Thirteen Orphans, worth at least the table minimum of
  **3 faan**. Every way of reading the hand is tried and the best score counts.
- **Rotation:** the dealer keeps the deal after winning or a drawn hand; otherwise it passes to the right. A game is
  the East round by default, or all four rounds.

### Scoring

| Faan | Patterns |
| --- | --- |
| 1 | Self-drawn (自摸), fully concealed (門前清), common hand of four chows (平糊), each dragon pung, seat wind pung, prevailing wind pung, no flowers (無花), own flower, own season, mixed orphans (混么九), robbing a kong (搶槓), last tile or last discard (海底撈月), win on a replacement tile (槓上開花) |
| 2 | All four flowers, all four seasons (一台花) |
| 3 | All pungs (對對糊), mixed one suit (混一色), small three dragons (小三元, plus its two dragon pungs) |
| 4 | Seven pairs (七對子), only when turned on in Settings |
| 5 | Great three dragons (大三元, plus its three dragon pungs) |
| 6 | Small four winds (小四喜) |
| 7 | All one suit (清一色) |
| 8 | Win on a replacement tile after two kongs in a row (槓上槓) |
| 10 (limit) | All honors (字一色), four concealed pungs (坎坎糊), all terminals (清么九), nine gates (九子連環) |
| 13 (limit) | Great four winds (大四喜), all kongs (十八羅漢), thirteen orphans (十三么), heavenly hand (天糊), earthly hand (地糊) |

Limit hands score the limit and nothing else. Faan become points on the half spicy (半辣) table (3 faan = 8 points,
5 = 24, 7 = 48, 10 = 128, 13 = 384). On a self-drawn win each other player pays half the points, so the winner
collects 1.5 times the table value; on a discard the discarder pays it all. Everyone starts with 500 points.

### Rules you can change

In Settings: the minimum faan (0, 1 or 3), the maximum (10 or 13), whether the discarder pays all or half (the
other two then pay a quarter each), the full spicy (全辣) points table that doubles every faan, Seven Pairs on or off,
and the game length.

Sources: the faan values and payment rules follow
[Hong Kong mahjong scoring rules](https://en.wikipedia.org/wiki/Hong_Kong_mahjong_scoring_rules) on Wikipedia.

## How the computer players think

They only see what you would: their own tiles, the discards, the open melds and the flowers. For every possible discard
they measure how far the hand would be from a win that reaches the table minimum, along a few plans (a plain hand with
valuable pungs, one suit, all pungs, thirteen orphans), and prefer discards that leave the most useful tiles still to
come. They claim a meld when it really brings the hand closer, and always pung a dragon or a valuable wind.

- **Easy** often settles for a near-best discard and claims on a whim.
- **Normal** plays the closest discard and keeps an eye on obviously dangerous tiles.
- **Hard** also counts the tiles still out there, and when an opponent has several open melds or the wall is running
  low it switches to safer discards. In test games Hard wins about twice as often as Normal, and Normal about twice as
  often as Easy.

## Running it yourself

You need Node.js 22.18 or newer.

```bash
npm ci          # install exactly what package-lock.json lists
npm run dev     # start a local server with live reload
npm test        # run the rules, scoring and AI tests
npm run lint    # ESLint
npm run build   # type check, then build the site into dist/
```

Every pull request runs lint, type checks, the tests and a build. Every push to `main` deploys the site to GitHub Pages.

### Project layout

- `src/engine/`: the rules, with no browser code. `tiles.ts` (tiles and the wall), `hand.ts` (hand shapes, waits,
  shanten), `scoring.ts` (faan), `game.ts` (one hand as a state machine), `match.ts` (dealer rotation and rounds),
  `ai.ts` (computer players).
- `src/ui/`: the React interface. Tiles are drawn as SVG in `Tile.tsx`, so they're sharp at any size.
- `tests/`: Node's built-in test runner, run straight on the TypeScript sources.
- `public/fonts/`: a small subset of Noto Serif TC (SIL Open Font License) with just the Chinese characters the game
  draws, so tiles look the same on every device. If you add new characters, regenerate it with the characters in
  `src`.

### Other rule sets that could be added

Riichi (Japanese), Taiwanese 16-tile, Chinese Official (MCR, 81 fan), Singapore/Malaysian with animal tiles, and
American (NMJL card) mahjong all use the same tiles with different hands and scoring, and would fit as new modules
next to `scoring.ts`.

## License

The game is free software under the [GNU Affero General Public License v3.0](LICENSE). The bundled font subset is
under the [SIL Open Font License 1.1](public/fonts/OFL.txt).

--------------------------------------------------------------------------------------------------------------------------
== We're Using GitHub Under Protest ==

This project is currently hosted on GitHub.  This is not ideal; GitHub is a
proprietary, trade-secret system that is not Free and Open Source Software
(FOSS).  We are deeply concerned about using a proprietary system like GitHub
to develop our FOSS project. I have a [website](https://bell-kevin.github.io/) where the
project contributors are actively discussing how we can move away from GitHub
in the long term.  We urge you to read about the [Give up GitHub](https://GiveUpGitHub.org) campaign 
from [the Software Freedom Conservancy](https://sfconservancy.org) to understand some of the reasons why GitHub is not 
a good place to host FOSS projects.

If you are a contributor who personally has already quit using GitHub, please
email me at **bellKevin@pm.me** for how to send us contributions without
using GitHub directly.

Any use of this project's code by GitHub Copilot, past or present, is done
without our permission.  We do not consent to GitHub's use of this project's
code in Copilot.

![Logo of the GiveUpGitHub campaign](https://sfconservancy.org/img/GiveUpGitHub.png)

<p align="right">(<a href="#readme-top">back to top</a>)</p>
