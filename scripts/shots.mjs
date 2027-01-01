// Takes a picture of every screen, to check the design by eye. Run with a preview server up (npm run preview):
//   node scripts/shots.mjs <output folder> [skin] [width] [height]
import { devices, webkit } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const [out, skin = 'acidule', width = '393', height = '852'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const URL = process.env.URL ?? 'http://localhost:4273/trois-fois-rien/';

const NAMES = [
  ['Vendre la peau de l’ours avant de l’avoir tué', 'Se réjouir trop tôt', 'expressions'],
  ['Louis de Funès', 'Acteur, «\u00a0Le Gendarme de Saint-Tropez\u00a0»', 'vedettes'],
  ['Girafe', '', 'animaux'],
  ['Assurancetourix', 'Barde gaulois qu’on ligote', 'personnages'],
  ['Présentateur météo', '', 'metiers'],
  ['Astérix et Obélix\u00a0: Mission Cléopâtre', 'Film avec Numérobis', 'ecrans'],
  ['La tour Eiffel', 'La grande dame de fer', 'lieux'],
  ['Fondue savoyarde', '', 'table'],
  ['Faire un bonhomme de neige', '', 'activites'],
  ['Appareil photo', '', 'objets'],
  ['Marie Curie', 'Physicienne, deux prix Nobel', 'histoire'],
  ['Dromadaire', '', 'animaux'],
];
const cards = NAMES.map(([text, hint, theme], i) => ({ id: `c${i}`, text, hint, theme }));
const ids = cards.map((c) => c.id);
const TEAMS = [['Les Citrons', '🍋', '#ffe14d'], ['Mamie et compagnie', '🍓', '#ff7a8a'], ['Les Avocats', '🥑', '#8fdc6b']].map(([name, emoji, color]) => ({ name, emoji, color }));
const base = {
  version: 1, number: 1, seconds: 30, firstTeam: 0, teams: TEAMS, cards, phase: 'manche', round: 1, team: 1, pile: ids,
  scores: [[5, 0, 0], [4, 0, 0], [3, 0, 0]], turn: null, review: null, misses: { c0: 4 }, bestTurn: { team: 1, round: 1, found: 5 }, before: null,
};
const turn = (queue, left = 17_400, log = []) => ({ phase: 'tour', turn: { clock: { state: 'paused', left }, queue, log } });
const log = [{ card: 'c1', found: true }, { card: 'c4', found: false }, { card: 'c2', found: true }];
const mid = [[5, 6, 0], [4, 3, 0], [3, 3, 0]];
const full = [[5, 6, 2], [4, 3, 7], [3, 3, 3]];

const resume = (p) => p.getByRole('button', { name: 'Reprendre' }).click();
const open = (name) => (p) => p.getByRole('button', { name }).first().click();
const down = async (p) => p.locator('.scroll').evaluate((el) => el.scrollTo(0, 9999));

const secret = async (p) => {
  await p.waitForTimeout(520);
  for (const n of [3, 3, 3, 1]) await p.locator(`.logo-marks .mark-${n}`).click();
};

/** [name, saved game or null, action before the picture] */
const SHOTS = [
  ['accueil', null],
  ['accueil-reprise', { ...base, touchedAt: 1 }],
  ['regles', null, open('Règles')],
  ['regles-bas', null, async (p) => { await open('Règles')(p); await down(p); }],
  ['secret', null, secret],
  ['secret-bas', null, async (p) => { await secret(p); await down(p); }],
  ['secret-change', null, async (p) => { await secret(p); await p.getByRole('button', { name: 'Vedettes' }).click(); await p.getByRole('button', { name: 'Changer toute la liste' }).click(); await p.getByRole('button', { name: 'Envoyer' }).scrollIntoViewIfNeeded(); }],
  ['accueil-secret', null, async (p) => { await secret(p); await p.getByRole('switch').click(); await p.getByRole('button', { name: 'Retour' }).click(); }],
  ['reglages', null, open('Réglages')],
  ['reglages-bas', null, async (p) => { await open('Réglages')(p); await down(p); }],
  ['preparation', null, open('Nouvelle partie')],
  ['preparation-bas', null, async (p) => { await open('Nouvelle partie')(p); await down(p); }],
  ['manche-1', base],
  ['passage', { ...base, phase: 'passage', before: { ...base, phase: 'verification', review: { end: 'temps', attempts: log, last: null } } }],
  ['menu', { ...base, phase: 'passage' }, open('Menu')],
  ['decompte', { ...base, phase: 'passage' }, async (p) => { await p.waitForTimeout(520); await open('parti')(p); }],
  ['carte-longue', { ...base, ...turn(['c0', 'c3'], 17_400, log) }, resume],
  ['carte-mot-long', { ...base, ...turn(['c3', 'c5'], 17_400, log) }, resume],
  ['carte-urgence', { ...base, ...turn(['c5', 'c3'], 4300, log) }, resume],
  ['carte-manche-2', { ...base, round: 2, scores: mid, ...turn(['c1', 'c3']) }, resume],
  ['carte-manche-3', { ...base, round: 3, scores: full, ...turn(['c2', 'c3']) }, resume],
  ['pause', { ...base, ...turn(['c0'], 12_000) }],
  ['temps-ecoule', { ...base, ...turn(['c0'], 60, log) }, async (p) => { await resume(p); await p.locator('.time-up').waitFor(); }],
  ['verification', { ...base, phase: 'verification', review: { end: 'temps', attempts: [...log, { card: 'c0', found: false }], last: 3 } }],
  ['faute', { ...base, phase: 'verification', review: { end: 'faute', attempts: [{ card: 'c1', found: true }, { card: 'c5', found: false }], last: 1, back: turn(['c5']).turn } }],
  ['fin-manche-1', { ...base, phase: 'bilan', pile: [] }],
  ['manche-2', { ...base, round: 2 }],
  ['manche-3', { ...base, round: 3, scores: mid }],
  ['fin-manche-3', { ...base, round: 3, phase: 'bilan', pile: [], scores: full }, async (p) => p.waitForTimeout(500)],
  ['resultat', { ...base, round: 3, phase: 'bilan', pile: [], scores: full }, async (p) => { await p.waitForTimeout(520); await open('Voir le résultat')(p); }],
  ['egalite', { ...base, round: 3, phase: 'bilan', pile: [], scores: [[5, 6, 2], [4, 3, 6], [3, 3, 3]] }, async (p) => { await p.waitForTimeout(520); await open('Voir le résultat')(p); }],
  ['remplacer', { ...base, touchedAt: 1 }, async (p) => { await open('Nouvelle partie')(p); await open('Commencer')(p); }],
];

const browser = await webkit.launch();
const problems = [];
const queue = SHOTS.map((s, i) => [i + 1, ...s]);
await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const [n, name, game, act] = next;
      const context = await browser.newContext({ ...devices['iPhone 15 Pro'], viewport: { width: +width, height: +height }, deviceScaleFactor: 1, locale: 'fr-FR' });
      const page = await context.newPage();
      page.on('pageerror', (e) => problems.push(`${name} : ${e}`));
      await page.addInitScript(([settings, saved]) => {
        localStorage.setItem('trois-fois-rien:reglages', settings);
        if (saved) localStorage.setItem('trois-fois-rien:partie', saved);
      }, [JSON.stringify({ skin, teamCount: 3 }), game && JSON.stringify({ touchedAt: Date.now(), ...game })]);
      await page.goto(URL);
      await act?.(page);
      await page.waitForTimeout(300);
      // Nothing may be cut off or overflow sideways, and every text must be in proper French typography.
      problems.push(...(await page.evaluate((name) => {
        const bad = [];
        if (document.documentElement.scrollWidth > innerWidth) bad.push(`${name} : déborde sur le côté`);
        for (const el of document.querySelectorAll('button, h1, h2, p, li, td, th, span')) {
          const r = el.getBoundingClientRect();
          if (r.width && (r.left < -1 || r.right > innerWidth + 1) && !el.closest('.confetti')) bad.push(`${name} : « ${el.textContent.slice(0, 30)} » sort de l'écran`);
        }
        const text = document.body.innerText;
        for (const m of text.matchAll(/.{0,12}(?:'| [!?:;»]|« ).{0,12}/g)) bad.push(`${name} : typographie « ${m[0]} »`);
        return bad;
      }, name)));
      await page.screenshot({ path: `${out}/${String(n).padStart(2, '0')}-${name}.png` });
      await context.close();
    }
  }),
);
await browser.close();
console.log(problems.length ? problems.join('\n') : `${SHOTS.length} écrans, aucun problème`);
