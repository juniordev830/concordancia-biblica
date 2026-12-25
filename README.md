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

Para repetir os testes de interface no Chromium executados pelo CI,
depois de instalar as dependências registradas e fazer o build:

```bash
# Informe o caminho de um binário Chromium já instalado.
export CHROMIUM_PATH=/caminho/para/chromium
node tests/browser/pagination.mjs
node tests/browser/catalog.mjs
node tests/browser/storage-lock.mjs
node tests/browser/backup.mjs
```

## Pacote local de distribuição (candidato v1.0.2)

Após `npm ci`, `npm test` e `npm run build`, execute com Python 3.12:

```bash
python -m pip install --only-binary=:all: -r requirements.txt
python scripts/package_local.py concordancia-local.zip
```

Extraia em uma pasta nova e siga o [guia de uso local](docs/USO_LOCAL.md)
incluído como README. O pacote inclui somente a interface compilada, a API,
o corpus original, as instruções e avisos de licença; não inclui ambientes
virtuais, credenciais, Node.js, dependências Python instaladas nem dados
de usuário. Depois de instalar as dependências Python, funciona sem rede.
A montagem ZIP utiliza ordem, datas e permissões fixas; duas montagens
do mesmo build geram bytes iguais. Isso não certifica igualdade entre
sistemas operacionais ou versões de ferramentas diferentes. O arquivo
SHA256SUMS permite conferir integridade, mas não é assinatura digital.
O script usa um link físico atômico no mesmo diretório (requer sistema de arquivos local com suporte a hard links) e se recusa a substituir um pacote existente. Nenhuma publicação
automática é realizada.

## API Python

Em outro terminal, a partir da pasta do projeto:

```bash
python -m venv .venv
# Windows: .venv\Scripts\activate
# Linux/macOS: source .venv/bin/activate
python -m pip install --only-binary=:all: -r requirements-test.txt
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
python -m unittest discover -s backend/tests -v
```

A documentação da API está em http://127.0.0.1:8000/docs. Em desenvolvimento, o Vite encaminha /api para a porta 8000. Para servir o build localmente, faça `npm run build` antes de iniciar a API e abra http://127.0.0.1:8000. Com o servidor local ativo e o Chromium configurado como acima, `node tests/browser/local-api.mjs` verifica a busca, CSV, favoritos e histórico em um contexto de navegador isolado.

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

