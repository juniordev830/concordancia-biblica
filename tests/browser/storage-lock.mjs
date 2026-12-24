import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { preview } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright-core');
const web = await preview({root: fileURLToPath(new URL('../../', import.meta.url)), configFile: false, preview: {host: '127.0.0.1', port: 0}});
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, headless: true, args: ['--disable-background-networking', '--no-proxy-server'] });
  const origin = 'http://127.0.0.1:' + web.httpServer.address().port;
  const context = await browser.newContext({serviceWorkers: 'block'});
  const key = 'concordancia-favoritos-v2';
  const makeRow = id => ({id, reference: id, book: 'Ficha fictícia', testament: 'NT', text: 'Texto demonstrativo.', occurrences: 1, match: 'text'});
  const first = makeRow('Registro A');
  const second = makeRow('Registro B');
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === '/api/catalog') return route.fulfill({json:{entries:1,books:[]}});
    if (url.pathname === '/api/search') return route.fulfill({json:{matches:1,occurrences:1,rows:[second]}});
    return route.continue();
  });
  const a = await context.newPage(), b = await context.newPage();
  a.setDefaultTimeout(5000); b.setDefaultTimeout(5000);
  await Promise.all([a.goto(origin), b.goto(origin)]);
  await b.getByRole('searchbox', { name: 'Palavra, expressão ou referência' }).fill('Registro B');
  await b.getByRole('button', {name:'Pesquisar',exact:true}).click();
  const button = b.getByRole('button', {name:'Favorito: Registro B'});
  await button.waitFor();
  await a.evaluate(async ({key,first}) => {
    if (!navigator.locks) throw Error('Web Locks unavailable');
    const gate = Promise.withResolvers();
    window.releaseTestLock = gate.resolve;
    await new Promise(resolve => {
      void navigator.locks.request('concordancia:' + key, async () => {
        resolve();
        await gate.promise;
        localStorage.setItem(key, JSON.stringify([first]));
      });
    });
  }, {key,first});
  await button.click();
  // Before A releases the lock, B must wait rather than publish a stale snapshot.
  await b.waitForFunction(key => navigator.locks.query().then(state => state.pending.some(lock => lock.name === 'concordancia:' + key)), key);
  assert.equal(await b.evaluate(key => localStorage.getItem(key), key), null);
  await a.evaluate(() => window.releaseTestLock());
  await b.getByRole('alert').filter({hasText:'Outra aba alterou'}).waitFor();
  assert.deepEqual(await b.evaluate(key => JSON.parse(localStorage.getItem(key)), key), [first]);
  assert.equal(await button.getAttribute('aria-pressed'), 'true');
  // The rejected changes stay in the current UI, but must not overwrite the winner.
  await b.reload();
  await b.locator('#favoritos summary').filter({hasText:'Registro A'}).waitFor();
  assert.deepEqual(await b.evaluate(key => JSON.parse(localStorage.getItem(key)), key), [first]);
  console.log('Web Locks: pending writer waits, detects stale snapshot and preserves winning record.');
} finally {
  await browser?.close();
  await new Promise(resolve => web.httpServer.close(resolve));
}
