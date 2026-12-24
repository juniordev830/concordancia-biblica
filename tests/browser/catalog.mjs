import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { preview } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright-core');
const web = await preview({
  root: fileURLToPath(new URL('../../', import.meta.url)),
  configFile: false, preview: { host: '127.0.0.1', port: 0 },
});
const gate = () => Promise.withResolvers();
const catalogFirst = gate();
const catalogLate = gate();
const savedResult = gate();
const saved = {
  q: 'consulta salva', mode: 'words', book: 'Resumo guardado', testament: '', corpus: 'summaries',
};
const savedKey = 'concordancia-historico-v2';
const fakeCatalog = (entries, book) => ({ entries, books: [{ book, testament: 'NT' }] });
const fakeResults = reference => ({
  matches: 1, occurrences: 1, rows: [{
    id: reference, reference, text: 'Texto demonstrativo inventado.', book: 'Ficha fictícia',
    testament: 'NT', occurrences: 1, match: 'text',
  }],
});

let browser;
try {
  const origin = 'http://127.0.0.1:' + web.httpServer.address().port;
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH, headless: true,
    args: ['--disable-background-networking', '--no-proxy-server'],
  });
  const page = await browser.newPage({ serviceWorkers: 'block' });
  page.setDefaultTimeout(5000);
  await page.addInitScript(({ key, criteria }) => {
    localStorage.setItem(key, JSON.stringify([criteria]));
    // Entregue a resposta tardia mesmo quando a solicitação perdeu o interesse.
    const realFetch = window.fetch;
    window.fetch = (url, options) => typeof url === 'string' && url.startsWith('/api/catalog')
      ? realFetch(url)
      : realFetch(url, options);
  }, { key: savedKey, criteria: saved });
  let summariesCount = 0;
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === '/api/catalog') {
      if (url.searchParams.get('corpus') === 'bible') {
        return route.fulfill({ json: fakeCatalog(111, 'Livro do índice A') });
      }
      summariesCount += 1;
      if (summariesCount === 1) {
        await catalogFirst.promise;
        return route.fulfill({ status: 503, json: { detail: 'Falha simulada' } });
      }
      if (summariesCount === 2) return route.fulfill({ json: fakeCatalog(222, 'Resumo guardado') });
      await catalogLate.promise;
      return route.fulfill({ json: fakeCatalog(999, 'Resumo atrasado') });
    }
    if (url.pathname === '/api/search') {
      if (url.searchParams.get('q') === saved.q) {
        assert.equal(url.searchParams.get('corpus'), saved.corpus);
        assert.equal(url.searchParams.get('book'), saved.book);
        await savedResult.promise;
        return route.fulfill({ json: fakeResults('Resultado da busca salva') });
      }
      return route.fulfill({ json: fakeResults('Resultado anterior confirmado') });
    }
    if (url.pathname.startsWith('/api/')) return route.abort();
    return route.continue();
  });

  await page.goto(origin);
  await page.getByText('111 versículos no índice.', { exact: true }).waitFor();
  const livros = page.locator('label').filter({ hasText: /^Livro/ }).locator('select');
  const indice = page.locator('label').filter({ hasText: /^Índice/ }).locator('select');
  const termo = page.getByRole('searchbox', { name: 'Palavra, expressão ou referência' });
  await termo.fill('busca fictícia A');
  await page.getByRole('button', { name: 'Pesquisar', exact: true }).click();
  const anterior = page.getByRole('heading', { name: 'Resultado anterior confirmado' });
  await anterior.waitFor();

  await Promise.all([
    page.waitForRequest(request => request.url().includes('/api/catalog?corpus=summaries')),
    page.getByRole('button', { name: /^consulta salva/ }).click(),
  ]);
  assert.equal(await indice.inputValue(), 'summaries');
  assert.equal(await page.getByText('111 resumos didáticos no índice.', { exact: true }).count(), 0);
  assert.equal(await livros.getByRole('option', { name: 'Livro do índice A' }).count(), 0);
  assert.equal(await livros.inputValue(), saved.book);
  assert(await anterior.isVisible());

  catalogFirst.resolve();
  await page.getByText('Catálogo indisponível.', { exact: true }).waitFor();
  assert(await anterior.isVisible());
  assert.equal(await termo.inputValue(), saved.q);
  assert.equal(await livros.inputValue(), saved.book);
  const historico = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), savedKey);
  assert(historico.some(item => item.q === saved.q && item.book === saved.book && item.corpus === saved.corpus));

  await page.getByRole('button', { name: 'Recarregar catálogo' }).click();
  await page.getByText('222 resumos didáticos no índice.', { exact: true }).waitFor();
  assert.equal(await livros.inputValue(), saved.book);
  savedResult.resolve();
  await page.getByRole('heading', { name: 'Resultado da busca salva' }).waitFor();

  await indice.selectOption('bible');
  await page.getByText('111 versículos no índice.', { exact: true }).waitFor();
  await Promise.all([
    page.waitForRequest(request => request.url().includes('/api/catalog?corpus=summaries')),
    indice.selectOption('summaries'),
  ]);
  await indice.selectOption('bible');
  await page.getByText('111 versículos no índice.', { exact: true }).waitFor();
  const lateResponse = page.waitForResponse(response => response.url().includes('/api/catalog?corpus=summaries'));
  catalogLate.resolve();
  await lateResponse;
  await page.waitForFunction(() => performance.getEntriesByType('resource')
    .filter(entry => entry.name.includes('/api/catalog?corpus=summaries')).length === 3);
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert(await page.getByText('111 versículos no índice.', { exact: true }).isVisible());
  assert.equal(await livros.getByRole('option', { name: 'Resumo atrasado' }).count(), 0);
  assert(await page.getByRole('heading', { name: 'Resultado da busca salva' }).isVisible());

  console.log('Catálogo: histórico em outro índice, erro e nova tentativa, respostas atrasadas e resultado confirmado verificados.');
} finally {
  catalogFirst.resolve();
  catalogLate.resolve();
  savedResult.resolve();
  try { await browser?.close(); } finally { await web.close(); }
}