**Cópia local de favoritos / histórico:** exporte cada lista para um JSON
versionado, sem criptografia, incluindo os registros da sessão (mesmo
alterações ainda não gravadas). O JSON de favoritos inclui a atribuição da
Bíblia Livre ([CC BY 3.0 Brasil](https://creativecommons.org/licenses/by/3.0/br/)). Cópias da versão anterior são aceitas e a reexportação contém o aviso corrigido. Para restaurar, selecione o arquivo da lista correspondente,
confira a contagem e confirme a substituição. O arquivo é validado
localmente, em UTF-8, com limite de 2 MB, até 10.000 favoritos ou 12 buscas;
formatos incorretos, duplicatas e campos inesperados são recusados. Uma
restauração substitui somente a lista selecionada, sob o mesmo Web Lock
das demais gravações. Se outra aba mudou os dados, há gravação pendente,
ou o navegador recusa a gravação, a restauração é rejeitada; não há
envio à API. Guarde as cópias em local privado e exporte antes de substituir
uma lista ou mudar de origem/navegador.

O pacote exige Python 3.12 em Linux x86_64 (escopo verificado), com dependências diretas e transitivas fixadas por versão. Os testes usam HTTPX somente em requirements-test.txt. O ZIP contém VERSION.txt, CHANGELOG.md, SHA256SUMS e textos de licença das dependências Python de execução, além dos avisos JavaScript preservados no build. Consulte [instalação e recuperação](docs/USO_LOCAL.md) e [histórico](CHANGELOG.md). Não é um instalador nem distribuição publicada.

## Limitações

As ocorrências contam termos normalizados na edição e consulta selecionadas. A busca não faz análise morfológica. A aplicação foi projetada para uso local: não tem autenticação nem sincronização. As consultas passam pela API local e podem aparecer no log de acesso do Uvicorn (use `--no-access-log` para suprimir esses logs). Não exponha o servidor à internet.

## Arquitetura e fontes

A interface usa React e TypeScript, com Vite para desenvolvimento e build. A lógica do domínio fica em módulos de `src/`, separados da interface, e os testes em `tests/`. Os dados pessoais dos recursos que exigem persistência usam armazenamento local do navegador. A concordância possui API FastAPI e índice local em `backend/`.

<!-- mapa-arquitetura: referencia-2026-12-17 -->
```mermaid
flowchart TD
    subgraph MAPA["Fluxo do projeto"]
        subgraph painel["Interface no navegador"]
            app("Busca, filtros e favoritos<br/>src/App.tsx")
            http("Pedidos e respostas JSON<br/>src/search.ts")
            storage("Histórico e favoritos<br/>src/storage.ts · localStorage")
            backup("JSON local de favoritos e histórico<br/>src/BackupPanel.tsx · src/backup.ts")
            app -->|"exporta e confirma restauração"| backup
            backup -->|"valida e grava uma lista por vez"| storage
            app -->|"solicita catálogo e resultados"| http
            app -->|"grava com Web Locks; sem ele, só em memória"| storage
        end
        subgraph api["Servidor local"]
            routes("Rotas de catálogo e busca<br/>backend/main.py · FastAPI")
            index("Normalização e índices<br/>backend/search.py")
            routes -->|"filtra e pagina"| index
        end
        subgraph data["Fontes no repositório"]
            texto("Bíblia Livre<br/>backend/data/porbr2018_vpl.txt.gz")
            resumo("Resumos originais<br/>backend/corpus.py")
        end
        pacote("Pacote local ZIP<br/>scripts/package_local.py")
        pacote -->|"inclui interface compilada"| app
        pacote -->|"inclui API e requisitos"| routes
        pacote -->|"inclui corpus e atribuição"| texto
        http -->|"consulta /api em JSON"| routes
        index -->|"carrega Bíblia Livre"| texto
        index -->|"carrega resumos separados"| resumo
    end

    classDef blue fill:#DCEBFA,stroke:#54779D,color:#172B41
    classDef green fill:#DDF0E5,stroke:#51846D,color:#183A2B
    classDef peach fill:#FBE8D7,stroke:#A37549,color:#462E1B
    class app,http,storage,backup blue
    class routes,index green
    class texto,resumo peach
    style painel fill:#F1F6FD,stroke:#54779D,color:#172B41,rx:12,ry:12
    style api fill:#EFF8F2,stroke:#51846D,color:#183A2B,rx:12,ry:12
    style data fill:#FFF6ED,stroke:#A37549,color:#462E1B,rx:12,ry:12
    linkStyle default stroke:#51466e,stroke-width:2px
    style MAPA fill:#e4e8fb,stroke:#9b8cba,color:#232642,rx:14,ry:14
```

No código: [interface](src/App.tsx), [cliente HTTP e exportação](src/search.ts), e [conjunto de resumos](backend/corpus.py).

A busca não consulta um serviço bíblico externo: o [índice Python](backend/search.py) lê as fontes no disco. A interface ainda exige a [API local](backend/main.py) para pesquisar. Favoritos e histórico ficam apenas no [armazenamento do navegador](src/storage.ts), sem sincronização entre dispositivos. Em navegadores com Web Locks, a leitura da versão e a gravação são serializadas por chave. Se outra aba alterar a versão gravada, a aba desatualizada avisa e mantém suas mudanças só durante a sessão; recarregue antes de editar novamente. Sem Web Locks, a aplicação preserva os dados gravados, avisa desde a abertura e permite alterações apenas na sessão atual, que se perdem ao recarregar. Esse comportamento evita a sobrescrita concorrente sem prometer persistência em navegadores incompatíveis.

As fontes e licenças estão em [docs/FONTES.md](docs/FONTES.md). A licença do código está em [LICENSE](LICENSE). O fluxo em `.github/workflows/ci.yml` executa testes e build em pushes e pull requests.

## Código e roteiro de estudo

Como preservar a referência original de um versículo após normalizar o texto para a busca? O [guia de engenharia reversa](docs/ENGENHARIA_REVERSA.md) reúne o mapa dos módulos e uma pergunta técnica baseada no projeto.

Mantido por [João Junior](https://github.com/juniordev830).
