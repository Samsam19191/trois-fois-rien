import { expect, test, type Page } from '@playwright/test';
import { PREPARED_IDS } from '../../src/lib/prepared-ids';
import { answer, button, jump, later, open, savedGame, smallGame, startTurn } from './helpers';

const circle = (page: Page, n: number) => page.locator(`.logo-marks .mark-${n}`);
const title = (page: Page) => page.getByRole('heading', { name: 'Partie secrète' });

async function tapCircles(page: Page, circles: number[], pause = 200): Promise<void> {
  for (const n of circles) {
    await circle(page, n).click();
    await later(page, pause);
  }
}

async function setTrap(page: Page): Promise<void> {
  await tapCircles(page, [3, 3, 3, 1]);
  await page.getByRole('switch', { name: 'Piéger la prochaine partie' }).click();
  await button(page, 'Retour').click();
}

async function create(page: Page): Promise<string[]> {
  await button(page, 'Nouvelle partie').click();
  await button(page, 'Commencer').click();
  await expect(page.getByRole('heading', { name: 'Blabla' })).toBeVisible();
  return cardIds(page);
}

const cardIds = async (page: Page): Promise<string[]> => (await savedGame(page)).cards.map((c: { id: string }) => c.id).sort();
const first = (n: number) => PREPARED_IDS.slice(0, n).sort();

test('la page secrète ne s’ouvre qu’avec la bonne suite d’appuis @tailles', async ({ page }) => {
  await open(page);
  await jump(page, 600);
  await tapCircles(page, [1, 2, 3, 1, 2, 3, 3, 1, 3, 3, 3, 3]);
  await tapCircles(page, [2, 3, 3, 3], 200);
  // The right taps, but too slowly.
  await later(page, 2000);
  await tapCircles(page, [1], 2000);
  await tapCircles(page, [3, 3, 3, 1], 1600);
  await expect(title(page)).toHaveCount(0);
  await expect(button(page, 'Nouvelle partie')).toBeVisible();

  await tapCircles(page, [3, 3, 3, 1]);
  await expect(title(page)).toBeVisible();
  await expect(page.locator('.secret-cards li')).toHaveCount(60);
  await expect(page.locator('.secret-cards li').first()).toContainText('Philippe Katerine');
});

test('le piège sert une seule fois, survit à une fermeture et ne se voit pas', async ({ page }) => {
  await open(page);
  await jump(page, 600);
  await expect(page.getByText(/moins de mots\.$/)).toBeVisible();
  await setTrap(page);
  await expect(page.getByText(/moins de mots\s!$/)).toBeVisible();
  await page.reload();
  await expect(page.getByText(/moins de mots\s!$/)).toBeVisible();

  expect(await create(page)).toEqual(first(40));
  // Going back before anyone has played, for instance to change the number of cards, does not waste it.
  await button(page, 'Menu').click();
  await button(page, 'Retour à l’accueil').click();
  await button(page, 'Nouvelle partie').click();
  await page.getByRole('radio', { name: '20', exact: true }).click();
  await button(page, 'Commencer').click();
  await button(page, 'Remplacer').click();
  await expect(page.getByRole('heading', { name: 'Blabla' })).toBeVisible();
  expect(await cardIds(page)).toEqual(first(20));
  await expect(page.locator('body')).not.toContainText(/secr|pi[éè]g/i);

  await button(page, 'C’est compris').click();
  await startTurn(page);
  await answer(page, 'Trouvé');
  expect(await savedGame(page)).not.toHaveProperty('prepared');
  await button(page, 'Pause').click();
  await button(page, /Retour à l’accueil/).click();
  await expect(page.getByText(/moins de mots\.$/)).toBeVisible();

  // The next game is a normal one.
  await button(page, 'Nouvelle partie').click();
  await button(page, 'Commencer').click();
  await button(page, 'Remplacer').click();
  await expect(page.getByRole('heading', { name: 'Blabla' })).toBeVisible();
  const next = await cardIds(page);
  expect(next).toHaveLength(20);
  expect(next.filter((id) => PREPARED_IDS.includes(id)).length).toBeLessThan(10);
});

test('le piège préparé pendant une autre partie attend la suivante', async ({ page }) => {
  await open(page, { game: { ...smallGame(['Lampe', 'Chaise', 'Table']), touchedAt: 1 } });
  await jump(page, 600);
  await setTrap(page);
  await button(page, /Reprendre la partie/).click();
  await startTurn(page);
  await answer(page, 'Trouvé');
  await button(page, 'Pause').click();
  await button(page, /Retour à l’accueil/).click();
  await expect(page.getByText(/moins de mots\s!$/)).toBeVisible();
  await button(page, 'Nouvelle partie').click();
  await button(page, 'Commencer').click();
  await button(page, 'Remplacer').click();
  await expect(page.getByRole('heading', { name: 'Blabla' })).toBeVisible();
  expect(await cardIds(page)).toEqual(first(40));
});
