import { expect, test, type Page } from '@playwright/test';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';

/**
 * Serves a private copy of dist/ so the test can change files on the "server" (a new deploy)
 * while the app is open, like GitHub Pages does after a push.
 */
const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
};

let root: string;
let server: Server;
let base: string;

test.beforeEach(async () => {
  root = mkdtempSync(join(tmpdir(), 'trois-fois-rien-'));
  cpSync('dist', root, { recursive: true });
  server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://x');
    if (!url.pathname.startsWith('/trois-fois-rien/')) {
      res.writeHead(404).end();
      return;
    }
    let rel = normalize(decodeURIComponent(url.pathname.slice('/trois-fois-rien/'.length)));
    if (rel === '.' || rel === '') rel = 'index.html';
    try {
      const body = readFileSync(join(root, rel));
      // Same caching as GitHub Pages: everything may be reused from the HTTP cache for 10 minutes.
      res.writeHead(200, { 'content-type': TYPES[extname(rel)] ?? 'application/octet-stream', 'cache-control': 'max-age=600' });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((r) => server.listen(0, 'localhost', () => r()));
  base = `http://localhost:${(server.address() as AddressInfo).port}/trois-fois-rien/`;
});

test.afterEach(async () => {
  // The browser keeps connections alive; drop them or close() waits until the test times out.
  server.closeAllConnections();
  await new Promise<void>((r) => server.close(() => r()));
  rmSync(root, { recursive: true, force: true });
});

async function waitForControl(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise((r) => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true }));
    }
  });
}

/** A new deploy within 10 minutes: new index.html and a new service worker version. */
function deployNext(): void {
  const indexPath = join(root, 'index.html');
  writeFileSync(indexPath, readFileSync(indexPath, 'utf8').replace('<title>', '<meta name="build" content="next"><title>'));
  const swPath = join(root, 'sw.js');
  writeFileSync(swPath, readFileSync(swPath, 'utf8').replace(/const VERSION = '([^']+)'/, "const VERSION = '$1-next'"));
}

const start = async (page: Page) => {
  await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  await page.getByRole('button', { name: 'Commencer' }).click();
  await expect(page.getByRole('heading', { name: 'Blabla' })).toBeVisible();
};

test('se joue sans réseau une fois ouvert @pwa', async ({ page, context }) => {
  await page.goto(base);
  await expect(page.getByRole('heading', { name: 'Trois Fois Rien' })).toBeVisible();
  await waitForControl(page);
  await context.setOffline(true);
  await page.reload();
  await start(page);
  await page.getByRole('button', { name: 'C’est compris' }).click();
  await page.getByRole('button', { name: /C’est parti/ }).click();
  await expect(page.getByTestId('carte')).toBeVisible();
  expect(await page.evaluate(async () => (await document.fonts.load('600 20px Fredoka')).length)).toBeGreaterThan(0);
  expect(await page.evaluate(async () => (await fetch('./icon-192.png')).status)).toBe(200);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Pause' })).toBeVisible();
});

test('une mise à jour attend la fin de la partie, prend les nouveaux fichiers et ne touche pas aux autres applications @pwa', async ({ page }) => {
  await page.goto(base);
  await waitForControl(page);
  await page.evaluate(async () => {
    localStorage.setItem('gym-tracker:data', 'à garder');
    await (await caches.open('gym-tracker-abc')).put('./x', new Response('à garder'));
  });
  await start(page);

  deployNext();
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  const banner = page.getByRole('status').filter({ hasText: 'Une nouvelle version est prête' });
  await expect.poll(() => page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting), { timeout: 15_000 }).toBe(true);
  await expect(banner).toBeHidden();
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: 'Retour à l’accueil' }).click();
  await expect(page.getByRole('button', { name: /Reprendre la partie/ })).toBeVisible();
  await expect(banner).toBeHidden();

  // The game ends: the button appears on the home screen.
  await page.evaluate(() => localStorage.removeItem('trois-fois-rien:partie'));
  await page.reload();
  await expect(banner).toBeVisible();
  await Promise.all([page.waitForEvent('load'), banner.getByRole('button', { name: 'Mettre à jour' }).click()]);
  await expect(page.locator('meta[name="build"]')).toHaveCount(1);
  await expect(banner).toBeHidden();

  const names = await page.evaluate(() => caches.keys());
  expect(names).toContain('gym-tracker-abc');
  const own = names.filter((n) => n.startsWith('trois-fois-rien-'));
  expect(own).toHaveLength(1);
  expect(own[0]).toMatch(/-next$/);
  // The new cache holds the new index.html, not the old one from the browser's HTTP cache.
  expect(await page.evaluate(async (n) => (await (await caches.open(n)).match('./'))!.text(), own[0])).toContain('content="next"');
  expect(await page.evaluate(() => localStorage.getItem('gym-tracker:data'))).toBe('à garder');
});

test('le bouton de mise à jour marche encore si un autre onglet l’a déjà installée @pwa', async ({ page, context }) => {
  await page.goto(base);
  await waitForControl(page);
  const other = await context.newPage();
  await other.goto(base);
  deployNext();
  await other.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  const update = (p: Page) => p.getByRole('button', { name: 'Mettre à jour' });
  await expect(update(page)).toBeVisible({ timeout: 15_000 });
  await Promise.all([other.waitForEvent('load'), update(other).click()]);
  await expect(other.locator('meta[name="build"]')).toHaveCount(1);

  // This tab was left alone, and its button loads the new version.
  await expect(page.locator('meta[name="build"]')).toHaveCount(0);
  await update(page).click();
  await expect(page.locator('meta[name="build"]')).toHaveCount(1);
  await expect(update(page)).toBeHidden();
});

test('la première installation ne propose pas de mise à jour @pwa', async ({ page }) => {
  await page.goto(base);
  await waitForControl(page);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Nouvelle partie' })).toBeVisible();
  await expect(page.getByText('Une nouvelle version est prête')).toBeHidden();
});

test('le manifeste et les icônes permettent l’ajout à l’écran d’accueil @pwa', async ({ page }) => {
  await page.goto(base);
  const manifest = await page.evaluate(async () => (await fetch('./manifest.webmanifest')).json());
  expect(manifest).toMatchObject({ display: 'standalone', start_url: './', scope: './', short_name: 'Trois Fois Rien', lang: 'fr' });
  for (const icon of manifest.icons as { src: string }[]) {
    expect(await page.evaluate(async (src) => (await fetch(src)).ok, icon.src), icon.src).toBe(true);
  }
  expect(await page.locator('link[rel="apple-touch-icon"]').getAttribute('href')).toBe('/trois-fois-rien/apple-touch-icon.png');
  expect(await page.locator('meta[name="apple-mobile-web-app-capable"]').getAttribute('content')).toBe('yes');
});
