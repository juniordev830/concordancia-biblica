import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filterFavorites, filterHistory, describeSearch, exportMatches, parseSavedFavorites, parseSavedHistory, recentQueries, searchUrl } from '../src/search.ts';

import type { Match } from '../src/search.ts';

const search = { q: '  João & fé  ', mode: 'expression' as const, book: '', testament: 'NT', corpus: 'bible' as const };
test('CSV inclui atribuição, aspas escapadas e campos textuais seguros', () => {
  const row = { id: 'JO.1.1', book: 'João', reference: 'João 1:1', testament: 'NT',
    text: '= "anotação; teste"', occurrences: 2, match: 'text' as const };
  const csv = exportMatches([row], 'bible');
  assert.ok(csv.includes(`"João 1:1";"'= ""anotação; teste""";2;`));
  assert.match(csv, /Bíblia Livre.*porbr2018.*CC BY 3\.0 BR/);
  assert.ok(csv.includes("https://creativecommons.org/licenses/by/3.0/br/"));
  assert.ok(csv.includes("https://sites.google.com/site/biblialivre/"));
  assert.ok(!exportMatches([row], "summaries").includes("Bíblia Livre"));
});
test('valida o histórico e os favoritos salvos antes de renderizar', () => {
  const match = { id: 'JO.1.1', book: 'João', reference: 'João 1:1', testament: 'NT', text: 'Exemplo', occurrences: 0, match: 'reference' };
  assert.deepEqual(parseSavedHistory(JSON.stringify([search])), [search]);
  assert.deepEqual(parseSavedFavorites(JSON.stringify([match])), [match]);
  assert.throws(() => parseSavedHistory(JSON.stringify([{ ...search, q: null }])), /Formato inválido/);
  assert.throws(() => parseSavedFavorites('[null]'), /Formato inválido/);
});
test('URL preserva acentos e caracteres do filtro sem injetar parâmetros', () => {
  const url = new URL(searchUrl(search), 'http://localhost');
  assert.equal(url.searchParams.get('q'), 'João & fé');
  assert.equal(url.searchParams.get('testament'), 'NT');
  assert.equal([...url.searchParams].length, 7);
});
test('histórico evita duplicatas e guarda as últimas doze consultas', () => {
  const history = Array.from({ length: 14 }, (_, index) => ({ ...search, q: String(index) }));
  assert.equal(recentQueries(history, search).length, 12);
  assert.deepEqual(recentQueries([search], { ...search, q: search.q.trim() }), [{ ...search, q: search.q.trim() }]);
});

test('descrição da consulta mostra termo, índice e filtros aplicados', () => {
  assert.equal(describeSearch(search), 'João & fé · Bíblia Livre · expressão exata · Novo Testamento');
  assert.equal(describeSearch({ ...search, book: 'Livro fictício', corpus: 'summaries', mode: 'words' }),
    'João & fé · Resumos originais · todas as palavras · Novo Testamento · Livro fictício');
  assert.equal(describeSearch({ ...search, testament: '' }), 'João & fé · Bíblia Livre · expressão exata');
});

test('filtra favoritos por referência e texto, sem alterar a lista original', () => {
  const favorites: Match[] = [
    { id: '1', book: 'João', reference: 'João 15:8', testament: 'NT', text: 'Fruto da fé.', occurrences: 1, match: 'text' },
    { id: '2', book: 'Atos', reference: 'Atos 1:1', testament: 'NT', text: 'Palavras de fé.', occurrences: 1, match: 'text' },
  ];
  assert.deepEqual(filterFavorites(favorites, '  JOAO   fe '), [favorites[0]]);
  assert.deepEqual(filterFavorites(favorites, '15:8'), [favorites[0]]);
  assert.deepEqual(filterFavorites(favorites, 'não consta'), []);
  assert.deepEqual(filterFavorites(favorites, '  '), favorites);
  assert.equal(favorites.length, 2);
});

test('filtra buscas recentes pelo texto e pelos critérios, sem alterar o histórico', () => {
  const other = { ...search, q: 'Oração', corpus: 'summaries' as const, book: 'Atos' };
  const history = [search, other];
  assert.deepEqual(filterHistory(history, 'novo  JOAO EXATA'), [search]);
  assert.deepEqual(filterHistory(history, 'ORACAO originais atos'), [other]);
  assert.deepEqual(filterHistory(history, 'JOAO originais'), []);
  assert.equal(filterHistory(history, ' '), history);
  assert.deepEqual(history, [search, other]);
});
