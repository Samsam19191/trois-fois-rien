import { expect, test } from '@playwright/test';
import { answer, button, card, confirmTurn, hideApp, later, open, savedGame, smallGame, startTurn } from './helpers';

const NAMES = ['Lampe', 'Chaise', 'Ballon', 'Vélo'];

test('corriger une réponse pendant le tour, dans la vérification, puis après coup', async ({ page }) => {
  await open(page, { game: smallGame(NAMES) });
  await startTurn(page);
  await expect(button(page, 'Annuler la dernière réponse')).toBeDisabled();
  const first = await card(page).textContent();
  await answer(page, 'Passer');
  await expect(card(page)).not.toHaveText(first!);
  await button(page, 'Annuler la dernière réponse').click();
  await expect(card(page)).toHaveText(first!);
  await answer(page, 'Trouvé');
  await answer(page, 'Trouvé');
  await later(page, 30_000);
  await later(page, 1800);
  await expect(page.getByRole('heading', { name: '2 points' })).toBeVisible();
  await page.getByRole('checkbox', { name: new RegExp(first!) }).click();
  await expect(page.getByRole('heading', { name: '1 point' })).toBeVisible();
  await confirmTurn(page);
  expect((await savedGame(page)).scores[0][0]).toBe(1);

  await button(page, 'Corriger le tour précédent').click();
  await expect(page.locator('body')).not.toContainText(first!);
  await button(page, /Carte cachée.*Passée/).click();
  await page.getByRole('checkbox', { name: new RegExp(first!) }).click();
  await confirmTurn(page);
  expect((await savedGame(page)).scores[0][0]).toBe(2);
  await expect(page.getByRole('heading', { name: 'Les Fraises' })).toBeVisible();
});

test('un double appui ne répond pas à deux cartes', async ({ page }) => {
  await open(page, { game: smallGame(NAMES) });
  await startTurn(page);
  await later(page, 500);
  await button(page, /Trouvé/).dblclick();
  expect((await savedGame(page)).turn.log).toHaveLength(1);
});

test('fermer l’application en plein tour : la partie revient en pause, au même temps, sans montrer la carte @tailles', async ({ page }) => {
  await open(page, { game: smallGame(NAMES) });
  await startTurn(page);
  await answer(page, 'Trouvé');
  const onScreen = await card(page).textContent();
  await later(page, 9_000);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Pause' })).toBeVisible();
  await expect(page.getByText(/Les Citrons\s: encore 2[01]\ss/)).toBeVisible();
  await expect(page.locator('body')).not.toContainText(onScreen!);
  await later(page, 120_000);
  await button(page, 'Reprendre').click();
  await expect(card(page)).toHaveText(onScreen!);
  await expect(page.getByRole('timer')).toHaveText(/2[01]/);
  expect((await savedGame(page)).turn.log).toHaveLength(1);
});

test('verrouiller le téléphone met en pause, même pendant le compte à rebours', async ({ page }) => {
  await open(page, { game: smallGame(NAMES) });
  await later(page, 600);
  await button(page, /C’est parti/).click();
  await later(page, 800);
  await hideApp(page, true);
  await later(page, 5000);
  await expect(card(page)).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Les Citrons' })).toBeVisible();
  await hideApp(page, false);
  await startTurn(page);
  await later(page, 3000);
  await hideApp(page, true);
  await expect(page.getByRole('heading', { name: 'Pause' })).toBeVisible();
  await later(page, 60_000);
  await hideApp(page, false);
  await expect(page.getByText(/encore 27\ss/)).toBeVisible();
});

test('quitter puis reprendre depuis l’accueil, et ne jamais écraser une partie sans demander', async ({ page }) => {
  await open(page, { game: smallGame(NAMES) });
  await button(page, 'Menu').click();
  await button(page, 'Retour à l’accueil').click();
  await expect(button(page, /Reprendre la partie/)).toContainText('Manche 1 sur 3');
  await button(page, 'Nouvelle partie').click();
  await button(page, 'Commencer').click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Annuler' }).click();
  await button(page, 'Retour').click();
  await button(page, /Reprendre la partie/).click();
  await expect(page.getByText('Il reste 4 cartes à trouver.')).toBeVisible();
});

