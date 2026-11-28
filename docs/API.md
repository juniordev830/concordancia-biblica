# API — backend/search.py normaliza e indexa o corpus. backend/main.py serve o resultado, e src/search.ts constrói consultas e transforma dados para a interface.

O FastAPI recebe parâmetros de consulta e delega a pesquisa ao índice da coleção selecionada. A interface de navegação consome esses recursos e mantém preferências locais.

| Recurso | Comportamento |
| --- | --- |
| `GET /api/catalog` | Aceita corpus e devolve books (livro e testamento) e entries (total de entradas no índice). |
| `GET /api/search` | Exige q de 1 a 120 caracteres. Aceita mode (words ou expression), book, testament, corpus, page (padrão 1) e limit (padrão 30, máximo 100). Devolve rows, matches e occurrences. |

Uma consulta vazia após normalização ou um livro fora do catálogo da coleção recebe 422. A linha de resposta inclui id, book, testament, reference, text, occurrences e match.

Implementação em [backend/main.py](../backend/main.py). [Guia do código](ENGENHARIA_REVERSA.md).
