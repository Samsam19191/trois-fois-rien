import { THEME_IDS } from './cards';
import type { Played } from './draw';
import { recoverTurn, type Game, type Phase } from './game';
import { cleanSettings, type Settings } from './settings';

// Namespaced: every GitHub Pages project of the same account shares one origin, so one localStorage.
export const PREFIX = 'trois-fois-rien:';
export const KEYS = { settings: `${PREFIX}reglages`, game: `${PREFIX}partie`, played: `${PREFIX}cartes-vues` };

function read(storage: Storage, key: string): unknown {
  try {
    const raw = storage.getItem(key);
    return raw === null ? null : JSON.parse(raw);
  } catch {
    return undefined;
  }
}

export function write(storage: Storage, key: string, value: unknown): boolean {
  try {
    if (value === null) storage.removeItem(key);
    else storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export interface Saved {
  settings: Settings;
  game: Game | null;
  played: Played;
  /** True when a saved game existed but could not be read. */
  lostGame: boolean;
}

export function load(storage: Storage): Saved {
  const rawGame = read(storage, KEYS.game);
  const game = rawGame ? cleanGame(rawGame) : null;
  return {
    settings: cleanSettings(read(storage, KEYS.settings)),
    game,
    played: cleanPlayed(read(storage, KEYS.played)),
    lostGame: rawGame !== null && !game,
  };
}

function cleanPlayed(raw: unknown): Played {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  return Object.fromEntries(Object.entries(raw).filter(([, n]) => typeof n === 'number' && n > 0)) as Played;
}

const isObject = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const isCount = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0;
const PHASES: Phase[] = ['manche', 'passage', 'tour', 'verification', 'bilan', 'fin'];

/** Returns the saved game, with a running turn paused, or null if anything in it doesn't hold together. */
export function cleanGame(raw: unknown): Game | null {
  if (!isObject(raw) || raw.version !== 1 || !isCount(raw.number) || !isCount(raw.seconds) || !isCount(raw.touchedAt) || !isCount(raw.firstTeam)) return null;
  const { teams, cards } = raw;
  if (!Array.isArray(teams) || teams.length < 2 || !teams.every((t) => isObject(t) && typeof t.name === 'string' && typeof t.emoji === 'string' && typeof t.color === 'string')) return null;
  if (!Array.isArray(cards) || !cards.length) return null;
  if (!cards.every((c) => isObject(c) && typeof c.id === 'string' && typeof c.text === 'string' && typeof c.hint === 'string' && THEME_IDS.includes(c.theme as never))) return null;
  const ids = new Set((cards as { id: string }[]).map((c) => c.id));
  if (!isProgress(raw, teams.length, ids)) return null;
  const game = raw as unknown as Game;
  const before = raw.before && isProgress(raw.before, teams.length, ids) ? game.before : null;
  return recoverTurn({ ...game, before });
}

function isProgress(p: unknown, teamCount: number, ids: Set<string>): boolean {
  if (!isObject(p)) return false;
  const known = (list: unknown): boolean => Array.isArray(list) && list.every((id) => typeof id === 'string' && ids.has(id));
  const attempts = (list: unknown): boolean => Array.isArray(list) && list.every((a) => isObject(a) && ids.has(a.card as string) && typeof a.found === 'boolean');
  if (!PHASES.includes(p.phase as Phase) || ![1, 2, 3].includes(p.round as number)) return false;
  if (!isCount(p.team) || p.team >= teamCount || !known(p.pile)) return false;
  if (!Array.isArray(p.scores) || p.scores.length !== teamCount || !p.scores.every((s) => Array.isArray(s) && s.length === 3 && s.every(isCount))) return false;
  if (!isObject(p.misses) || !Object.entries(p.misses).every(([id, n]) => ids.has(id) && isCount(n))) return false;
  if (p.bestTurn !== null && !(isObject(p.bestTurn) && isCount(p.bestTurn.team) && p.bestTurn.team < teamCount && isCount(p.bestTurn.found))) return false;
  const isTurn = (t: unknown): boolean => {
    if (!isObject(t) || !known(t.queue) || !(t.queue as string[]).length || !attempts(t.log) || !isObject(t.clock)) return false;
    const c = t.clock;
    return c.state === 'paused' ? isCount(c.left) : c.state === 'running' && isCount(c.endsAt) && isCount(c.beat);
  };
  // Only a finished round has no card left to find.
  if (!(p.pile as string[]).length && p.phase !== 'bilan' && p.phase !== 'fin') return false;
  if (p.phase === 'tour' && !isTurn(p.turn)) return false;
  if (p.phase === 'verification') {
    const r = p.review;
    if (!isObject(r) || !attempts(r.attempts) || !['temps', 'pioche', 'faute'].includes(r.end as string)) return false;
    if (r.back && !isTurn(r.back)) return false;
  }
  return true;
}
