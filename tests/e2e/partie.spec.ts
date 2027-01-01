import { expect, test } from '@playwright/test';
import { answer, button, card, confirmTurn, jump, later, open, savedGame, smallGame, startTurn } from './helpers';

test('une partie complète en trois manches, avec les mêmes cartes @tailles', async ({ page }) => {
  // About 80 taps: slow machines need more than the default 30 seconds.
  test.setTimeout(120_000);
  const errors = await open(page);
  // From the home screen to the first card without changing any setting.
  await button(page, 'Nouvelle partie').click();
  await page.getByRole('radio', { name: '20' }).click();
  await button(page, 'Commencer').click();

  const seen: Set<string>[] = [];
  for (const [round, name] of [[1, 'Blabla'], [2, 'Un seul mot'], [3, 'Plus un mot']] as const) {
    await expect(page.getByRole('heading', { name })).toBeVisible();
    await expect(page.getByText(`Manche ${round} sur 3`)).toBeVisible();
    await expect(page.getByText('Interdit').first()).toBeVisible();
    await button(page, 'C’est compris').click();

    const names = new Set<string>();
    for (let turn = 0; turn < 40; turn++) {
      await startTurn(page);
      // A few cards per turn, with one pass, like a real table.
      for (let i = 0; i < 7 && (await card(page).isVisible()); i++) {
        names.add((await card(page).textContent())!);
        await answer(page, i === 3 ? 'Passer' : 'Trouvé');
      }
      if (await card(page).isVisible()) {
        await jump(page, 30_000);
        await expect(page.getByRole('alert')).toContainText('écoulé');
        await jump(page, 1700);
        await expect(page.getByText('Temps écoulé !')).toBeVisible();
      }
      await confirmTurn(page);
      if (await page.getByRole('heading', { name: `Fin de la manche ${round}` }).isVisible()) break;
    }
    const scores = (await savedGame(page)).scores as number[][];
    expect(scores.reduce((sum, s) => sum + s[round - 1], 0)).toBe(20);
    seen.push(names);
    await jump(page, 600);
    await button(page, round < 3 ? `Passer à la manche ${round + 1}` : 'Voir le résultat').click();
  }
  expect(seen[0].size).toBe(20);
  expect([...seen[1]].sort()).toEqual([...seen[0]].sort());
  expect([...seen[2]].sort()).toEqual([...seen[0]].sort());

  const { scores } = await savedGame(page);
  const totals = (scores as number[][]).map((s) => s[0] + s[1] + s[2]);
  expect(totals[0] + totals[1]).toBe(60);
  await expect(page.getByText(totals[0] === totals[1] ? /Égalité/ : /Victoire/)).toBeVisible();
  await expect(page.locator('.team-big h1').first()).toHaveText(totals[0] >= totals[1] ? 'Les Citrons' : 'Les Fraises');

  // A rematch keeps the teams and brings only new cards.
  const first = ((await savedGame(page)).cards as { id: string }[]).map((c) => c.id);
  await button(page, /Rejouer/).click();
  await expect(page.getByRole('heading', { name: 'Blabla' })).toBeVisible();
  const second = ((await savedGame(page)).cards as { id: string }[]).map((c) => c.id);
  expect(second).toHaveLength(20);
  expect(second.filter((id) => first.includes(id))).toEqual([]);
  expect(errors).toEqual([]);
});

test('le temps s’arrête exactement, et la dernière carte peut être comptée', async ({ page }) => {
  await open(page, { game: smallGame(['Lampe', 'Chaise', 'Ballon']) });
  await startTurn(page);
  await answer(page, 'Trouvé');
  const last = await card(page).textContent();
  await later(page, 24_000);
  await expect(page.locator('.turn')).toHaveClass(/urgent/);
  await later(page, 5500);
  await expect(page.getByRole('alert')).toContainText('Temps');
  await later(page, 1700);
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: '1 point' })).toBeVisible();
  // Its name stays hidden from the table until someone asks for it.
  await expect(page.locator('body')).not.toContainText(last!);
  await button(page, /Carte cachée.*À l’écran à la fin/).click();
  const row = page.getByRole('checkbox', { name: new RegExp(last!) });
  await row.click();
  await expect(page.getByRole('heading', { name: '2 points' })).toBeVisible();
  await confirmTurn(page);
  expect((await savedGame(page)).scores[0]).toEqual([2, 0, 0]);
});

test('une faute arrête le tour et rend la carte', async ({ page }) => {
  await open(page, { game: smallGame(['Lampe', 'Chaise', 'Ballon']) });
  await startTurn(page);
  await answer(page, 'Trouvé');
  await button(page, 'Pause').click();
  await expect(card(page)).toHaveCount(0);
  await button(page, /Faute/).click();
  await expect(page.getByText('Faute !')).toBeVisible();
  await confirmTurn(page);
  await expect(page.getByRole('heading', { name: 'Les Fraises' })).toBeVisible();
  await expect(page.getByText('Il reste 2 cartes à trouver.')).toBeVisible();
});

test('une carte passée ne revient pas pendant le même tour', async ({ page }) => {
  await open(page, { game: smallGame(['Lampe', 'Chaise', 'Ballon']) });
  await startTurn(page);
  const passed = await card(page).textContent();
  await answer(page, 'Passer');
  await expect(card(page)).not.toHaveText(passed!);
  await answer(page, 'Trouvé');
  await expect(card(page)).not.toHaveText(passed!);
  await answer(page, 'Trouvé');
  await expect(page.getByText('Vous avez fait le tour des cartes !')).toBeVisible();
  await expect(page.locator('body')).not.toContainText(passed!);
  await confirmTurn(page);
  await startTurn(page);
  await expect(card(page)).toHaveText(passed!);
});

test('la carte ne montre que le nom et le thème, sans phrase à lire', async ({ page }) => {
  const game = smallGame(['Diogène', 'Le Machu Picchu']) as { cards: object[] };
  await open(page, { game: { ...game, cards: game.cards.map((c) => ({ ...c, hint: 'Phrase qui aide trop' })) } });
  await startTurn(page);
  await expect(page.locator('.card')).toHaveText(/^\S+ Objet(Diogène|Le Machu Picchu)$/);
  await expect(page.locator('body')).not.toContainText('Phrase qui aide trop');
});
