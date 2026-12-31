import { useEffect, useState } from 'preact/hooks';
import { CARDS } from '../lib/cards';
import { drawCards, type Played } from '../lib/draw';
import { createGame, isRunning, pauseTurn, shownCards, type Game } from '../lib/game';
import { teamsOf, type Settings } from '../lib/settings';
import { KEYS, load, write } from '../lib/storage';
import { toast } from './toast';

export type Screen = 'accueil' | 'preparation' | 'regles' | 'reglages' | 'partie';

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
  const straightBack = !!game && game.phase !== 'fin' && Date.now() - game.touchedAt < RESUME_WITHIN;
  state = { screen: straightBack ? 'partie' : 'accueil', settings, game: game?.phase === 'fin' ? null : game, played };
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
  const game = fn(state.game);
  if (game === state.game) return;
  let { played } = state;
  const fresh = shownCards(game).filter((id) => played[id] !== game.number);
  if (fresh.length) {
    played = { ...played, ...Object.fromEntries(fresh.map((id) => [id, game.number])) };
    save(KEYS.played, played);
  }
  set({ game, played });
  save(KEYS.game, game);
}

/** Starts a game with the current settings. `firstTeam` lets a rematch begin with another team. */
export function newGame(firstTeam = 0): void {
  const { settings, played } = state;
  const number = settings.games + 1;
  const cards = drawCards(CARDS, settings, played, Math.random);
  const game = createGame({ number, seconds: settings.seconds, teams: teamsOf(settings), cards, firstTeam }, Date.now(), Math.random);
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

export function pauseNow(): void {
  if (state.game && isRunning(state.game)) play((g) => pauseTurn(g, Date.now()));
}

export function forgetPlayed(): void {
  set({ played: {} });
  save(KEYS.played, null);
}
