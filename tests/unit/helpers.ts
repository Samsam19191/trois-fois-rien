import type { GameCard } from '../../src/lib/cards';
import { answer, confirmReview, createGame, startRound, startTurn, type Game, type Team } from '../../src/lib/game';
import type { Rng } from '../../src/lib/random';

/** Small seeded generator (mulberry32), so a failing test can be replayed. */
export function seeded(seed: number): Rng {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const TEAMS: Team[] = [
  { name: 'Les Citrons', emoji: '🍋', color: '#ffd23f' },
  { name: 'Les Fraises', emoji: '🍓', color: '#ff6f7d' },
  { name: 'Les Avocats', emoji: '🥑', color: '#7ccf5a' },
];

export const cardList = (n: number): GameCard[] =>
  Array.from({ length: n }, (_, i) => ({ id: `c${i}`, text: `Carte ${i}`, hint: '', theme: 'objets' as const }));

export const T0 = 1_800_000_000_000;

export function newGame(cards = 5, teams = 2, seconds = 30): Game {
  return createGame({ number: 1, seconds, teams: TEAMS.slice(0, teams), cards: cardList(cards) }, T0, seeded(1));
}

/** A game whose first turn has just started. */
export const playing = (cards = 5, teams = 2): Game => startTurn(startRound(newGame(cards, teams)), T0);

/** Plays one whole turn: true for found, false for passed. */
export function playTurn(g: Game, answers: boolean[], now = T0): Game {
  let s = startTurn(g, now);
  answers.forEach((found, i) => (s = answer(s, found, now + 1000 * (i + 1))));
  return s;
}

export const confirm = (g: Game): Game => confirmReview(g, T0, seeded(2));
