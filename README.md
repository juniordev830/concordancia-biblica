# Concordância bíblica

**Navegação** · [Como executar](#como-executar) · [API Python](#api-python) · [Exemplo de uso](#exemplo-de-uso) · [Código e estudo](docs/ENGENHARIA_REVERSA.md) · [API](docs/API.md)

Busca por palavras, expressões e referências na Bíblia Livre, filtros, paginação, contagem, favoritos, histórico e API documentada.

## Como executar

Requisitos: Node.js 24 e npm. Para a concordância, Python 3.12 também é necessário.

```bash
npm ci
npm run dev
```

Abra o endereço local informado pelo Vite. Para conferir o projeto:

```bash
npm test
npm run build
```

Para repetir opcionalmente o teste de paginação no Chromium (sem alterar as
dependências registradas), depois do build:

```bash
npm install --no-save --package-lock=false playwright-core@1.65.1
# Informe o caminho de um binário Chromium já instalado.
CHROMIUM_PATH=/caminho/para/chromium node tests/browser/pagination.mjs
```

## API Python

Em outro terminal, a partir da pasta do projeto:

```bash
python -m venv .venv
# Windows: .venv\Scripts\activate
# Linux/macOS: source .venv/bin/activate
python -m pip install -r requirements.txt
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
python -m unittest discover -s backend/tests -v
```

A documentação da API está em http://127.0.0.1:8000/docs. Em desenvolvimento, o Vite encaminha /api para a porta 8000. Para execução em produção local, faça `npm run build` antes de iniciar a API e abra http://127.0.0.1:8000.

## Exemplo de uso

Pesquise “oração” ou “João 15:8” e filtre por testamento ou livro. Escolha também o índice de resumos originais. Nos resultados paginados, use **Primeira página** ou **Última página** para ir direto às extremidades sem refazer a busca.

Ao navegar por teclado ou leitor de tela, cada botão **Favorito** identifica
a referência correspondente; seu estado pressionado indica se já está salva.
Os botões de remoção também identificam a referência.

Em **Favoritos**, procure por palavras do texto ou da referência. O filtro
ignora maiúsculas e acentos e não altera a lista salva nem a pesquisa principal.
Apague o termo para ver a lista completa.

Em **Buscas recentes**, filtre as últimas consultas por texto e critérios,
como `João expressão` ou `resumos Atos`. O filtro ignora caixa e acentos,
não apaga itens e não dispara uma consulta. Selecione um resultado para
refazer a busca original. **Limpar todo o histórico** apaga a lista salva,
mesmo quando um filtro está ativo.

## Limitações

As ocorrências contam termos normalizados na edição e consulta selecionadas. A busca não faz análise morfológica.

## Arquitetura e fontes

A interface usa React e TypeScript, com Vite para desenvolvimento e build. A lógica do domínio fica em módulos de `src/`, separados da interface, e os testes em `tests/`. Os dados pessoais dos recursos que exigem persistência usam armazenamento local do navegador. A concordância possui API FastAPI e índice local em `backend/`.

As fontes e licenças estão em [docs/FONTES.md](docs/FONTES.md). A licença do código está em [LICENSE](LICENSE). O fluxo em `.github/workflows/ci.yml` executa testes e build em pushes e pull requests.

## Código e roteiro de estudo

Como preservar a referência original de um versículo após normalizar o texto para a busca? O [guia de engenharia reversa](docs/ENGENHARIA_REVERSA.md) reúne o mapa dos módulos e uma pergunta técnica baseada no projeto.

Mantido por [João Junior](https://github.com/juniordev830).

Se outra aba salvar favoritos ou buscas recentes, uma aba desatualizada não sobrescreve os dados salvos. Ela avisa que novas alterações ficam apenas na sessão; recarregue para abrir a versão salva. A checagem não coordena gravações exatamente simultâneas.
