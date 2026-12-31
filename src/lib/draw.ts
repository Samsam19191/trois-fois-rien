import type { Card, Level, ThemeId } from './cards';
import { shuffle, type Rng } from './random';
import { keyWords } from './text';

/** For each card already shown on this phone, the number of the game it was last shown in. */
export type Played = Record<string, number>;

export interface DrawOptions {
  themes: readonly ThemeId[];
  /** 'facile' keeps only the easy cards, 'normal' uses everything. */
  level: Level;
  count: number;
}

export function eligible(cards: readonly Card[], { themes, level }: Pick<DrawOptions, 'themes' | 'level'>): Card[] {
  return cards.filter((c) => themes.includes(c.theme) && (level === 'normal' || c.level === 'facile'));
}

/**
 * Picks the cards of a game: never-seen cards first, then the ones seen longest ago.
 * Within that, every theme is represented in proportion to what it has left, and two cards sharing
 * an important word ("Vache", "Traire une vache") are kept out of the same game when possible.
 */
export function drawCards(cards: readonly Card[], options: DrawOptions, played: Played, rng: Rng): Card[] {
  const byAge = new Map<number, Card[]>();
  for (const c of eligible(cards, options)) {
    const age = played[c.id] ?? 0;
    byAge.set(age, [...(byAge.get(age) ?? []), c]);
  }

  const chosen: Card[] = [];
  const usedWords = new Set<string>();
  const take = (c: Card) => {
    chosen.push(c);
    keyWords(c.text).forEach((w) => usedWords.add(w));
  };

  for (const age of [...byAge.keys()].sort((a, b) => a - b)) {
    const tooClose: Card[] = [];
    for (const c of spread(byAge.get(age)!, rng)) {
      if (chosen.length >= options.count) break;
      if (keyWords(c.text).some((w) => usedWords.has(w))) tooClose.push(c);
      else take(c);
    }
    for (const c of tooClose) {
      if (chosen.length >= options.count) break;
      take(c);
    }
    if (chosen.length >= options.count) break;
  }
  return shuffle(chosen, rng);
}

/** Random order in which any first N cards contain each theme in proportion to its size. */
function spread(cards: readonly Card[], rng: Rng): Card[] {
  const byTheme = new Map<ThemeId, Card[]>();
  for (const c of cards) {
    const list = byTheme.get(c.theme);
    if (list) list.push(c);
    else byTheme.set(c.theme, [c]);
  }
  return [...byTheme.values()]
    .flatMap((list) => shuffle(list, rng).map((card, i) => ({ card, at: (i + rng()) / list.length })))
    .sort((a, b) => a.at - b.at)
    .map((x) => x.card);
}

export function unseenCount(cards: readonly Card[], options: Pick<DrawOptions, 'themes' | 'level'>, played: Played): number {
  return eligible(cards, options).filter((c) => !played[c.id]).length;
}
