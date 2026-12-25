# Concordância bíblica 1.0.2 — uso local

Este pacote contém a interface já compilada, a API Python e a Bíblia Livre,
sem credenciais nem dados pessoais. Não depende de Node.js em execução.
Escopo validado: Python 3.12 em Linux x86_64, Chromium com Web Locks. Requer Python 3.12 e instalação inicial das dependências Python fixadas
em requirements.txt. Em uma pasta extraída, execute:

    python -m venv .venv
    source .venv/bin/activate
    python -m pip install --only-binary=:all: -r requirements.txt
    python -m pip check
    python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --no-access-log

Acesse http://127.0.0.1:8000. Depois da instalação, a busca local não
precisa de conexão externa. O pacote não inclui Python, wheels ou instalador
de sistemas operacionais. Pare o servidor com Ctrl+C. Não exponha à internet.

Favoritos e histórico ficam no navegador; use sempre a mesma origem.
Sem Web Locks ou quando outra aba alterou os dados, alterações da sessão
não são persistidas e podem se perder. Este produto não tem sincronização,
autenticação ou backup automático. Em cada seção (Favoritos e Buscas
recentes), abra **Cópia local**, baixe seu JSON e guarde-o em local privado.
Os arquivos não são criptografados e incluem a lista da sessão. Para
restaurar, escolha o JSON correspondente e confirme a substituição somente
daquela lista. O limite é 2 MB por arquivo, com até 10.000 favoritos ou
12 buscas recentes; arquivos inválidos, Web Locks ausentes e conflitos
de versões impedem a gravação. Exporte antes de substituir registros ou
mudar de navegador/perfil. Nenhum desses arquivos é enviado à API.

Consulte LICENSE, docs/FONTES.md e licenses/ para avisos e atribuições da
Bíblia Livre (CC BY 3.0 BR), DM Sans (OFL 1.1), React, React DOM, Scheduler e Vite
(MIT e avisos incluídos no arquivo de licença do Vite). A edição porbr2018 não foi alterada intencionalmente; consulte licenses/Biblia-Livre.txt. Backups da versão anterior são aceitos; reexporte para preservar o aviso correto. Guarde também o backup anterior se precisar reverter para uma versão mais antiga. Não estão
incluídos textos de outras editoras. SHA256SUMS lista hashes dos arquivos.

No Linux, após extrair, confira os arquivos com `sha256sum -c SHA256SUMS`.
A conferência identifica corrupção acidental; não substitui uma assinatura.

## Atualização e recuperação

Conserve o ZIP anterior e exporte backups separados de favoritos e histórico antes de trocar a versão. Pare o servidor e extraia em pasta nova; instale o ambiente virtual e veja VERSION.txt e SHA256SUMS. Inicie no mesmo endereço, porta e perfil; os dados ficam na origem do navegador, não na pasta do programa. Para reverter, pare o servidor, reinicie a versão anterior na mesma origem e confira os dados antes de restaurar. Não apague o armazenamento para atualizar. Se estiver corrompido, preserve o perfil original e importe os backups em novo perfil; o aplicativo não sobrescreve automaticamente dados corrompidos.

O pacote inclui os textos de licença dos 13 componentes Python fixados em licenses/python e inventário DEPENDENCIAS.txt. HTTPX e suas dependências exclusivas de teste não integram o pacote. O lock fixa versões, não hashes das wheels; instalação inicial exige acesso ao índice confiável. Windows/macOS e outros navegadores não foram validados.
