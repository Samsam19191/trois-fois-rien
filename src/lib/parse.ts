import { slug, typo } from './text';

export type Level = 'facile' | 'normal';

/** One card per line: "Nom | indice". A "# facile" or "# normal" line sets the level of the cards below it. */
export function parseCards<T extends string>(theme: T, source: string): { id: string; text: string; hint: string; theme: T; level: Level }[] {
  const cards = [];
  let level: Level = 'normal';
  for (const line of source.split('\n')) {
    if (!line.trim()) continue;
    if (line.startsWith('#')) {
      level = line.slice(1).trim() === 'facile' ? 'facile' : 'normal';
      continue;
    }
    const [text, hint = ''] = line.split('|').map((x) => x.trim());
    cards.push({ id: slug(text), text: typo(text), hint: typo(hint), theme, level });
  }
  return cards;
}
