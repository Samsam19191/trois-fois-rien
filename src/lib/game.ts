import type { GameCard } from './cards';
import { shuffle, type Rng } from './random';

/**
 * The whole game as plain data and pure functions. Time and randomness are always passed in,
 * so every rule can be tested and the state can be saved after each action.
 */

export type Round = 1 | 2 | 3;
export const ROUNDS: Round[] = [1, 2, 3];

export interface Team {
  name: string;
  emoji: string;
  color: string;
}

export type Clock =
  /** `beat` is the last moment the app was known to be alive: closing the app abruptly stops the clock there. */
  | { state: 'running'; endsAt: number; beat: number }
  | { state: 'paused'; left: number };

export interface Attempt {
  card: string;
  found: boolean;
}

export interface Turn {
  clock: Clock;
  /** Cards still to show this turn; the first one is on screen. Passed cards don't come back before the next turn. */
  queue: string[];
  log: Attempt[];
}

/** temps: time ran out. pioche: no card left to show. faute: a forbidden clue ended the turn. */
export type TurnEnd = 'temps' | 'pioche' | 'faute';

export interface Review {
  end: TurnEnd;
  attempts: Attempt[];
  /** Index in `attempts` of the card that was on screen when the turn stopped. */
  last: number | null;
  /** The turn as it was before a tap ended it, paused, so that a wrong tap can be undone. Not when time ran out. */
  back?: Turn | null;
}

export type Phase = 'manche' | 'passage' | 'tour' | 'verification' | 'bilan' | 'fin';

interface Progress {
  phase: Phase;
  round: Round;
  /** The team playing now, or next when nobody is playing. */
  team: number;
  /** Cards nobody has guessed yet in this round. */
  pile: string[];
  /** scores[team][round - 1] */
  scores: number[][];
  turn: Turn | null;
  review: Review | null;
  /** How many times each card was shown without being guessed. */
  misses: Record<string, number>;
  bestTurn: { team: number; round: Round; found: number } | null;
}

export interface Game extends Progress {
  version: 1;
  /** Position of this game in the phone's history, used to remember when a card was last seen. */
  number: number;
  seconds: number;
  firstTeam: number;
  teams: Team[];
  cards: GameCard[];
  touchedAt: number;
  /** State before the last review was confirmed, so a mistake can still be fixed afterwards. */
  before: Progress | null;
  /** Uses the prepared cards, and nobody has played yet. Removed at the first turn. */
  prepared?: boolean;
}

export interface NewGame {
  number: number;
  seconds: number;
  teams: Team[];
  cards: GameCard[];
  firstTeam?: number;
}

export function createGame(options: NewGame, now: number, rng: Rng): Game {
  const { number, seconds, teams, cards, firstTeam = 0 } = options;
  return {
    version: 1,
    number,
    seconds,
    firstTeam,
    teams,
    cards: cards.map(({ id, text, hint, theme }) => ({ id, text, hint, theme })),
    touchedAt: now,
    phase: 'manche',
    round: 1,
    team: firstTeam % teams.length,
    pile: shuffle(cards.map((c) => c.id), rng),
    scores: teams.map(() => [0, 0, 0]),
    turn: null,
    review: null,
    misses: {},
    bestTurn: null,
    before: null,
  };
}

export function startRound(g: Game): Game {
  return g.phase === 'manche' ? { ...g, phase: 'passage' } : g;
}

export function startTurn(g: Game, now: number): Game {
  if (g.phase !== 'passage') return g;
  return {
    ...g,
    phase: 'tour',
    touchedAt: now,
    before: null,
    turn: { clock: { state: 'running', endsAt: now + g.seconds * 1000, beat: now }, queue: g.pile, log: [] },
  };
}

export function timeLeft(turn: Turn, now: number): number {
  return Math.max(0, turn.clock.state === 'running' ? turn.clock.endsAt - now : turn.clock.left);
}

export const isRunning = (g: Game): boolean => g.phase === 'tour' && g.turn?.clock.state === 'running';

/** The card on screen was guessed, or passed. Ignored while paused; too late once the time is up. */
export function answer(g: Game, found: boolean, now: number): Game {
  const turn = g.turn;
  if (!isRunning(g) || !turn || !turn.queue.length) return g;
  if (timeLeft(turn, now) === 0) return endTurn(g, 'temps', now);
  const [card, ...queue] = turn.queue;
  const next: Game = { ...g, touchedAt: now, turn: { ...turn, queue, log: [...turn.log, { card, found }] } };
  return queue.length ? next : endTurn(next, 'pioche', now, pausedAt(turn, now));
}

/** Puts the previous card back on screen, as if it had not been answered. The clock keeps running. */
export function undoAnswer(g: Game): Game {
  const turn = g.turn;
  if (g.phase !== 'tour' || !turn?.log.length) return g;
  const last = turn.log[turn.log.length - 1];
  return { ...g, turn: { ...turn, queue: [last.card, ...turn.queue], log: turn.log.slice(0, -1) } };
}

const pausedAt = (turn: Turn, now: number): Turn => ({ ...turn, clock: { state: 'paused', left: timeLeft(turn, now) } });

export function pauseTurn(g: Game, now: number): Game {
  if (!isRunning(g) || !g.turn) return g;
  return { ...g, touchedAt: now, turn: pausedAt(g.turn, now) };
}

export function resumeTurn(g: Game, now: number): Game {
  if (g.phase !== 'tour' || g.turn?.clock.state !== 'paused') return g;
  const { left } = g.turn.clock;
  if (left === 0) return endTurn(g, 'temps', now);
  return { ...g, touchedAt: now, turn: { ...g.turn, clock: { state: 'running', endsAt: now + left, beat: now } } };
}

