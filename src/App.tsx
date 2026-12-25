import { useEffect, useRef, useState } from 'react';
import { describeSearch, exportMatches, filterFavorites, filterHistory, getJson, pageSize, parseSavedFavorites, parseSavedHistory, recentQueries, searchUrl } from './search.ts';
import type { Catalog, Corpus, Criteria, Match, Matches } from './search.ts';
import { useLocalState } from './storage.ts';
import { BackupPanel } from './BackupPanel.tsx';

type CatalogState = { corpus: Corpus; data?: Catalog; error?: true };

const initial: Criteria = { q: '', mode: 'words', book: '', testament: '', corpus: 'bible' };

export default function App() {
  const [criteria, setCriteria] = useState(initial);
  const [catalogState, setCatalogState] = useState<CatalogState>();
  const [catalogAttempt, retryCatalog] = useState(0);
  const [results, setResults] = useState<Matches>();
  const [page, setPage] = useState(1);
  const [lastSearch, setLastSearch] = useState<Criteria>();
  const [pending, setPending] = useState(false);
  const [issue, setIssue] = useState('');
  const [history, setHistory, historyError, restoreHistory] = useLocalState<Criteria[]>('concordancia-historico-v2', [], parseSavedHistory);
  const [favorites, setFavorites, favoriteError, restoreFavorites] = useLocalState<Match[]>('concordancia-favoritos-v2', [], parseSavedFavorites);
  const [favoriteQuery, setFavoriteQuery] = useState('');
  const [historyQuery, setHistoryQuery] = useState('');
  const visibleHistory = filterHistory(history, historyQuery);
  const visibleFavorites = filterFavorites(favorites, favoriteQuery);
  const request = useRef<AbortController>(null);
  const activeCatalog = catalogState?.corpus === criteria.corpus ? catalogState : undefined;
  const catalog = activeCatalog?.data;
  const catalogIssue = activeCatalog?.error;
  const totalPages = results ? Math.ceil(results.matches / pageSize) : 0;
  const bookOptions = catalog?.books.filter(item => !criteria.testament || item.testament === criteria.testament) ?? [];
  const showSavedBook = criteria.book && !bookOptions.some(item => item.book === criteria.book);
  const apiError = 'Não foi possível consultar o servidor. Confirme se a API está rodando.';

  useEffect(() => {
    const controller = new AbortController();
    const corpus = criteria.corpus;
    setCatalogState({ corpus });
    getJson<Catalog>('/api/catalog?corpus=' + corpus, controller.signal).then(data => {
      if (!controller.signal.aborted) setCatalogState({ corpus, data });
    }).catch(() => {
      if (!controller.signal.aborted) setCatalogState({ corpus, error: true });
    });
    return () => controller.abort();
  }, [catalogAttempt, criteria.corpus]);
  useEffect(() => () => request.current?.abort(), []);

  async function run(input: Criteria, targetPage?: number) {
    const isNewSearch = targetPage === undefined;
    const requestedPage = targetPage ?? 1;
    const cleaned = { ...input, q: input.q.trim() };
    if (!cleaned.q) {
      setIssue('Digite uma palavra, expressão ou referência.');
      return;
    }
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setIssue('');
    try {
      const data = await getJson<Matches>(searchUrl(cleaned, requestedPage), controller.signal);
      if (controller.signal.aborted) return;
      setResults(data);
      setPage(requestedPage);
      setLastSearch(cleaned);
      if (isNewSearch) setHistory(previous => recentQueries(previous, cleaned));
    } catch (cause) {
      if (!controller.signal.aborted) setIssue(cause instanceof Error && typeof cause.message === 'string' && !cause.message.includes('fetch') ? cause.message : apiError);
    } finally {
      if (!controller.signal.aborted) setPending(false);
    }
  }

  const isFavorite = (entry: Match) => favorites.some(item => item.id === entry.id);
  function favorite(entry: Match) {
    setFavorites(previous => previous.some(item => item.id === entry.id)
      ? previous.filter(item => item.id !== entry.id) : [...previous, entry]);
  }

  function downloadPage() {
    if (!results?.rows.length || !lastSearch) return;
    const file = new Blob(['\uFEFF', exportMatches(results.rows, lastSearch.corpus)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'referencias-pagina-' + page + '.csv';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return <div className="split">
    <div className="stack">
      <section className="panel stack">
        <form className="form" onSubmit={event => { event.preventDefault(); void run(criteria); }}>
          <label>Palavra, expressão ou referência<input required type="search" maxLength={120} placeholder="Ex.: oração ou João 15" value={criteria.q} onChange={event => setCriteria({ ...criteria, q: event.target.value })} /></label>
          <label>Índice<select value={criteria.corpus} onChange={event => {
            setCriteria({ ...criteria, corpus: event.target.value as Corpus, book: '' });
          }}><option value="bible">Bíblia Livre</option><option value="summaries">Resumos originais</option></select></label>
          <div className="three collapse">
            <label>Modo<select value={criteria.mode} onChange={event => setCriteria({ ...criteria, mode: event.target.value as Criteria['mode'] })}>
              <option value="words">Todas as palavras</option><option value="expression">Expressão exata</option>
            </select></label>
            <label>Testamento<select value={criteria.testament} onChange={event => setCriteria({ ...criteria, testament: event.target.value, book: '' })}>
              <option value="">Ambos</option><option value="AT">Antigo</option><option value="NT">Novo</option>
            </select></label>
            <label>Livro<select value={criteria.book} onChange={event => setCriteria({ ...criteria, book: event.target.value })}>
              <option value="">Todos do índice</option>
              {showSavedBook && <option value={criteria.book}>{criteria.book}</option>}
              {bookOptions.map(item => <option key={item.book}>{item.book}</option>)}
            </select></label>
          </div>
          <button className="primary">{pending ? 'Pesquisar novamente' : 'Pesquisar'}</button>
        </form>
        {!catalogIssue && <p className="muted">{catalog ? catalog.entries.toLocaleString('pt-BR') + (criteria.corpus === 'bible' ? ' versículos no índice.' : ' resumos didáticos no índice.') : 'Carregando informações do índice.'}</p>}
        <small>Texto bíblico: <a href="https://ebible.org/details.php?id=porbr2018">Bíblia Livre (BLIVRE)</a> · edição porbr2018 · © 2018 <a href="https://sites.google.com/site/biblialivre/">Diego Santos, Mario Sérgio e Marco Teles</a> · <a href="https://creativecommons.org/licenses/by/3.0/br/">CC BY 3.0 BR</a> · conversão gzip e indexação, sem alteração intencional dos versículos.</small>
        {catalogIssue && <div className="row"><p role="alert" className="error">Catálogo indisponível.</p><button onClick={() => retryCatalog(catalogAttempt + 1)}>Recarregar catálogo</button></div>}
        {issue && <p role="alert" className="error">{issue}</p>}
        {[...new Set([historyError, favoriteError].filter(Boolean))].map(message => <p role="alert" className="error" key={message}>{message}</p>)}
      </section>
      <section className="panel stack" id="resultados" tabIndex={-1}>
        <h2>Resultados</h2>
        {results && lastSearch && <p className="muted">Consulta exibida: {describeSearch(lastSearch)}</p>}
        <p className="muted" role="status">{pending ? 'Pesquisando…' : results ? results.matches + ' referência(s) · ' + results.occurrences + ' ocorrência(s) no índice consultado' : 'Faça uma pesquisa para ver as referências.'}</p>
        {results?.matches === 0 && <p>Nenhum resultado. Experimente outra palavra ou retire um filtro.</p>}
        {results && results.rows.length > 0 && <button disabled={pending} onClick={downloadPage}>Baixar página em CSV</button>}
        <ul className="list">{results?.rows.map(entry => <li className="subtle stack" key={entry.id}>
          <div className="row between"><h3>{entry.reference}</h3><button aria-label={`Favorito: ${entry.reference}`} aria-pressed={isFavorite(entry)} onClick={() => favorite(entry)}>Favorito</button></div>
          <p>{entry.text}</p><small>{entry.match === 'reference' ? 'Correspondência na referência' : entry.occurrences + ' ocorrência(s) neste resultado'}</small>
        </li>)}</ul>
        {lastSearch && totalPages > 1 && <nav className="row" aria-label="Paginação de resultados">
          <button type="button" disabled={pending || page === 1} onClick={() => void run(lastSearch, 1)}>Primeira página</button>
          <button disabled={pending || page === 1} onClick={() => void run(lastSearch, page - 1)}>Anterior</button>
          <span>Página {page} de {totalPages}</span>
          <button disabled={pending || page >= totalPages} onClick={() => void run(lastSearch, page + 1)}>Próxima</button>
          <button type="button" disabled={pending || page >= totalPages} onClick={() => void run(lastSearch, totalPages)}>Última página</button>
        </nav>}
      </section>
    </div>
    <aside className="stack">
      <section className="panel stack" id="favoritos" tabIndex={-1}>
        <h2>Favoritos</h2>
        <BackupPanel kind="favorites" entries={favorites} restore={restoreFavorites} />
        {!favorites.length && <p className="muted">Marque uma referência para consultá-la depois.</p>}
        {favorites.length > 0 && <>
          <label>Buscar nos favoritos<input type="search" maxLength={120} value={favoriteQuery}
            onChange={event => setFavoriteQuery(event.target.value)} /></label>
          {favoriteQuery.trim() && <p className="muted" role="status">{visibleFavorites.length === 0
            ? 'Nenhum favorito corresponde à busca.'
            : visibleFavorites.length + ' de ' + favorites.length + ' favorito(s).'}</p>}
        </>}
        <ul className="list">{visibleFavorites.map(entry => <li className="subtle" key={entry.id}><details>
          <summary>{entry.reference}</summary><p>{entry.text}</p>
          <button className="quiet" aria-label={`Remover favorito: ${entry.reference}`} onClick={() => favorite(entry)}>Remover favorito</button>
        </details></li>)}</ul>
      </section>
      <section className="panel stack" id="buscas" tabIndex={-1}>
        <h2>Buscas recentes</h2>
        <BackupPanel kind="history" entries={history} restore={restoreHistory} />
        {!history.length && <p className="muted">Suas últimas buscas ficam neste navegador.</p>}
        {history.length > 0 && <>
          <label>Filtrar buscas recentes<input type="search" maxLength={120} value={historyQuery}
            onChange={event => setHistoryQuery(event.target.value)} /></label>
          {historyQuery.trim() && <p className="muted" role="status">{visibleHistory.length === 0
            ? 'Nenhuma busca recente corresponde ao filtro.'
            : visibleHistory.length + ' de ' + history.length + ' busca(s) recente(s).'}</p>}
        </>}
        <ul className="list">{visibleHistory.map(item => <li key={searchUrl(item)}><button className="selection" onClick={() => {
          setCriteria(item);
          void run(item);
        }}>{item.q}{item.book ? ' · ' + item.book : item.testament ? ' · ' + item.testament : ''} · {item.mode === 'words' ? 'palavras' : 'expressão'} · {item.corpus === 'bible' ? 'Bíblia Livre' : 'resumos'}</button></li>)}</ul>
        {history.length > 0 && <button className="quiet" onClick={() => { setHistory([]); setHistoryQuery(''); }}>Limpar todo o histórico</button>}
        <a href="/docs">Documentação da API</a>
      </section>
    </aside>
  </div>;
}
