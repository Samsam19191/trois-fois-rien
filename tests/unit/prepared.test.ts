import { describe, expect, it } from 'vitest';
import { CARDS, THEME_IDS, type ThemeId } from '../../src/lib/cards';
import { cardsOf, drawPrepared, listMessage, PARTS, redraw } from '../../src/lib/prepared';
import { PREPARED_IDS } from '../../src/lib/prepared-ids';
import { cleanSettings, COUNTS, defaultSettings } from '../../src/lib/settings';
import { keyWords } from '../../src/lib/text';
import { seeded } from './helpers';

const all = { themes: THEME_IDS, level: 'normal' as const };
const preparedCards = () => cardsOf(CARDS, PREPARED_IDS);
const sorted = (ids: string[]) => [...ids].sort();

describe('prepared cards', () => {
  it('fill the longest game with different cards that all exist', () => {
    expect(new Set(PREPARED_IDS).size).toBe(Math.max(...COUNTS));
    expect(preparedCards().map((c) => c.id)).toEqual(PREPARED_IDS);
  });

  it('look like a normal draw at every length: every theme, and no two cards sharing a word', () => {
    for (const count of COUNTS) {
      const cards = preparedCards().slice(0, count);
      expect(new Set(cards.map((c) => c.theme)).size, String(count)).toBe(THEME_IDS.length);
    }
    const words = preparedCards().flatMap((c) => [...new Set(keyWords(c.text))]);
    expect(new Set(words).size).toBe(words.length);
  });
});

describe('drawing a prepared game', () => {
  it('uses exactly the first cards of the list, whatever was played before and whatever the level', () => {
    const played = Object.fromEntries(PREPARED_IDS.map((id) => [id, 3]));
    for (const level of ['normal', 'facile'] as const) {
      for (const count of COUNTS) {
        const ids = drawPrepared(CARDS, PREPARED_IDS, { ...all, level, count }, played, seeded(count)).map((c) => c.id);
        expect(sorted(ids)).toEqual(sorted(PREPARED_IDS.slice(0, count)));
        expect(ids).not.toEqual(PREPARED_IDS.slice(0, count));
      }
    }
  });

  it('respects the themes, and completes the game with other cards', () => {
    const drawn = drawPrepared(CARDS, PREPARED_IDS, { themes: ['animaux', 'lieux'], level: 'normal', count: 20 }, {}, seeded(1));
    expect(new Set(drawn.map((c) => c.id)).size).toBe(20);
    expect(drawn.every((c) => ['animaux', 'lieux'].includes(c.theme))).toBe(true);
    const known = preparedCards().filter((c) => ['animaux', 'lieux'].includes(c.theme));
    expect(drawn.map((c) => c.id)).toEqual(expect.arrayContaining(known.map((c) => c.id)));
  });

  it('is off unless it was clearly switched on', () => {
    expect(cleanSettings({}).prepared).toBe(false);
    expect(cleanSettings({ prepared: 'oui' }).prepared).toBe(false);
    expect(cleanSettings({ prepared: true }).prepared).toBe(true);
  });
});

describe('changing the list', () => {
  const parts = (ids: string[]) => PARTS.map(({ from, to }) => ids.slice(from, to));
  const themesOf = (ids: string[]) => new Set(cardsOf(CARDS, ids).map((c) => c.theme));

  it('replaces one part with new cards and leaves the others untouched', () => {
    PARTS.forEach((part, n) => {
      const ids = redraw(CARDS, PREPARED_IDS, [part], THEME_IDS, {}, seeded(n));
      expect(new Set(ids).size).toBe(60);
      parts(ids).forEach((cards, i) => {
        if (i !== n) expect(cards).toEqual(parts(PREPARED_IDS)[i]);
        else expect(cards.filter((id) => PREPARED_IDS.includes(id))).toEqual([]);
      });
    });
  });

  it('replaces the whole list, and each part still mixes the themes without two cards sharing a word', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const ids = redraw(CARDS, PREPARED_IDS, PARTS, THEME_IDS, {}, seeded(seed));
      expect(new Set([...ids, ...PREPARED_IDS]).size).toBe(120);
      for (const part of parts(ids)) expect(themesOf(part).size).toBeGreaterThanOrEqual(8);
      const words = cardsOf(CARDS, ids).flatMap((c) => [...new Set(keyWords(c.text))]);
      expect(new Set(words).size).toBe(words.length);
    }
  });

  it('only draws from the chosen themes, and any single theme is enough, again and again', () => {
    for (const theme of THEME_IDS) {
      let ids = PREPARED_IDS;
      for (let round = 1; round <= 5; round++) {
        ids = redraw(CARDS, ids, PARTS, [theme], {}, seeded(round));
        expect(new Set(ids).size, theme).toBe(60);
        expect([...themesOf(ids)]).toEqual([theme]);
      }
    }
    const mixed = redraw(CARDS, PREPARED_IDS, [PARTS[1]], ['animaux', 'table'] as ThemeId[], {}, seeded(1));
    expect(themesOf(mixed.slice(20, 30))).toEqual(new Set(['animaux', 'table']));
  });

  it('prefers cards never seen on this phone', () => {
    const played = Object.fromEntries(CARDS.slice(0, 2000).map((c) => [c.id, 1]));
    const ids = redraw(CARDS, PREPARED_IDS, PARTS, THEME_IDS, played, seeded(1));
    expect(ids.filter((id) => played[id])).toEqual([]);
  });

  it('is saved, and survives a card removed by an app update', () => {
    const ids = redraw(CARDS, PREPARED_IDS, PARTS, THEME_IDS, {}, seeded(3));
    expect(cleanSettings({ secretCards: ids, secretThemes: ['lieux'] })).toMatchObject({ secretCards: ids, secretThemes: ['lieux'] });
    expect(cleanSettings({ secretCards: [...ids.slice(0, 5), 'disparue', ids[0], 4, ...ids.slice(5)] }).secretCards).toEqual(ids);
    for (const damaged of [[], 'abc', ['disparue'], null]) {
      expect(cleanSettings({ secretCards: damaged, secretThemes: damaged })).toEqual(defaultSettings());
    }
    // One card short: the game is completed, and changing the last part fills the list again.
    const short = ids.slice(0, 59);
    expect(drawPrepared(CARDS, short, { ...all, count: 60 }, {}, seeded(1))).toHaveLength(60);
    expect(redraw(CARDS, short, [PARTS[3]], THEME_IDS, {}, seeded(1))).toHaveLength(60);
  });

  it('can be sent as a numbered message, with who or what each card is', () => {
    const lines = listMessage(preparedCards()).split('\n');
    expect(lines.slice(0, 3)).toEqual(['Dans toutes les parties', '1. Philippe Katerine (Chanteur, «\u00a0Louxor j’adore\u00a0»)', '2. Boule de cristal']);
    expect(lines).toContain('En plus, à partir de 30 cartes');
    expect(lines.filter((l) => /^\d+\. /.test(l))).toHaveLength(60);
    expect(lines.at(-1)).toMatch(/^60\. Gérard Jugnot/);
  });
});
