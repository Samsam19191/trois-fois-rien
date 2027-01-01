import { describe, expect, it } from 'vitest';
import { CARDS, THEME_IDS } from '../../src/lib/cards';
import { drawPrepared, preparedCards } from '../../src/lib/prepared';
import { PREPARED_IDS } from '../../src/lib/prepared-ids';
import { cleanSettings, COUNTS } from '../../src/lib/settings';
import { keyWords } from '../../src/lib/text';
import { seeded } from './helpers';

const all = { themes: THEME_IDS, level: 'normal' as const };
const sorted = (ids: string[]) => [...ids].sort();

describe('prepared cards', () => {
  it('fill the longest game with different cards that all exist', () => {
    expect(new Set(PREPARED_IDS).size).toBe(Math.max(...COUNTS));
    expect(preparedCards(CARDS).map((c) => c.id)).toEqual(PREPARED_IDS);
  });

  it('look like a normal draw at every length: every theme, and no two cards sharing a word', () => {
    for (const count of COUNTS) {
      const cards = preparedCards(CARDS).slice(0, count);
      expect(new Set(cards.map((c) => c.theme)).size, String(count)).toBe(THEME_IDS.length);
    }
    const words = preparedCards(CARDS).flatMap((c) => [...new Set(keyWords(c.text))]);
    expect(new Set(words).size).toBe(words.length);
  });
});

describe('drawing a prepared game', () => {
  it('uses exactly the first cards of the list, whatever was played before and whatever the level', () => {
    const played = Object.fromEntries(PREPARED_IDS.map((id) => [id, 3]));
    for (const level of ['normal', 'facile'] as const) {
      for (const count of COUNTS) {
        const ids = drawPrepared(CARDS, { ...all, level, count }, played, seeded(count)).map((c) => c.id);
        expect(sorted(ids)).toEqual(sorted(PREPARED_IDS.slice(0, count)));
        expect(ids).not.toEqual(PREPARED_IDS.slice(0, count));
      }
    }
  });

  it('respects the themes, and completes the game with other cards', () => {
    const drawn = drawPrepared(CARDS, { themes: ['animaux', 'lieux'], level: 'normal', count: 20 }, {}, seeded(1));
    expect(new Set(drawn.map((c) => c.id)).size).toBe(20);
    expect(drawn.every((c) => ['animaux', 'lieux'].includes(c.theme))).toBe(true);
    const known = preparedCards(CARDS).filter((c) => ['animaux', 'lieux'].includes(c.theme));
    expect(drawn.map((c) => c.id)).toEqual(expect.arrayContaining(known.map((c) => c.id)));
  });

  it('is off unless it was clearly switched on', () => {
    expect(cleanSettings({}).prepared).toBe(false);
    expect(cleanSettings({ prepared: 'oui' }).prepared).toBe(false);
    expect(cleanSettings({ prepared: true }).prepared).toBe(true);
  });
});
