import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { parseCards } from '../../src/lib/parse';
import { nameSize } from '../../src/lib/text';
import { answer, button, card, later, open, savedGame, smallGame, startTurn } from './helpers';

test('équipes, durée, difficulté et thèmes sont respectés et gardés', async ({ page }) => {
  await open(page);
  await button(page, 'Nouvelle partie').click();
  await button(page, 'Ajouter une équipe').click();
  await page.getByRole('textbox', { name: 'Nom de l’équipe 3' }).fill('Les Pros');
  await page.getByRole('radio', { name: '60 s' }).click();
  await page.getByRole('radio', { name: '30', exact: true }).click();
  await page.getByRole('radio', { name: 'Facile' }).click();
  for (const name of ['Vedettes', 'Personnages', 'Histoire et arts', 'Films, télé et chansons', 'Lieux', 'Objets', 'À table', 'Métiers et rôles', 'Sports et activités', 'Expressions et fêtes']) {
    await button(page, name).click();
  }
  // The last theme can't be removed: a game always has cards.
  await button(page, 'Animaux').click();
  await expect(page.getByText('Gardez au moins un thème.')).toBeVisible();
  await expect(button(page, 'Animaux')).toHaveAttribute('aria-pressed', 'true');

  await page.reload();
  await button(page, 'Nouvelle partie').click();
  await expect(page.getByRole('textbox', { name: 'Nom de l’équipe 3' })).toHaveValue('Les Pros');
  await button(page, 'Commencer').click();
  const game = await savedGame(page);
  expect(game).toMatchObject({ seconds: 60 });
  expect(game.teams.map((t: { name: string }) => t.name)).toEqual(['Les Citrons', 'Les Fraises', 'Les Pros']);
  expect(game.cards).toHaveLength(30);
  expect(game.cards.every((c: { theme: string }) => c.theme === 'animaux')).toBe(true);
  await button(page, 'C’est compris').click();
  await startTurn(page);
  await expect(page.getByRole('timer')).toHaveText('60');
});

test('ambiance et sons se changent et restent', async ({ page }) => {
  await open(page);
  await button(page, 'Réglages').click();
  await page.getByRole('radio', { name: 'Néon' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-skin', 'neon');
  await page.getByRole('switch', { name: 'Sons du jeu' }).click();
  await expect(page.getByRole('switch', { name: 'Même en mode silencieux' })).toHaveCount(0);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-skin', 'neon');
  await button(page, 'Réglages').click();
  await expect(page.getByRole('switch', { name: 'Sons du jeu' })).toHaveAttribute('aria-checked', 'false');
});

test('les cartes vues sont comptées, et peuvent être remélangées', async ({ page }) => {
  await open(page);
  await button(page, 'Nouvelle partie').click();
  await button(page, 'Commencer').click();
  await button(page, 'C’est compris').click();
  await startTurn(page);
  await answer(page, 'Trouvé');
  await button(page, 'Pause').click();
  await button(page, /Retour à l’accueil/).click();
  await button(page, 'Réglages').click();
  await expect(page.getByText(/2\scartes déjà vues sur/)).toBeVisible();
  await button(page, 'Remélanger toutes les cartes').click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Remélanger' }).click();
  await expect(page.getByText(/0\scarte déjà vue sur/)).toBeVisible();
});

test('toutes les cartes tiennent dans leur cadre, et les boutons sont grands et à l’écran @tailles', async ({ page }) => {
  const dir = new URL('../../src/cards/', import.meta.url);
  const all = readdirSync(dir).flatMap((f) => parseCards(f, readFileSync(new URL(f, dir), 'utf8')));
  await open(page, { game: smallGame(['Lampe', 'Chaise']) });
  await startTurn(page);
  const tooBig = await page.evaluate((cards) => {
    const box = document.querySelector<HTMLElement>('.card')!;
    const name = box.querySelector<HTMLElement>('h1')!;
    const hint = box.querySelector<HTMLElement>('.card-hint')!;
    const theme = box.querySelector<HTMLElement>('.card-theme')!;
    const bad: string[] = [];
    for (const c of cards) {
      name.textContent = c.text;
      name.style.setProperty('--size', String(c.size));
      hint.textContent = c.hint;
      const n = name.getBoundingClientRect();
      const fits = name.scrollWidth <= name.clientWidth + 1 && n.top >= theme.getBoundingClientRect().bottom && n.bottom <= hint.getBoundingClientRect().top + 1 && box.scrollHeight <= box.clientHeight + 1;
      if (!fits || parseFloat(getComputedStyle(name).fontSize) < 25) bad.push(c.text);
    }
    return bad;
  }, all.map((c) => ({ text: c.text, hint: c.hint, size: nameSize(c.text) })));
  expect(tooBig).toEqual([]);

  const view = page.viewportSize()!;
  const pass = (await button(page, /Passer/).boundingBox())!;
  const found = (await button(page, /Trouvé/).boundingBox())!;
  for (const b of [pass, found]) {
    expect(b.height).toBeGreaterThanOrEqual(84);
    expect(b.y + b.height).toBeLessThanOrEqual(view.height);
  }
  expect(found.x - (pass.x + pass.width)).toBeGreaterThanOrEqual(12);
  await expect(card(page)).toBeVisible();
});

test('la fin du chrono sonne, sauf si les sons sont coupés', async ({ page }) => {
  // Counts the notes played instead of listening to them.
  await page.addInitScript(() => {
    const w = window as unknown as { notes: number };
    w.notes = 0;
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (this: OscillatorNode, at?: number) {
      w.notes++;
      start.call(this, at);
    };
  });
  const notes = () => page.evaluate(() => (window as unknown as { notes: number }).notes);
  for (const sound of [true, false]) {
    await open(page, { settings: { sound }, game: smallGame(['Lampe', 'Chaise']) });
    await startTurn(page);
    await later(page, 24_000);
    const before = await notes();
    await later(page, 7000);
    await expect(page.getByText('Temps écoulé !')).toBeVisible();
    // Five ticks for the last seconds, then the buzzer.
    if (sound) expect((await notes()) - before).toBeGreaterThanOrEqual(10);
    else expect(await notes()).toBe(0);
  }
});

test('le jeu ne prend le son du téléphone que pendant une partie', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { contexts: AudioContext[] };
    w.contexts = [];
    const Real = window.AudioContext;
    window.AudioContext = class extends Real {
      constructor() {
        super();
        w.contexts.push(this);
      }
    };
  });
  const states = () => page.evaluate(() => (window as unknown as { contexts: AudioContext[] }).contexts.map((c) => c.state));
  await open(page);
  await button(page, 'Règles').click();
  await button(page, 'Retour').click();
  await button(page, 'Réglages').click();
  await button(page, 'Retour').click();
  await button(page, 'Nouvelle partie').click();
  await button(page, 'Commencer').click();
  expect(await states()).toEqual([]);
  await button(page, 'C’est compris').click();
  await expect.poll(states).toEqual(['running']);
  await button(page, 'Menu').click();
  await button(page, 'Retour à l’accueil').click();
  await expect.poll(states).toEqual(['suspended']);
});
