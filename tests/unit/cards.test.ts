import { describe, expect, it } from 'vitest';
import { CARDS, parseCards, THEME_IDS, THEMES } from '../../src/lib/cards';
import { drawCards, eligible, unseenCount, type Played } from '../../src/lib/draw';
import { keyWords, plural, typo } from '../../src/lib/text';
import { seeded } from './helpers';

const all = { themes: THEME_IDS, level: 'normal' as const };

describe('card list', () => {
  it('is large, and every theme alone can fill the longest game', () => {
    expect(CARDS.length).toBeGreaterThan(1500);
    for (const t of THEMES) expect(CARDS.filter((c) => c.theme === t.id).length, t.name).toBeGreaterThanOrEqual(100);
  });

  it('has a unique id and a text that fits on every card', () => {
    expect(new Set(CARDS.map((c) => c.id)).size).toBe(CARDS.length);
    for (const c of CARDS) {
      expect(c.id).toMatch(/^[a-z0-9-]+$/);
      expect(c.text.length, c.text).toBeLessThanOrEqual(48);
      expect(c.hint.length, c.hint).toBeLessThanOrEqual(56);
      expect(c.text + c.hint, c.text).not.toMatch(/[—–"']/);
    }
  });

  it('reads levels, hints and typography from the source files', () => {
    expect(parseCards('lieux', "# facile\nL'île | « Oh ! »\n\n# normal\nPhare\n")).toEqual([
      { id: 'l-ile', text: 'L’île', hint: '«\u00a0Oh\u00a0!\u00a0»', theme: 'lieux', level: 'facile' },
      { id: 'phare', text: 'Phare', hint: '', theme: 'lieux', level: 'normal' },
    ]);
  });
});

describe('text helpers', () => {
  it('uses the French singular for 0 and 1', () => {
    expect([plural(0, 'point'), plural(1, 'point'), plural(2, 'point')]).toEqual(['0\u00a0point', '1\u00a0point', '2\u00a0points']);
  });

  it('groups thousands with a narrow space', () => {
    expect([plural(999, 'carte'), plural(2800, 'carte'), plural(12800, 'carte')]).toEqual(['999\u00a0cartes', '2\u202f800\u00a0cartes', '12\u202f800\u00a0cartes']);
  });

  it('never separates a number, or ! and ?, from the word before', () => {
    expect(typo("C'est parti ! Encore 30 s ?")).toBe('C’est parti\u00a0! Encore 30\u00a0s\u00a0?');
  });

  it('finds the words that make two cards too close', () => {
    expect(keyWords('Traire une vache')).toContain('vache');
    expect(keyWords('Les Trois Petits Cochons')).toContain('cochon');
  });
});

describe('drawing cards', () => {
  it('gives the requested number of different cards, only from the chosen themes and level', () => {
    const drawn = drawCards(CARDS, { themes: ['animaux', 'lieux'], level: 'facile', count: 40 }, {}, seeded(1));
    expect(new Set(drawn.map((c) => c.id)).size).toBe(40);
    expect(drawn.every((c) => ['animaux', 'lieux'].includes(c.theme) && c.level === 'facile')).toBe(true);
  });

  it('mixes every theme in each game', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const themes = new Set(drawCards(CARDS, { ...all, count: 40 }, {}, seeded(seed)).map((c) => c.theme));
      expect(themes.size).toBe(THEME_IDS.length);
    }
  });

  it('never repeats a card before the whole box has been played', () => {
    const played: Played = {};
    const games = Math.floor(CARDS.length / 40);
    const rng = seeded(7);
    for (let game = 1; game <= games; game++) {
      const drawn = drawCards(CARDS, { ...all, count: 40 }, played, rng);
      expect(drawn.filter((c) => played[c.id])).toEqual([]);
      drawn.forEach((c) => (played[c.id] = game));
    }
    const left = unseenCount(CARDS, all, played);
    expect(left).toBe(CARDS.length - games * 40);
    // The next game uses what is left, then the cards from the oldest game.
    const next = drawCards(CARDS, { ...all, count: 40 }, played, rng);
    expect(next).toHaveLength(40);
    expect(next.filter((c) => !played[c.id])).toHaveLength(left);
    expect(next.filter((c) => played[c.id]).every((c) => played[c.id] === 1)).toBe(true);
  });

  it('keeps cards that share a word out of the same game', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const words = drawCards(CARDS, { ...all, count: 60 }, {}, seeded(seed)).flatMap((c) => [...new Set(keyWords(c.text))]);
      expect(new Set(words).size).toBe(words.length);
    }
  });

  it('returns what exists when a choice has too few cards', () => {
    const few = CARDS.slice(0, 7);
    expect(drawCards(few, { themes: THEME_IDS, level: 'normal', count: 40 }, {}, seeded(1))).toHaveLength(7);
    expect(eligible(CARDS, { themes: [], level: 'normal' })).toEqual([]);
  });
});
