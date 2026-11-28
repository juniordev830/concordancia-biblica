# Engenharia reversa e estudo — Concordância bíblica

## Objetivo e fluxo

Busca bíblica indexada com filtros e interface web. backend/search.py normaliza e indexa o corpus. backend/main.py serve o resultado, e src/search.ts constrói consultas e transforma dados para a interface.

**Tecnologias identificadas** · TypeScript, Python, React, FastAPI, Vite, Node.js.

**Revisão de referência** · `a99f910afe97`.

```mermaid
flowchart TD
    UI["Interface React"] --> API["FastAPI"]
    API --> Search["Pesquisa e normalização"]
    Search --> Index["Índice da coleção"]
    UI --> State["Estado local do navegador"]
```

## Mapa do código

| Caminho | Papel de leitura | Símbolos selecionados |
| --- | --- | --- |
| [backend/__init__.py](../backend/__init__.py) | Implementação | — |
| [backend/corpus.py](../backend/corpus.py) | Implementação | — |
| [backend/main.py](../backend/main.py) | Ponto de leitura para entrada ou composição | `Result`, `SearchResponse`, `catalog`, `query_index` |
| [backend/search.py](../backend/search.py) | Implementação | `normalize`, `Entry`, `Entry.reference`, `load_bible`, `make_index`, `search` |
| [src/App.tsx](../src/App.tsx) | Implementação | `App`, `run`, `favorite`, `downloadPage`, `isFavorite` |
| [src/main.tsx](../src/main.tsx) | Ponto de leitura para entrada ou composição | — |
| [src/search.ts](../src/search.ts) | Implementação | `exportMatches`, `isCriteria`, `isMatch`, `parseSavedList`, `searchUrl`, `recentQueries`, `getJson`, `cell`, `parseSavedHistory` |
| [src/storage.ts](../src/storage.ts) | Implementação | `useLocalState` |
| [vite.config.ts](../vite.config.ts) | Implementação | — |
| [index.html](../index.html) | Marcação ou estilos da interface | — |
| [src/style.css](../src/style.css) | Marcação ou estilos da interface | — |

## Configuração e referências

Ambiente e dependências: [package.json](../package.json), [requirements.txt](../requirements.txt).

Consulte o [contrato HTTP](API.md) para os parâmetros e o significado das respostas.

## Roteiro de estudo e desenvolvimento

1. Comece pelo fluxo descrito acima e localize seus pontos de entrada no mapa. Acompanhe uma entrada válida até a transformação ou a resposta.
2. Abra um teste relacionado ao fluxo e descreva qual regra ele protege. Compare o tratamento esperado para entradas válidas, inválidas e nos limites.
3. Ao adicionar uma regra, determine qual módulo controla o dado e cubra o caso nesse nível. Em seguida, confira o efeito no comando, na API ou na interface de entrada.

**Pergunta de entrevista**

Como preservar a referência original de um versículo após normalizar o texto para a busca?

## Testes versionados

Arquivos para começar a leitura dos cenários de teste: [backend/tests/test_search.py](../backend/tests/test_search.py), [tests/search.test.ts](../tests/search.test.ts).

Os comandos e versões de runtime usados no CI ficam em [.github/workflows/ci.yml](../.github/workflows/ci.yml).

[Voltar ao README](../README.md).
