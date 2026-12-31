const NBSP = '\u00a0';

/** Real apostrophes and the non-breaking spaces French needs around « » and before ! ? : ; */
export function typo(s: string): string {
  return s
    .replace(/'/g, '’')
    .replace(/« /g, `«${NBSP}`)
    .replace(/ »/g, `${NBSP}»`)
    .replace(/ ([!?:;])/g, `${NBSP}$1`)
    .replace(/(\d) (s|min|cartes?|points?)\b/g, `$1${NBSP}$2`);
}

export function slug(s: string): string {
  return s
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

const SMALL_WORDS = new Set(
  'le la les un une des du de au aux en et est sur dans ou the of son sa ses pas ne se qui que il elle faire avoir etre prendre passer'.split(' '),
);

/** The words that identify a card, without articles or plurals, to avoid "Vache" and "Traire une vache" in one game. */
export function keyWords(s: string): string[] {
  return slug(s)
    .split('-')
    .filter((w) => w.length > 2 && !SMALL_WORDS.has(w))
    .map((w) => w.replace(/[sx]$/, ''));
}

/** "2 800": French groups thousands with a narrow space. */
export function number(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+$)/g, '\u202f');
}

export function plural(n: number, one: string, many = `${one}s`): string {
  // French uses the singular for 0 and 1.
  return `${number(n)}\u00a0${Math.abs(n) < 2 ? one : many}`;
}

/** Font size, in % of the card's width, that lets the longest word and the whole name fit. */
export function nameSize(text: string): number {
  const longest = Math.max(...text.split(/[\s-]/).map((w) => w.length));
  return Math.min(17, 142 / longest, 76 / Math.sqrt(text.length));
}
