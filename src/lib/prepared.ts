import type { Card } from './cards';
import { drawCards, type DrawOptions, type Played } from './draw';
import { PREPARED_IDS } from './prepared-ids';
import { shuffle, type Rng } from './random';

export function preparedCards(cards: readonly Card[]): Card[] {
  const byId = new Map(cards.map((c) => [c.id, c]));
  return PREPARED_IDS.flatMap((id) => byId.get(id) ?? []);
}

/**
 * The themes are respected, since a card from an unticked theme would look odd at the table: the game is then completed
 * with a normal draw. The level is not, because nobody can tell it from the card.
 */
export function drawPrepared(cards: readonly Card[], options: DrawOptions, played: Played, rng: Rng): Card[] {
  const known = preparedCards(cards).filter((c) => options.themes.includes(c.theme)).slice(0, options.count);
  const ids = new Set(known.map((c) => c.id));
  const others = drawCards(cards.filter((c) => !ids.has(c.id)), { ...options, count: options.count - known.length }, played, rng);
  // The final screen lists the cards of the game: they must not appear in the order of the list above.
  return shuffle([...known, ...others], rng);
}
