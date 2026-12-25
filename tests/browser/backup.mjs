import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { preview } from 'vite';

const {chromium} = createRequire(import.meta.url)('playwright-core');
const web = await preview({root:fileURLToPath(new URL('../../', import.meta.url)), configFile:false, preview:{host:'127.0.0.1',port:0}});
let browser;
try {
  browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH, headless:true,args:['--disable-background-networking','--no-proxy-server']});
  const origin = 'http://127.0.0.1:' + web.httpServer.address().port;
  const context = await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:844},acceptDownloads:true});
  const a = await context.newPage(), b = await context.newPage();
  const keys = ['concordancia-favoritos-v2','concordancia-historico-v2'];
  const snapshot = page => page.evaluate(keys => keys.map(key => localStorage.getItem(key)), keys);
  const row = {id:'registro-a',reference:'Registro A',book:'Ficha fictícia',testament:'NT',text:'Texto demonstrativo.',occurrences:1,match:'text'};
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === '/api/catalog') return route.fulfill({json:{entries:1,books:[]}});
    if (url.pathname === '/api/search') return route.fulfill({json:{matches:1,occurrences:1,rows:[row]}});
    return route.continue();
  });
  await a.goto(origin);
  await a.getByRole('searchbox',{name:'Palavra, expressão ou referência'}).fill('Consulta fictícia');
  await a.getByRole('button',{name:'Pesquisar',exact:true}).click();
  await a.getByRole('button',{name:'Favorito: Registro A'}).click();
  await a.waitForFunction(keys => keys.every(key => localStorage.getItem(key)),keys);
  const original = await snapshot(a);
  const bufferOf = async (page,label) => {
    await page.getByText('Cópia local de '+label,{exact:true}).click();
    const event = page.waitForEvent('download');
    await page.getByRole('button',{name:'Baixar cópia de '+label}).click();
    const download = await event;
    const chunks = [];
    for await (const chunk of await download.createReadStream()) chunks.push(chunk);
    return Buffer.concat(chunks);
  };
  const favorites = await bufferOf(a,'favoritos'), history = await bufferOf(a,'histórico');
  assert.deepEqual(JSON.parse(favorites).entries, [row]);
  assert.equal(JSON.parse(history).entries[0].q, 'Consulta fictícia');
  assert.match(favorites.toString(), /CC BY 3\.0 BR/);
  assert.deepEqual(await snapshot(a), original);
  const upload = (page,label,buffer) => page.getByLabel('Selecionar cópia de '+label).setInputFiles({name:'fixture.json',mimeType:'application/json',buffer});
  await upload(a,'favoritos',Buffer.from([0xff]));
  await a.getByRole('status').filter({hasText:'Cópia inválida'}).waitFor();
  assert.deepEqual(await snapshot(a), original);
  await upload(a,'favoritos',history);
  await a.getByRole('status').filter({hasText:'Cópia inválida'}).waitFor();
  assert.deepEqual(await snapshot(a), original);
  const emptyFavorites = Buffer.from(JSON.stringify({...JSON.parse(favorites),entries:[]}));
  await upload(a,'favoritos',emptyFavorites);
  await a.getByRole('button',{name:'Cancelar restauração'}).click();
  assert.deepEqual(await snapshot(a), original);
  await upload(a,'favoritos',emptyFavorites);
  await a.getByRole('button',{name:'Confirmar restauração de favoritos'}).click();
  await a.getByRole('status').filter({hasText:'Cópia restaurada e gravada'}).waitFor();
  assert.deepEqual(await snapshot(a),['[]',original[1]]);
  const legacyFavorites = Buffer.from(JSON.stringify({...JSON.parse(favorites),
    attribution:'Bíblia Livre (BLIVRE) © 2018 Diego Santos, Mario Sérgio e Marco Teles · CC BY 4.0 https://ebible.org/find/details.php?id=porbr2018; resumos didáticos originais.'}));
  await upload(a,'favoritos',legacyFavorites);
  await a.getByRole('button',{name:'Confirmar restauração de favoritos'}).click();
  await a.getByRole('status').filter({hasText:'Cópia restaurada e gravada'}).waitFor();
  assert.deepEqual((await snapshot(a)).map(JSON.parse),original.map(JSON.parse));
  await a.reload();
  await a.locator('#favoritos summary').filter({hasText:'Registro A'}).waitFor();
  // A stale second tab must not restore an earlier snapshot over a newer one.
  await b.goto(origin);
  await b.getByText('Cópia local de favoritos',{exact:true}).click();
  await upload(b,'favoritos',favorites);
  await a.getByText('Cópia local de favoritos',{exact:true}).click();
  await upload(a,'favoritos',emptyFavorites);
  await a.getByRole('button',{name:'Confirmar restauração de favoritos'}).click();
  await a.getByRole('status').filter({hasText:'Cópia restaurada e gravada'}).waitFor();
  await b.getByRole('button',{name:'Confirmar restauração de favoritos'}).click();
  await b.getByRole('status').filter({hasText:'Não foi possível restaurar'}).waitFor();
  assert.deepEqual(await snapshot(b),['[]',original[1]]);
  // Independent history restore with confirmation and preserved favorites.
  await a.getByText('Cópia local de histórico',{exact:true}).click();
  await upload(a,'histórico',Buffer.from(JSON.stringify({...JSON.parse(history),entries:[]})));
  await a.getByRole('button',{name:'Confirmar restauração de histórico'}).click();
  await a.locator('#buscas').getByRole('status').filter({hasText:'Cópia restaurada e gravada'}).waitFor();
  assert.deepEqual(await snapshot(a),['[]','[]']);
  await a.reload();
  assert.deepEqual(await snapshot(a),['[]','[]']);
  // Storage quota failure must preserve the old list and not report success.
  await a.getByText('Cópia local de histórico',{exact:true}).click();
  await a.evaluate(() => {
    const originalSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key,value) {
      if (key === 'concordancia-historico-v2') throw new DOMException('fixture quota','QuotaExceededError');
      return originalSetItem.call(this,key,value);
    };
  });
  await upload(a,'histórico',history);
  await a.getByRole('button',{name:'Confirmar restauração de histórico'}).click();
  await a.locator('#buscas').getByRole('status').filter({hasText:'Não foi possível restaurar'}).waitFor();
  assert.deepEqual(await snapshot(a),['[]','[]']);
  // Corrupt original is intentionally preserved, never silently replaced by import.
  await a.reload();
  await a.evaluate(key => localStorage.setItem(key,'{corrompido'),keys[1]);
  await a.reload();
  await a.getByText('Cópia local de histórico',{exact:true}).click();
  await upload(a,'histórico',history);
  await a.getByRole('button',{name:'Confirmar restauração de histórico'}).click();
  await a.locator('#buscas').getByRole('status').filter({hasText:'Não foi possível restaurar'}).waitFor();
  assert.deepEqual(await snapshot(a),['[]','{corrompido']);
  await a.evaluate(key => localStorage.setItem(key,'[]'),keys[1]);
  // Missing Web Locks refuses even a valid restore.
  await context.addInitScript(() => Object.defineProperty(navigator,'locks',{value:undefined,configurable:true}));
  const c = await context.newPage();
  await c.goto(origin);
  await c.getByText('Cópia local de histórico',{exact:true}).click();
  await upload(c,'histórico',history);
  await c.getByRole('button',{name:'Confirmar restauração de histórico'}).click();
  await c.getByRole('status').filter({hasText:'Não foi possível restaurar'}).waitFor();
  assert.deepEqual(await snapshot(c),['[]','[]']);
  console.log('Cópias locais: exportação, validação UTF-8/tipo, cancelamento, restauração independente, persistência após reload, conflito de abas, quota, original corrompido e ausência de Web Locks.');
} finally {
  await browser?.close();
  await new Promise(resolve => web.httpServer.close(resolve));
}
