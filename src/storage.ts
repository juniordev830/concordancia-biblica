import { useEffect, useRef, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';

const noLockWarning = 'Este navegador não oferece Web Locks. Os dados locais existentes serão preservados; favoritos e buscas alterados nesta sessão não serão gravados.';

export function useLocalState<T>(key: string, fallback: T, decode: (raw: string) => T): [T, Dispatch<SetStateAction<T>>, string, (value: T) => Promise<void>] {
  const [initial] = useState(() => {
    try {
      const raw = localStorage.getItem(key);
      return { value: raw === null ? fallback : decode(raw), error: '', raw };
    } catch {
      return {
        value: fallback,
        raw: null,
        error: 'Não foi possível abrir os dados locais. Os registros originais serão preservados e as alterações ficarão nesta sessão.',
      };
    }
  });
  const [state, setState] = useState(initial.value);
  const editRevision = useRef(0);
  const changeState: Dispatch<SetStateAction<T>> = value => {
    editRevision.current += 1;
    setState(value);
  };
  const lastSaved = useRef({ key, value: initial.value, raw: initial.raw });
  const conflict = useRef(false);
  const [error, setError] = useState(initial.error || (!navigator.locks ? noLockWarning : ''));
  useEffect(() => {
    if (initial.error || conflict.current) return;
    // Without a per-key lock a compare-and-write can overwrite another tab.
    if (!navigator.locks) {
      setError(noLockWarning);
      return;
    }
    if (lastSaved.current.key === key && Object.is(lastSaved.current.value, state)) return;
    let cancelled = false;
    function persist() {
      if (cancelled || conflict.current) return;
      // Check and write together while holding the same per-key lock across tabs.
      if (lastSaved.current.key !== key || localStorage.getItem(key) !== lastSaved.current.raw) {
        conflict.current = true;
        setError('Outra aba alterou estes dados locais. As mudanças desta aba ficam nesta sessão e se perdem ao recarregar.');
        return;
      }
      const raw = JSON.stringify(state);
      localStorage.setItem(key, raw);
      lastSaved.current = { key, value: state, raw };
      setError('');
    }
    async function persistSafely() {
      try {
        await navigator.locks.request('concordancia:' + key, persist);
      } catch {
        if (!cancelled) setError('O navegador impediu o armazenamento. As alterações podem se perder ao fechar a página.');
      }
    }
    void persistSafely();
    return () => { cancelled = true; };
  }, [key, state, initial]);
  async function restore(value: T) {
    if (!navigator.locks || initial.error || conflict.current) {
      throw new Error('Armazenamento não disponível; recarregue antes de restaurar.');
    }
    const expectedRevision = editRevision.current;
    await navigator.locks.request('concordancia:' + key, () => {
      // Never overwrite pending local edits, a stale tab, or an unreadable original.
      if (conflict.current || editRevision.current !== expectedRevision
        || lastSaved.current.value !== state
        || lastSaved.current.key !== key || localStorage.getItem(key) !== lastSaved.current.raw) {
        throw new Error('Os dados mudaram; recarregue antes de restaurar.');
      }
      const raw = JSON.stringify(value);
      // Single-key setItem is atomic on failure, including storage quota errors.
      localStorage.setItem(key, raw);
      lastSaved.current = { key, value, raw };
      editRevision.current += 1;
      setState(value);
      setError('');
    });
  }
  return [state, changeState, error, restore];
}