/** Called about every second during a turn: ends it when time is up, otherwise records that the app is alive. */
export function tick(g: Game, now: number): Game {
  const turn = g.turn;
  if (!isRunning(g) || !turn || turn.clock.state !== 'running') return g;
  if (timeLeft(turn, now) === 0) return endTurn(g, 'temps', now);
  return { ...g, turn: { ...turn, clock: { ...turn.clock, beat: now } } };
}

/** When a saved game is opened again: a turn that was running is paused at the last moment the app was alive. */
export function recoverTurn(g: Game): Game {
  if (g.phase !== 'tour' || g.turn?.clock.state !== 'running') return g;
  const { endsAt, beat } = g.turn.clock;
  return { ...g, turn: { ...g.turn, clock: { state: 'paused', left: Math.min(g.seconds * 1000, Math.max(0, endsAt - beat)) } } };
}

export function endTurn(g: Game, end: TurnEnd, now: number, back: Turn | null = null): Game {
  const turn = g.turn;
  if (g.phase !== 'tour' || !turn) return g;
  const onScreen = turn.queue[0];
  const attempts = onScreen ? [...turn.log, { card: onScreen, found: false }] : turn.log;
  return {
    ...g,
    phase: 'verification',
    touchedAt: now,
    turn: null,
    review: { end, attempts, last: onScreen ? attempts.length - 1 : null, back },
  };
}

/** The forbidden clue was heard: the turn stops there. */
export function callFoul(g: Game, now: number): Game {
  return g.phase === 'tour' && g.turn ? endTurn(g, 'faute', now, pausedAt(g.turn, now)) : g;
}

/** Undoes the tap that ended the turn (last card answered, or foul) and goes back to it, paused with the time that was left. */
export function backToTurn(g: Game, now: number): Game {
  if (g.phase !== 'verification' || !g.review?.back) return g;
  return { ...g, phase: 'tour', touchedAt: now, turn: g.review.back, review: null };
}

export function toggleAttempt(g: Game, index: number): Game {
  if (g.phase !== 'verification' || !g.review) return g;
  const attempts = g.review.attempts.map((a, i) => (i === index ? { ...a, found: !a.found } : a));
  return { ...g, review: { ...g.review, attempts } };
}

/** Counts the points, puts the other cards back in the pile and moves on to the next team, or to the end of the round. */
export function confirmReview(g: Game, now: number, rng: Rng): Game {
  if (g.phase !== 'verification' || !g.review) return g;
  const { attempts } = g.review;
  const found = new Set(attempts.filter((a) => a.found).map((a) => a.card));
  const missed = attempts.filter((a) => !a.found).map((a) => a.card);
  const pile = shuffle(g.pile.filter((id) => !found.has(id)), rng);
  const scores = g.scores.map((row, t) => (t === g.team ? row.map((n, r) => (r === g.round - 1 ? n + found.size : n)) : row));
  const misses = { ...g.misses };
  for (const id of missed) misses[id] = (misses[id] ?? 0) + 1;
  const best = found.size > (g.bestTurn?.found ?? 0) ? { team: g.team, round: g.round, found: found.size } : g.bestTurn;
  return {
    ...g,
    phase: pile.length ? 'passage' : 'bilan',
    touchedAt: now,
    team: (g.team + 1) % g.teams.length,
    pile,
    scores,
    misses,
    bestTurn: best,
    review: null,
    before: progressOf(g),
  };
}

/** Goes back to the last review, as long as nobody has played since. */
export function reopenReview(g: Game): Game {
  if (!g.before || (g.phase !== 'passage' && g.phase !== 'bilan')) return g;
  return { ...g, ...g.before, before: null };
}

/** From the end of a round to the next round, or to the final result after round 3. */
export function closeRound(g: Game, now: number, rng: Rng): Game {
  if (g.phase !== 'bilan') return g;
  if (g.round === 3) return { ...g, phase: 'fin', touchedAt: now, before: null };
  return {
    ...g,
    phase: 'manche',
    touchedAt: now,
    round: (g.round + 1) as Round,
    pile: shuffle(g.cards.map((c) => c.id), rng),
    before: null,
  };
}

function progressOf(g: Game): Progress {
  const { phase, round, team, pile, scores, turn, review, misses, bestTurn } = g;
  return { phase, round, team, pile, scores, turn, review, misses, bestTurn };
}

export const cardOf = (g: Game, id: string): GameCard => g.cards.find((c) => c.id === id)!;

/** Cards this phone has shown so far in this turn. Used to remember them for the next games. */
export function shownCards(g: Game): string[] {
  if (!g.turn) return [];
  return [...g.turn.log.map((a) => a.card), ...g.turn.queue.slice(0, 1)];
}

export const total = (scores: number[]): number => scores.reduce((a, b) => a + b, 0);

export interface Standing {
  team: number;
  total: number;
  /** 1 for the winners; tied teams share the same rank. */
  rank: number;
}

export function standings(g: Pick<Game, 'scores'>): Standing[] {
  const rows = g.scores.map((s, team) => ({ team, total: total(s) })).sort((a, b) => b.total - a.total || a.team - b.team);
  return rows.map((r) => ({ ...r, rank: 1 + rows.filter((x) => x.total > r.total).length }));
}

/** The card shown most often without being guessed, if one really resisted. */
export function toughestCard(g: Game): { card: GameCard; misses: number } | null {
  const [id, misses] = Object.entries(g.misses).sort((a, b) => b[1] - a[1])[0] ?? [];
  return id && misses && misses >= 2 ? { card: cardOf(g, id), misses } : null;
}
