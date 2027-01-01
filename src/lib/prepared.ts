import type { Card, ThemeId } from './cards';
import { drawCards, eligible, type DrawOptions, type Played } from './draw';
import { shuffle, type Rng } from './random';
import { COUNTS } from './settings';
import { keyWords } from './text';

/** The list is cut where the possible game lengths end: a game of 30 cards uses the first two parts. */
export interface Part {
  from: number;
  to: number;
}
export const PARTS: Part[] = COUNTS.map((to, i) => ({ from: i ? COUNTS[i - 1] : 0, to }));

export const partTitle = ({ from, to }: Part): string => (from ? `En plus, à partir de ${to} cartes` : 'Dans toutes les parties');

export function cardsOf(cards: readonly Card[], ids: readonly string[]): Card[] {
  const byId = new Map(cards.map((c) => [c.id, c]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}

/**
 * The themes are respected, since a card from an unticked theme would look odd at the table: the game is then completed
 * with a normal draw. The level is not, because nobody can tell it from the card.
 */
export function drawPrepared(cards: readonly Card[], ids: readonly string[], options: DrawOptions, played: Played, rng: Rng): Card[] {
  const known = cardsOf(cards, ids).filter((c) => options.themes.includes(c.theme)).slice(0, options.count);
  const used = new Set(known.map((c) => c.id));
  const others = drawCards(cards.filter((c) => !used.has(c.id)), { ...options, count: options.count - known.length }, played, rng);
  // The final screen lists the cards of the game: they must not appear in the order of the list.
  return shuffle([...known, ...others], rng);
}

/**
 * Replaces the given parts of the list with cards that were nowhere in it, and leaves the other parts as they are.
 * Each part is drawn like a game of its own, so it mixes the themes whatever the number of cards played.
 */
export function redraw(cards: readonly Card[], ids: readonly string[], parts: readonly Part[], themes: readonly ThemeId[], played: Played, rng: Rng): string[] {
  const replaced = (i: number) => parts.some(({ from, to }) => i >= from && i < to);
  const words = new Set(cardsOf(cards, ids.filter((_, i) => !replaced(i))).flatMap((c) => keyWords(c.text)));
  const used = new Set(ids);
  const drawn = new Map<Part, string[]>();
  for (const part of parts) {
    const options = { themes, level: 'normal' as const, count: part.to - part.from };
    const fresh = cards.filter((c) => !used.has(c.id));
    const distinct = fresh.filter((c) => !keyWords(c.text).some((w) => words.has(w)));
    const chosen = drawCards(eligible(distinct, options).length >= options.count ? distinct : fresh, options, played, rng);
    for (const c of chosen) {
      used.add(c.id);
      keyWords(c.text).forEach((w) => words.add(w));
    }
    drawn.set(part, chosen.map((c) => c.id));
  }
  return PARTS.flatMap((part) => drawn.get(part) ?? ids.slice(part.from, part.to));
}

/** The list as a message for whoever has to learn it too. */
export function listMessage(cards: readonly Card[]): string {
  return PARTS.map((part) => {
    const lines = cards.slice(part.from, part.to).map((c, i) => `${part.from + i + 1}. ${c.text}${c.hint ? ` (${c.hint})` : ''}`);
    return [partTitle(part), ...lines].join('\n');
  }).join('\n\n');
}
