import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';

const { chromium } = createRequire(import.meta.url)('playwright-core');
const origin = new URL(process.env.LOCAL_API_ORIGIN || 'http://127.0.0.1:8000');
assert.equal(origin.hostname, '127.0.0.1', 'Execute somente contra a API local.');
assert.equal(origin.protocol, 'http:');

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  headless: true,
  args: ['--disable-background-networking', '--no-proxy-server'],
});
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await context.route('**/*', route => new URL(route.request().url()).origin === origin.origin
    ? route.continue() : route.abort());
  const a = await context.newPage();
  const b = await context.newPage();
  const key = 'concordancia-favoritos-v2';
  async function search(page) {
    await page.goto(origin.origin);
    await page.getByText(/versículos no índice/).waitFor();
    await page.getByRole('searchbox', { name: 'Palavra, expressão ou referência' }).fill('oração');
    await page.getByRole('button', { name: 'Pesquisar', exact: true }).click();
    await page.getByRole('button', { name: /^Favorito:/ }).nth(1).waitFor();
  }
  await Promise.all([search(a), search(b)]);
  const cards = a.getByRole('button', { name: /^Favorito:/ });
  assert.ok(await cards.count() >= 2);
  assert.equal(await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);

  const [download] = await Promise.all([
    a.waitForEvent('download'), a.getByRole('button', { name: 'Baixar página em CSV' }).click(),
  ]);
  assert.equal(download.suggestedFilename(), 'referencias-pagina-1.csv');
  const csv = await readFile(await download.path(), 'utf8');
  assert.ok(csv.startsWith('\uFEFFReferência;Texto;Ocorrências;Fonte\r\n'));
  assert.ok(csv.includes('CC BY 3.0 BR'));
  assert.ok(csv.includes('https://creativecommons.org/licenses/by/3.0/br/'));
  assert.equal(await a.getByRole('link', { name: 'CC BY 3.0 BR' }).getAttribute('href'), 'https://creativecommons.org/licenses/by/3.0/br/');

  await cards.first().click();
  await a.waitForFunction(k => JSON.parse(localStorage.getItem(k) || '[]').length === 1, key);
  const before = await a.evaluate(k => localStorage.getItem(k), key);
  await a.evaluate(k => {
    void navigator.locks.request('concordancia:' + k, () => new Promise(resolve => {
      window.releaseTestLock = resolve;
    }));
  }, key);
  await a.waitForFunction(() => typeof window.releaseTestLock === 'function');
  await b.getByRole('button', { name: /^Favorito:/ }).nth(1).click();
  await b.waitForFunction(k => navigator.locks.query().then(v => v.pending.some(l => l.name === 'concordancia:' + k)), key);
  assert.equal(await b.evaluate(k => localStorage.getItem(k), key), before);
  await a.evaluate(() => window.releaseTestLock());
  await b.getByRole('alert').filter({ hasText: 'Outra aba alterou' }).waitFor();
  assert.equal(await b.evaluate(k => localStorage.getItem(k), key), before);

  await search(b);
  await b.getByRole('button', { name: /^Favorito:/ }).nth(1).click();
  await b.waitForFunction(k => JSON.parse(localStorage.getItem(k) || '[]').length === 2, key);
  const c = await context.newPage();
  await c.goto(origin.origin);
  await c.locator('#favoritos li').nth(1).waitFor();
  assert.equal(await c.locator('#favoritos li').count(), 2);

  // Search history can be filtered without removing saved entries.
  await c.getByRole('searchbox', { name: 'Filtrar buscas recentes' }).fill('inexistente');
  await c.getByText('Nenhuma busca recente corresponde ao filtro.').waitFor();
  await c.getByRole('searchbox', { name: 'Filtrar buscas recentes' }).fill('');
  await c.locator('#buscas li').first().waitFor();
  assert.equal(await c.locator('#buscas li').count(), 1);
  console.log('API real: busca, CSV atribuído, viewport móvel, lock entre abas, recarga, favoritos e histórico OK.');
} finally {
  await browser.close();
}
