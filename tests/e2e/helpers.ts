import { expect, type Page } from '@playwright/test';

export const KEYS = { settings: 'trois-fois-rien:reglages', game: 'trois-fois-rien:partie', played: 'trois-fois-rien:cartes-vues' };

export const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
export const card = (page: Page) => page.getByTestId('carte');

/** Opens the game with a clock the test can move forward, so a 30-second turn takes no real time. */
export async function open(page: Page, saved: { settings?: object; game?: object } = {}): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.clock.install({ time: new Date('2026-12-31T20:00:00') });
  await page.goto('./');
  await page.evaluate(
    ([keys, s]) => {
      localStorage.clear();
      if (s.settings) localStorage.setItem(keys.settings, JSON.stringify(s.settings));
      if (s.game) localStorage.setItem(keys.game, JSON.stringify({ touchedAt: Date.now(), ...s.game }));
    },
    [KEYS, saved] as const,
  );
  await page.reload();
  return errors;
}

/** Runs every timer on the way. */
export const later = (page: Page, ms: number) => page.clock.runFor(ms);
/** Jumps ahead in one go, which is much faster. Each timer fires at most once, like on a phone that was busy. */
export const jump = (page: Page, ms: number) => page.clock.fastForward(ms);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const savedGame = (page: Page): Promise<any> => page.evaluate((k) => JSON.parse(localStorage.getItem(k)!), KEYS.game);

/** From the handover screen to the first card. */
export async function startTurn(page: Page): Promise<void> {
  await jump(page, 600);
  await button(page, /C’est parti/).click();
  await expect(page.getByText('Cachez l’écran à votre équipe')).toBeVisible();
  await expect(card(page)).toHaveCount(0);
  await later(page, 2200);
  await expect(card(page)).toBeVisible();
}

export async function answer(page: Page, kind: 'Trouvé' | 'Passer'): Promise<void> {
  await jump(page, 500);
  await button(page, new RegExp(kind)).click();
}

export async function confirmTurn(page: Page): Promise<void> {
  await jump(page, 1800);
  await button(page, 'Valider').click();
}

export async function hideApp(page: Page, hidden: boolean): Promise<void> {
  await page.evaluate((h) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (h ? 'hidden' : 'visible') });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
}

const TEAMS = [
  { name: 'Les Citrons', emoji: '🍋', color: '#ffe14d' },
  { name: 'Les Fraises', emoji: '🍓', color: '#ff7a8a' },
];

/** A short game, ready to be saved on the phone before the test starts. */
export function smallGame(names: string[], patch: object = {}): object {
  const cards = names.map((text, i) => ({ id: `c${i}`, text, hint: '', theme: 'objets' }));
  return {
    version: 1, number: 1, seconds: 30, firstTeam: 0, teams: TEAMS, cards, phase: 'passage', round: 1, team: 0, pile: cards.map((c) => c.id),
    scores: [[0, 0, 0], [0, 0, 0]], turn: null, review: null, misses: {}, bestTurn: null, before: null, ...patch,
  };
}