test('une partie d’hier s’ouvre sur l’accueil, une partie abîmée est signalée', async ({ page }) => {
  await open(page, { game: { ...smallGame(NAMES), touchedAt: 1_700_000_000_000 } });
  await expect(button(page, /Reprendre la partie/)).toBeVisible();
  await page.evaluate(() => localStorage.setItem('trois-fois-rien:partie', '{"version":1,'));
  await page.reload();
  await expect(page.getByText('La partie précédente n’a pas pu être récupérée.')).toBeVisible();
  await expect(button(page, 'Nouvelle partie')).toBeVisible();
});

test('l’écran reste allumé pendant la partie, et de nouveau après un retour dans l’application', async ({ page }) => {
  await page.addInitScript(() => {
    const log: string[] = [];
    (window as unknown as { wakeLog: string[] }).wakeLog = log;
    Object.defineProperty(navigator, 'wakeLock', {
      configurable: true,
      value: {
        request: async () => {
          log.push('demande');
          const s = new EventTarget() as EventTarget & { released: boolean; release: () => Promise<void> };
          s.released = false;
          s.release = async () => {
            s.released = true;
            log.push('fin');
            s.dispatchEvent(new Event('release'));
          };
          document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && !s.released && void s.release());
          return s;
        },
      },
    });
  });
  const log = () => page.evaluate(() => (window as unknown as { wakeLog: string[] }).wakeLog.join(' '));
  await open(page);
  expect(await log()).toBe('');
  await button(page, 'Nouvelle partie').click();
  await button(page, 'Commencer').click();
  await expect.poll(log).toBe('demande');
  await hideApp(page, true);
  await hideApp(page, false);
  await expect.poll(log).toBe('demande fin demande');
  await button(page, 'Menu').click();
  await button(page, 'Retour à l’accueil').click();
  await expect.poll(log).toBe('demande fin demande fin');
});

test('une faute ou une dernière réponse touchée par erreur s’annule, avec le temps qui restait', async ({ page }) => {
  await open(page, { game: smallGame(['Lampe', 'Chaise']) });
  await startTurn(page);
  await later(page, 5000);
  await button(page, 'Pause').click();
  await button(page, /Faute/).click();
  await button(page, 'Annuler la faute').click();
  await expect(page.getByText(/encore 2[45]\ss/)).toBeVisible();
  await button(page, 'Reprendre').click();
  await answer(page, 'Trouvé');
  const last = await card(page).textContent();
  await answer(page, 'Trouvé');
  await expect(page.getByRole('heading', { name: '2 points' })).toBeVisible();
  await button(page, 'Annuler la dernière réponse').click();
  await expect(page.getByRole('heading', { name: 'Pause' })).toBeVisible();
  await button(page, 'Reprendre').click();
  await expect(card(page)).toHaveText(last!);
  expect((await savedGame(page)).turn.log).toHaveLength(1);
});

test('un double appui n’appuie jamais sur l’écran suivant', async ({ page }) => {
  await open(page);
  await button(page, 'Nouvelle partie').click();
  await button(page, 'Commencer').dblclick();
  await expect(page.getByRole('heading', { name: 'Blabla' })).toBeVisible();
  await button(page, 'C’est compris').dblclick();
  await expect(page.getByText('Passez le téléphone')).toBeVisible();

  const review = { end: 'temps', attempts: [{ card: 'c0', found: true }], last: null };
  await open(page, { game: smallGame(NAMES, { phase: 'verification', review }) });
  await button(page, 'Valider').dblclick();
  await expect(page.getByRole('heading', { name: 'Les Fraises' })).toBeVisible();

  const end = { phase: 'bilan', round: 3, pile: [], scores: [[2, 1, 4], [2, 3, 0]] };
  await open(page, { game: smallGame(NAMES, end) });
  await button(page, 'Voir le résultat').dblclick();
  await later(page, 1500);
  await expect(page.getByText('Victoire')).toBeVisible();
  expect((await savedGame(page)).phase).toBe('fin');
});

