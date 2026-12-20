// Runs the match: applies the player's actions, lets the computer players
// move after a short pause so you can follow them, and saves the game so a
// reload carries on where you left off.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { aiSeatsToRespond, chooseResponse, chooseTurnAction, type Difficulty } from '../engine/ai.ts';
import {
  type GameEvent,
  type HandState,
  type Response,
  type TurnAction,
  applyTurnAction,
  respond as respondEngine,
} from '../engine/game.ts';
import { type MatchState, advanceMatch, newMatch } from '../engine/match.ts';
import { DEFAULT_RULES, type Rules } from '../engine/rules.ts';
import { makeRng, randomSeed } from '../engine/tiles.ts';
import { playSound } from './sound.ts';

export const HUMAN = 0;

export type Speed = 'slow' | 'normal' | 'fast';
export type Felt = 'jade' | 'navy' | 'wine';

export interface Settings {
  rules: Rules;
  difficulty: Difficulty;
  speed: Speed;
  hints: boolean;
  indices: boolean;
  sound: boolean;
  felt: Felt;
}

export const DEFAULT_SETTINGS: Settings = {
  rules: DEFAULT_RULES,
  difficulty: 'normal',
  speed: 'normal',
  hints: true,
  indices: true,
  sound: true,
  felt: 'jade',
};

const SAVE_KEY = 'mahjong-hk-save-v1';
const SETTINGS_KEY = 'mahjong-hk-settings-v1';

const DELAYS: Record<Speed, number> = { slow: 1100, normal: 650, fast: 250 };

export interface Callout {
  seat: number;
  text: string;
  key: number;
}

function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const s = JSON.parse(raw) as Partial<Settings>;
      return { ...DEFAULT_SETTINGS, ...s, rules: { ...DEFAULT_RULES, ...s.rules } };
    }
  } catch {
    // Ignore a damaged save.
  }
  return DEFAULT_SETTINGS;
}

function loadMatch(): MatchState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const m = JSON.parse(raw) as MatchState;
    if (!m.hand || !Array.isArray(m.scores)) return null;
    return m;
  } catch {
    return null;
  }
}

function calloutFor(event: GameEvent): string | null {
  switch (event.type) {
    case 'claim':
      return event.claim === 'chow' ? 'Chow!' : event.claim === 'pung' ? 'Pung!' : 'Kong!';
    case 'concealedKong':
    case 'addedKong':
      return 'Kong!';
    case 'win':
      return event.selfDrawn ? 'Self-drawn!' : 'Mahjong!';
    default:
      return null;
  }
}

export function useGame() {
  const [settings, setSettingsState] = useState<Settings>(loadSettings);
  const [match, setMatch] = useState<MatchState>(() => loadMatch() ?? newMatch(settings.rules, randomSeed()));
  const [callout, setCallout] = useState<Callout | null>(null);
  const rng = useMemo(() => makeRng(randomSeed()), []);
  const seenEvents = useRef(match.hand.events.length);
  const lastHand = useRef(match.hand);

  // Save after every change.
  useEffect(() => {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(match));
    } catch {
      // Storage may be full or blocked (private browsing); the game still works.
    }
  }, [match]);

  const setSettings = useCallback((s: Settings) => {
    setSettingsState(s);
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
    } catch {
      // ignore
    }
  }, []);

  // Sounds and callouts for new events.
  const hand = match.hand;
  useEffect(() => {
    if (lastHand.current !== hand && hand.events.length < seenEvents.current) seenEvents.current = 0;
    lastHand.current = hand;
    const fresh = hand.events.slice(seenEvents.current);
    seenEvents.current = hand.events.length;
    for (const e of fresh) {
      const text = calloutFor(e);
      if (text && 'seat' in e) setCallout({ seat: e.seat, text, key: Date.now() + Math.random() });
      if (settings.sound) {
        if (e.type === 'discard') playSound('discard');
        else if (e.type === 'claim' || e.type === 'concealedKong' || e.type === 'addedKong') playSound('claim');
        else if (e.type === 'win') playSound(e.seat === HUMAN ? 'win' : 'lose');
        else if (e.type === 'exhausted') playSound('lose');
      }
    }
  }, [hand, settings.sound]);

  useEffect(() => {
    if (!callout) return;
    const t = setTimeout(() => setCallout(null), 1400);
    return () => clearTimeout(t);
  }, [callout]);

  // Computer players.
  const difficulty = settings.difficulty;
  const delay = DELAYS[settings.speed];
  useEffect(() => {
    if (hand.phase === 'ended') return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (hand.phase === 'turn' && hand.turn !== HUMAN) {
      timer = setTimeout(() => {
        setMatch((m) => (m.hand !== hand ? m : { ...m, hand: applyTurnAction(hand, chooseTurnAction(hand, difficulty, rng)) }));
      }, delay);
    } else if (hand.phase === 'claim') {
      const seats = aiSeatsToRespond(hand, HUMAN);
      if (seats.length > 0) {
        const seat = seats[0];
        timer = setTimeout(() => {
          setMatch((m) => (m.hand !== hand ? m : { ...m, hand: respondEngine(hand, seat, chooseResponse(hand, seat, difficulty, rng)) }));
        }, Math.round(delay * 0.45));
      }
    }
    return () => clearTimeout(timer);
  }, [hand, difficulty, delay, rng]);

  const update = useCallback((fn: (h: HandState) => HandState) => {
    setMatch((m) => {
      try {
        return { ...m, hand: fn(m.hand) };
      } catch (err) {
        console.warn(err);
        return m;
      }
    });
  }, []);

  const act = useCallback((action: TurnAction) => update((h) => applyTurnAction(h, action)), [update]);
  const respond = useCallback((response: Response) => update((h) => respondEngine(h, HUMAN, response)), [update]);
  const nextHand = useCallback(() => setMatch((m) => (m.hand.result && !m.over ? advanceMatch(m, randomSeed()) : m)), []);
  const newGame = useCallback((rules: Rules) => setMatch(newMatch(rules, randomSeed())), []);

  return { match, settings, setSettings, act, respond, nextHand, newGame, callout, rng };
}
