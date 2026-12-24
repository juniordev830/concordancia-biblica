# Concordância bíblica 1.0 — uso local

Este pacote contém a interface já compilada, a API Python e a Bíblia Livre,
sem credenciais nem dados pessoais. Não depende de Node.js em execução.
Requer Python 3.12 e instalação inicial das dependências Python fixadas
em requirements.txt. Em uma pasta extraída, execute:

    python -m venv .venv
    # Linux/macOS: source .venv/bin/activate
    # Windows: .venv\Scripts\activate
    python -m pip install -r requirements.txt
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
Bíblia Livre (CC BY 4.0), DM Sans (OFL 1.1), React, React DOM, Scheduler e Vite
(MIT e avisos incluídos no arquivo de licença do Vite). A edição bíblica não foi alterada intencionalmente. Não estão
incluídos textos de outras editoras. SHA256SUMS lista hashes dos arquivos.

No Linux, após extrair, confira os arquivos com `sha256sum -c SHA256SUMS`.
A conferência identifica corrupção acidental; não substitui uma assinatura.
