import { useState } from 'react';
import { encodeBackup, readBackup } from './backup.ts';
import type { BackupKind, BackupEntries } from './backup.ts';

export function BackupPanel<K extends BackupKind>({ kind, entries, restore }: {
  kind: K;
  entries: BackupEntries[K];
  restore: (value: BackupEntries[K]) => Promise<void>;
}) {
  const [pending, setPending] = useState<BackupEntries[K]>();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const label = kind === 'favorites' ? 'favoritos' : 'histórico';
  function exportBackup() {
    try {
      const raw = encodeBackup(kind, entries);
      const url = URL.createObjectURL(new Blob([raw], {type:'application/json;charset=utf-8'}));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'concordancia-' + label + '.json';
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage('Cópia gerada. Guarde-a em local privado.');
    } catch {
      setMessage('Não foi possível gerar a cópia (dados incompatíveis ou limite de tamanho).');
    }
  }
  return <details className="subtle stack">
    <summary>Cópia local de {label}</summary>
    <p>Arquivo JSON sem criptografia. Inclui toda a lista exibida na sessão, inclusive dados ainda não gravados. Não compartilhe informações privadas.</p>
    <button type="button" disabled={busy} onClick={exportBackup}>Baixar cópia de {label}</button>
    <label>Selecionar cópia de {label}<input type="file" accept=".json,application/json" disabled={busy}
      onChange={async event => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = '';
        setPending(undefined);
        setMessage('');
        if (!file) return;
        setBusy(true);
        try {
          setPending(await readBackup(kind, file));
        } catch {
          setMessage('Cópia inválida, incompatível ou acima de 2 MB. Nenhum dado foi alterado.');
        } finally { setBusy(false); }
      }} /></label>
    {pending && <div className="stack">
      <p>A cópia tem {pending.length} registro(s). Restaurar substitui somente esta lista de {entries.length} registro(s).</p>
      <button type="button" disabled={busy} onClick={async () => {
        setBusy(true);
        try {
          await restore(pending);
          setPending(undefined);
          setMessage('Cópia restaurada e gravada neste navegador.');
        } catch {
          setMessage('Não foi possível restaurar. Os dados gravados foram preservados; confira o armazenamento e recarregue a página.');
        } finally { setBusy(false); }
      }}>Confirmar restauração de {label}</button>
      <button type="button" disabled={busy} onClick={() => {setPending(undefined); setMessage('Restauração cancelada.');}}>Cancelar restauração</button>
    </div>}
    {message && <p role="status">{message}</p>}
  </details>;
}
