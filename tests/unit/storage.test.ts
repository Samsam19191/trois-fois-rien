import { beforeEach, describe, expect, it } from 'vitest';
import { answer, startTurn, tick } from '../../src/lib/game';
import { cleanSettings, defaultSettings, teamsOf } from '../../src/lib/settings';
import { cleanGame, KEYS, load, PREFIX, write } from '../../src/lib/storage';
import { confirm, newGame, playing, playTurn, T0 } from './helpers';
import { startRound } from '../../src/lib/game';

class MemoryStorage {
  map = new Map<string, string>();
  get length() { return this.map.size; }
  clear() { this.map.clear(); }
  key(i: number) { return [...this.map.keys()][i] ?? null; }
  getItem(k: string) { return this.map.get(k) ?? null; }
  setItem(k: string, v: string) { this.map.set(k, v); }
  removeItem(k: string) { this.map.delete(k); }
}

let storage: MemoryStorage;
beforeEach(() => (storage = new MemoryStorage()));
const copy = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

describe('saved games', () => {
  it('starts empty, without inventing a lost game', () => {
    expect(load(storage)).toEqual({ settings: defaultSettings(), game: null, played: {}, lostGame: false });
  });

  it('brings back every phase exactly as it was', () => {
    const review = playTurn(startRound(newGame()), [true, false, true, true, true]);
    for (const g of [newGame(), startRound(newGame()), review, confirm(review)]) {
      write(storage, KEYS.game, g);
      expect(load(storage).game).toEqual(g);
    }
  });

  it('brings back a running turn paused, with the time left when the app was last alive', () => {
    const g = tick(answer(playing(), true, T0 + 1000), T0 + 8000);
    write(storage, KEYS.game, g);
    const back = load(storage).game!;
    expect(back.turn!.clock).toEqual({ state: 'paused', left: 22_000 });
    expect(back.turn!.queue).toEqual(g.turn!.queue);
  });

  it('reports a damaged game instead of crashing', () => {
    const g = playing();
    const review = playTurn(startRound(newGame(2)), [true, false]);
    const broken: unknown[] = [
      { ...g, pile: [] }, { ...review, review: { ...review.review!, end: undefined } }, { ...review, review: { ...review.review!, back: { queue: [] } } },
      '{oops', { ...g, version: 9 }, { ...g, teams: [] }, { ...g, cards: [] }, { ...g, round: 4 }, { ...g, team: 7 }, { ...g, scores: [[1]] },
      { ...g, pile: ['inconnue'] }, { ...g, turn: null }, { ...g, turn: { ...g.turn!, queue: [] } }, { ...g, turn: { ...g.turn!, clock: { state: 'running' } } },
      { ...g, phase: 'verification' }, { ...g, misses: { inconnue: 1 } }, { ...g, bestTurn: { team: 5, found: 1 } }, 42, [],
    ];
    for (const b of broken) {
      storage.setItem(KEYS.game, typeof b === 'string' ? b : JSON.stringify(b));
      expect(load(storage), JSON.stringify(b).slice(0, 60)).toMatchObject({ game: null, lostGame: true });
    }
  });

  it('keeps the game when only the undo copy is damaged', () => {
    const g = copy({ ...confirm(playTurn(startRound(newGame()), [true, true, false, false, false])) });
    (g.before as { round: number }).round = 12;
    expect(cleanGame(g)).toMatchObject({ phase: 'passage', before: null });
  });

  it('removes the game when it is over, and only uses its own keys', () => {
    storage.setItem('gym-tracker:data', 'untouched');
    write(storage, KEYS.game, startTurn(startRound(newGame()), T0));
    write(storage, KEYS.game, null);
    write(storage, KEYS.settings, defaultSettings());
    expect(storage.getItem(KEYS.game)).toBeNull();
    expect(storage.getItem('gym-tracker:data')).toBe('untouched');
    expect([...storage.map.keys()].filter((k) => k !== 'gym-tracker:data').every((k) => k.startsWith(PREFIX))).toBe(true);
  });

  it('says so when the phone refuses to save', () => {
    storage.setItem = () => { throw new Error('QuotaExceededError'); };
    expect(write(storage, KEYS.settings, {})).toBe(false);
  });
});

describe('settings', () => {
  it('replaces damaged values one by one', () => {
    expect(cleanSettings({ skin: 'neon', seconds: 31, count: 60, themes: ['lieux', 'rien'], teamCount: 99, sound: 'oui', names: ['Les Pros', 4], games: -2 })).toEqual({
      ...defaultSettings(), skin: 'neon', count: 60, themes: ['lieux'], names: ['Les Pros', '', '', '', '', ''],
    });
    expect(cleanSettings(null)).toEqual(defaultSettings());
    expect(cleanSettings({ themes: [] }).themes).toEqual(defaultSettings().themes);
  });

  it('uses the default name when a team name is empty', () => {
    expect(teamsOf({ teamCount: 3, names: ['Les Pros', '  ', ''] }).map((t) => t.name)).toEqual(['Les Pros', 'Les Fraises', 'Les Avocats']);
  });

  it('ignores a damaged list of played cards', () => {
    storage.setItem(KEYS.played, JSON.stringify({ a: 1, b: 'x', c: 0 }));
    expect(load(storage).played).toEqual({ a: 1 });
    storage.setItem(KEYS.played, '[1,2]');
    expect(load(storage).played).toEqual({});
  });
});
