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