test('le résultat final survit à un rechargement, et la revanche garde les mêmes équipes', async ({ page }) => {
  const teams = ['Rouges', 'Bleus', 'Verts'].map((name) => ({ name, emoji: '🍋', color: '#ffe14d' }));
  const end = { phase: 'bilan', round: 3, pile: [], seconds: 45, teams, scores: [[2, 1, 4], [1, 3, 0], [1, 0, 0]] };
  // Someone changed the settings for a next game while this one was being played.
  await open(page, { settings: { teamCount: 2, seconds: 60, count: 60 }, game: smallGame([...NAMES, ...'ABCDEFGHIJKLMNOP'], end) });
  await button(page, 'Voir le résultat').click();
  await expect(page.getByRole('heading', { name: 'Rouges' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Rouges' })).toBeVisible();
  await button(page, /Rejouer/).click();
  await expect(page.getByRole('heading', { name: 'Blabla' })).toBeVisible();
  const game = await savedGame(page);
  expect(game).toMatchObject({ teams, seconds: 45, team: 1 });
  expect(game.cards).toHaveLength(20);
});

test('si l’écran ne peut pas rester allumé, le jeu explique quoi faire, une seule fois', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: () => Promise.reject(new Error('refusé')) } });
  });
  await open(page, { game: smallGame(NAMES, { phase: 'manche' }) });
  await button(page, 'C’est compris').click();
  await expect(page.getByText(/verrouillage automatique/)).toBeVisible();
  await later(page, 9500);
  await expect(page.getByText(/verrouillage automatique/)).toHaveCount(0);
  await startTurn(page);
  await answer(page, 'Trouvé');
  await later(page, 30_000);
  await confirmTurn(page);
  await expect(page.getByText(/verrouillage automatique/)).toHaveCount(0);
});

test('un premier refus avant tout appui ne déclenche pas de fausse alerte', async ({ page }) => {
  await page.addInitScript(() => {
    let tapped = false;
    document.addEventListener('click', () => (tapped = true), true);
    const request = () => (tapped ? Promise.resolve(Object.assign(new EventTarget(), { released: false, release: () => Promise.resolve() })) : Promise.reject(new Error('refusé')));
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request } });
  });
  await open(page, { game: smallGame(NAMES) });
  await later(page, 1000);
  await button(page, 'Menu').click();
  await expect(page.getByText('La partie est sauvegardée.')).toBeVisible();
  await expect(page.getByText(/verrouillage automatique/)).toHaveCount(0);
});

test('une partie impossible à afficher propose de revenir à l’accueil', async ({ page }) => {
  // Breaks the pause screen on purpose. No fake clock here: it needs Math.ceil too.
  const paused = smallGame(NAMES, { phase: 'tour', turn: { clock: { state: 'paused', left: 9000 }, queue: ['c0'], log: [] } });
  await page.goto('./');
  await page.evaluate((g) => localStorage.setItem('trois-fois-rien:partie', JSON.stringify({ ...g, touchedAt: Date.now() })), paused);
  await page.addInitScript(() => {
    const ceil = Math.ceil;
    Math.ceil = (n) => {
      if (localStorage.getItem('trois-fois-rien:partie')) throw new Error('panne');
      return ceil(n);
    };
  });
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Oups !' })).toBeVisible();
  await button(page, 'Retour à l’accueil').click();
  await expect(button(page, 'Nouvelle partie')).toBeVisible();
  await page.reload();
  await expect(button(page, 'Nouvelle partie')).toBeVisible();
});
