import { useEffect, useState } from 'preact/hooks';
import { CARDS } from '../lib/cards';
import { drawCards, type Played } from '../lib/draw';
import { drawPrepared } from '../lib/prepared';
import { createGame, isRunning, pauseTurn, shownCards, type Game } from '../lib/game';
import { teamsOf, type Settings } from '../lib/settings';
import { KEYS, load, write } from '../lib/storage';
import { toast } from './toast';

export type Screen = 'accueil' | 'preparation' | 'regles' | 'reglages' | 'partie' | 'secret';

interface State {
  screen: Screen;
  settings: Settings;
  game: Game | null;
  played: Played;
}

const RESUME_WITHIN = 60 * 60 * 1000;

let state: State;
let warnedAboutSaving = false;
const listeners = new Set<() => void>();

function save(key: string, value: unknown): void {
  if (write(window.localStorage, key, value) || warnedAboutSaving) return;
  warnedAboutSaving = true;
  toast('Impossible de sauvegarder : la mémoire du téléphone est peut-être pleine.', 'error');
}

function set(patch: Partial<State>): void {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export function initStore(): void {
  const { settings, game, played, lostGame } = load(window.localStorage);
  // Coming back shortly after a call or a closed app: go straight to the game. Later, start from the home screen.
  // This includes the final result: iOS may reload the app before everyone has seen who won.
  const straightBack = !!game && Date.now() - game.touchedAt < RESUME_WITHIN;
  state = { screen: straightBack ? 'partie' : 'accueil', settings, game: game?.phase === 'fin' && !straightBack ? null : game, played };
  if (lostGame) {
    write(window.localStorage, KEYS.game, null);
    toast("La partie précédente n'a pas pu être récupérée.", 'error');
  }
  // Ask the browser never to clear our data. Best effort: not every browser grants it.
  navigator.storage?.persist?.().catch(() => undefined);
}

export function useStore(): State {
  const [, setN] = useState(0);
  const rendered = state;
  useEffect(() => {
    const l = () => setN((n) => n + 1);
    listeners.add(l);
    // The state may have changed between the first render and this effect, with nobody listening yet.
    if (state !== rendered) l();
    return () => {
      listeners.delete(l);
    };
  }, []);
  return state;
}

export const getState = (): State => state;

export function go(screen: Screen): void {
  set({ screen });
}

export function updateSettings(patch: Partial<Settings>): void {
  const settings = { ...state.settings, ...patch };
  set({ settings });
  save(KEYS.settings, settings);
}

/** Applies a rule to the current game, saves it, and remembers which cards have now been seen. */
export function play(fn: (g: Game) => Game): void {
  if (!state.game) return;
  let game = fn(state.game);
  if (game === state.game) return;
  if (game.prepared && game.phase === 'tour') {
    // Used up by the first turn, not when the game is created: going back to change the teams must not waste it.
    game = { ...game, prepared: undefined };
    updateSettings({ prepared: false });
  }
  let { played } = state;
  const fresh = shownCards(game).filter((id) => played[id] !== game.number);
  if (fresh.length) {
    played = { ...played, ...Object.fromEntries(fresh.map((id) => [id, game.number])) };
    save(KEYS.played, played);
  }
  set({ game, played });
  save(KEYS.game, game);
}

/**
 * Starts a game with the current settings. A rematch keeps the teams, clock and number of cards of the game that just
 * ended, even if someone has looked around the settings meanwhile, and lets another team begin.
 */
export function newGame(options: { rematch?: boolean } = {}): void {
  const { settings, played } = state;
  const last = options.rematch ? state.game : null;
  const number = settings.games + 1;
  const choice = last ? { ...settings, count: last.cards.length } : settings;
  const cards = settings.prepared
    ? drawPrepared(CARDS, settings.secretCards, choice, played, Math.random)
    : drawCards(CARDS, choice, played, Math.random);
  const teams = last?.teams ?? teamsOf(settings);
  const firstTeam = last ? (last.firstTeam + 1) % teams.length : 0;
  const fresh = createGame({ number, seconds: last?.seconds ?? settings.seconds, teams, cards, firstTeam }, Date.now(), Math.random);
  const game = settings.prepared ? { ...fresh, prepared: true } : fresh;
  updateSettings({ games: number });
  set({ game, screen: 'partie' });
  save(KEYS.game, game);
}

export function leaveGame(): void {
  if (state.game?.phase === 'fin') {
    set({ game: null, screen: 'accueil' });
    save(KEYS.game, null);
  } else {
    pauseNow();
    set({ screen: 'accueil' });
  }
}

/** Last resort when a saved game can't be displayed. */
export function abandonGame(): void {
  set({ game: null, screen: 'accueil' });
  save(KEYS.game, null);
}

export function pauseNow(): void {
  if (state.game && isRunning(state.game)) play((g) => pauseTurn(g, Date.now()));
}

export function forgetPlayed(): void {
  set({ played: {} });
  save(KEYS.played, null);
}
