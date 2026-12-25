import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeBackup, decodeBackup } from '../src/backup.ts';
const favorite = {id:'fixture-a',book:'Exemplo',reference:'Exemplo 1:1',testament:'NT',text:'Texto fictício.',occurrences:1,match:'text' as const};
const history = {q:'busca fictícia',book:'',testament:'',mode:'words' as const,corpus:'bible' as const};
test('backup roundtrip independente das listas, inclusive vazias', () => {
  assert.deepEqual(decodeBackup('favorites', encodeBackup('favorites', [favorite])), [favorite]);
  assert.deepEqual(decodeBackup('history', encodeBackup('history', [history])), [history]);
  const spaced = {...history,q:'termos\tseparados'};
  assert.deepEqual(decodeBackup('history', encodeBackup('history', [spaced])), [spaced]);
  assert.deepEqual(decodeBackup('history', encodeBackup('history', [])), []);
  assert.throws(() => decodeBackup('history', encodeBackup('favorites', [favorite])));
});
test('rejeita formatos desconhecidos, entradas inesperadas, duplicatas e limites', () => {
  const encoded = JSON.parse(encodeBackup('favorites', [favorite]));
  for (const entries of [[{...favorite, unknown:'private'}], [favorite,favorite],[{...favorite,text:'\u0000'}],[{...favorite,occurrences:-1}]]) {
    assert.throws(() => decodeBackup('favorites', JSON.stringify({...encoded,entries})));
  }
  assert.throws(() => decodeBackup('favorites', JSON.stringify({...encoded,version:2})));
  assert.throws(() => decodeBackup('history', encodeBackup('history', Array(13).fill(history))));
  assert.throws(() => decodeBackup('favorites', ' '.repeat(2_000_001)));
});

test('corrige atribuição na exportação sem perder favoritos legados', () => {
  const data = JSON.parse(encodeBackup('favorites', [favorite]));
  assert.match(data.attribution, /CC BY 3\.0 BR/);
  assert.ok(data.attribution.includes('https://creativecommons.org/licenses/by/3.0/br/'));
  assert.ok(data.attribution.includes('porbr2018'));
  data.attribution = 'Bíblia Livre (BLIVRE) © 2018 Diego Santos, Mario Sérgio e Marco Teles · CC BY 4.0 https://ebible.org/find/details.php?id=porbr2018; resumos didáticos originais.';
  const restored = decodeBackup('favorites', JSON.stringify(data));
  assert.deepEqual(restored, [favorite]);
  assert.match(encodeBackup('favorites', restored), /CC BY 3\.0 BR/);
  data.attribution += ' arbitrário';
  assert.throws(() => decodeBackup('favorites', JSON.stringify(data)));
});
