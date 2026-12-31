// Checks the card lists in src/cards for the mistakes that are easy to make by hand.
// Errors make the script fail; "à relire" lines are pairs to judge by eye. Run: npm run cards
import { readdirSync, readFileSync } from 'node:fs';

const dir = new URL('../src/cards/', import.meta.url);
const cards = [];
const errors = [];
const review = [];

const slug = (s) =>
  s
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const STOP = new Set('le la les l un une des du de d a au aux en et est sur dans ou the of saint son sa ses pas ne se s qui que il elle'.split(' '));
const words = (s) => slug(s).split('-').filter((w) => w.length > 1 && !STOP.has(w));

for (const file of readdirSync(dir).filter((f) => f.endsWith('.txt'))) {
  const theme = file.replace('.txt', '');
  let level = null;
  readFileSync(new URL(file, dir), 'utf8')
    .split('\n')
    .forEach((line, i) => {
      const at = `${file}:${i + 1}`;
      if (!line.trim()) return;
      if (line.startsWith('#')) {
        level = line.slice(1).trim();
        if (!['facile', 'normal'].includes(level)) errors.push(`${at} niveau inconnu : ${line}`);
        return;
      }
      if (!level) errors.push(`${at} carte avant le premier niveau`);
      const [text, hint = '', ...rest] = line.split('|').map((x) => x.trim());
      if (rest.length) errors.push(`${at} trop de colonnes`);
      if (!text) errors.push(`${at} carte vide`);
      if (/[—–\t]|\s{2}| $/.test(line)) errors.push(`${at} tiret long, tabulation ou espaces en trop : ${line}`);
      if (/[“”"’]/.test(line)) errors.push(`${at} utiliser ' et « » : ${line}`);
      if ((line.match(/«/g) ?? []).length !== (line.match(/»/g) ?? []).length) errors.push(`${at} guillemets : ${line}`);
      if (text.length > 48) errors.push(`${at} carte trop longue (${text.length}) : ${text}`);
      if (hint.length > 56) errors.push(`${at} indice trop long (${hint.length}) : ${hint}`);
      if (/^[a-zà-ÿ]/.test(text)) errors.push(`${at} majuscule manquante : ${text}`);
      if (/^[a-zà-ÿ]/.test(hint)) errors.push(`${at} majuscule manquante : ${hint}`);
      if (/[.]$/.test(hint)) errors.push(`${at} point final inutile : ${hint}`);
      cards.push({ at, theme, level, text, hint, id: slug(text), words: words(text) });
    });
}

const byId = new Map();
for (const c of cards) {
  if (byId.has(c.id)) errors.push(`${c.at} doublon de ${byId.get(c.id).at} : ${c.text}`);
  byId.set(c.id, c);
}

// Same meaningful words in another order or with an article, a plural or an extra word.
const stem = (w) => w.replace(/(s|x)$/, '');
const keys = cards.map((c) => new Set(c.words.map(stem)));
for (let i = 0; i < cards.length; i++) {
  if (!keys[i].size) continue;
  for (let j = i + 1; j < cards.length; j++) {
    const [small, big] = keys[i].size <= keys[j].size ? [keys[i], keys[j]] : [keys[j], keys[i]];
    if (small.size && [...small].every((w) => big.has(w))) review.push(`${cards[i].text} (${cards[i].theme}) / ${cards[j].text} (${cards[j].theme})`);
  }
}

const table = {};
for (const c of cards) {
  table[c.theme] ??= { facile: 0, normal: 0, total: 0 };
  table[c.theme][c.level]++;
  table[c.theme].total++;
}
console.table(table);
console.log(`${cards.length} cartes, ${new Set(cards.map((c) => c.id)).size} différentes`);
if (process.argv.includes('--relire')) console.log(`\nÀ relire (${review.length}) :\n${review.join('\n')}`);
if (errors.length) {
  console.error(`\n${errors.length} erreurs :\n${errors.join('\n')}`);
  process.exit(1);
}
