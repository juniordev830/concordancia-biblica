# Não reutilizar o catálogo de outro índice

- A contagem e os livros disponíveis devem pertencer ao índice selecionado,
  mesmo ao abrir uma busca recente com outro índice.
- Enquanto o catálogo atual está pendente ou indisponível, não mostre contagem
  ou opções do índice anterior. Um livro explicitamente salvo na consulta fica
  visível e selecionado mesmo se o catálogo ainda não puder listá-lo.
- Um erro oferece nova tentativa para o índice atual, sem limpar a página de
  resultados confirmada ou a pesquisa salva. A falha do catálogo é separada
  do resultado da consulta.
- Uma resposta de uma solicitação abandonada, inclusive ao trocar A → B → A,
  não atualiza o formulário. Não se altera a origem dos dados nem o acervo.

## Teste de navegador, sem API real

Após `npm run build`, aponte para instalações locais de `playwright-core` e
Chromium. Todo tráfego de API recebe respostas fictícias no roteiro:

```sh
NODE_PATH=/caminho/para/node_modules CHROMIUM_PATH=/caminho/para/chromium \
  node tests/browser/catalog.mjs
```
