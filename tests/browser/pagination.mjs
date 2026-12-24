import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { preview } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright-core');
const web = await preview({
  root: fileURLToPath(new URL('../../', import.meta.url)),
  configFile: false, preview: { host: '127.0.0.1', port: 0 },
});
let browser;
try {
  const origin = 'http://127.0.0.1:' + web.httpServer.address().port;
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH, headless: true,
    args: ['--disable-background-networking', '--no-proxy-server'],
  });
  const context = await browser.newContext({ serviceWorkers: 'block' });
  const page = await context.newPage();
  page.setDefaultTimeout(3000);
  const queries = [];
  let failFirstPage = false;
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === '/api/catalog') return route.fulfill({ json: { entries: 90, books: [] } });
    if (url.pathname !== '/api/search') return route.continue();
    queries.push(url.searchParams);
    const requested = Number(url.searchParams.get('page'));
    if (requested === 1 && failFirstPage) return route.fulfill({ status: 503, json: { detail: 'Falha simulada' } });
    return route.fulfill({ json: {
      matches: 61, occurrences: 61, rows: [{
        id: 'item-' + requested, reference: 'Referência ' + requested, text: 'Texto fictício.',
        book: 'João', testament: 'NT', occurrences: 1, match: 'text',
      }],
    } });
  });

  await page.goto(origin);
  const termo = page.getByRole('searchbox', { name: 'Palavra, expressão ou referência' });
  await termo.fill('consulta confirmada');
  await page.getByRole('button', { name: 'Pesquisar', exact: true }).click();
  await page.getByText('Página 1 de 3').waitFor();
  const primeira = page.getByRole('button', { name: 'Primeira página', exact: true });
  const ultima = page.getByRole('button', { name: 'Última página', exact: true });
  await primeira.waitFor();
  assert(await primeira.isDisabled());
  await termo.fill('rascunho não enviado');
  await ultima.click();
  await page.getByText('Página 3 de 3').waitFor();
  assert(await ultima.isDisabled());
  assert.equal(queries[1].get('q'), 'consulta confirmada');
  assert.equal(queries[1].get('page'), '3');

  failFirstPage = true;
  await primeira.click();
  await page.getByRole('alert').filter({ hasText: 'Falha simulada' }).waitFor();
  assert(await page.getByText('Página 3 de 3').isVisible());
  failFirstPage = false;
  await primeira.click();
  await page.getByText('Página 1 de 3').waitFor();
  assert(await primeira.isDisabled());
  assert.equal(queries.at(-1).get('page'), '1');
  assert.equal(await termo.inputValue(), 'rascunho não enviado');
  const favorites = page.locator('#favoritos');
  await page.getByRole('button', { name: 'Favorito: Referência 1', exact: true }).click();
  await page.getByRole('button', { name: 'Próxima', exact: true }).click();
  await page.getByText('Página 2 de 3').waitFor();
  await page.getByRole('button', { name: 'Favorito: Referência 2', exact: true }).click();
  const filter = favorites.getByRole('searchbox', { name: 'Buscar nos favoritos' });
  const requestCount = queries.length;
  await filter.fill('REFERENCIA 1');
  await favorites.getByText('1 de 2 favorito(s).', { exact: true }).waitFor();
  assert(await favorites.getByText('Referência 1', { exact: true }).isVisible());
  assert.equal(await favorites.getByText('Referência 2', { exact: true }).count(), 0);
  assert(await page.getByText('Página 2 de 3').isVisible());
  assert.equal(queries.length, requestCount);
  await filter.fill('sem correspondência');
  await favorites.getByText('Nenhum favorito corresponde à busca.').waitFor();
  await filter.fill('');
  assert(await favorites.getByText('Referência 2', { exact: true }).isVisible());
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('concordancia-favoritos-v2') ?? '[]').length === 2);
  await page.reload();
  await favorites.getByText('Referência 1', { exact: true }).waitFor();
  assert(await favorites.getByText('Referência 1', { exact: true }).isVisible());
  assert(await favorites.getByText('Referência 2', { exact: true }).isVisible());
  const otherTab = await page.context().newPage();
  await otherTab.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    return url.pathname === '/api/catalog'
      ? route.fulfill({ json: { entries: 90, books: [] } }) : route.continue();
  });
  await otherTab.goto(origin);
  const otherFavorites = otherTab.locator('#favoritos');
  await otherFavorites.getByText('Referência 1', { exact: true }).click();
  await otherFavorites.getByRole('button', { name: 'Remover favorito' }).click();
  await otherTab.waitForFunction(() => {
    const entries = JSON.parse(localStorage.getItem('concordancia-favoritos-v2'));
    return entries.length === 1 && entries[0].id === 'item-2';
  });
  await favorites.getByText('Referência 2', { exact: true }).click();
  await favorites.getByRole('button', { name: 'Remover favorito' }).click();
  await page.getByRole('alert').filter({ hasText: 'Outra aba alterou estes dados locais' }).waitFor();
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('concordancia-favoritos-v2')));
  assert.deepEqual(stored.map(entry => entry.id), ['item-2']);
  await otherTab.close();
  console.log('Favoritos: filtro no navegador preserva lista salva e busca principal.');
  console.log('Paginação: saltos, limites, consulta confirmada e recuperação de erro verificados.');
} finally {
  try { await browser?.close(); } finally { await web.close(); }
}
