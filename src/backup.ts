import { bibleAttribution, parseSavedFavorites, parseSavedHistory, searchUrl } from './search.ts';
import type { Criteria, Match } from './search.ts';

export const maxBackupBytes = 2_000_000;
export type BackupKind = 'favorites' | 'history';
// Accept only this historical literal from v1.0.1, never emit it.
const legacyAttribution = 'Bíblia Livre (BLIVRE) © 2018 Diego Santos, Mario Sérgio e Marco Teles · CC BY 4.0 https://ebible.org/find/details.php?id=porbr2018; resumos didáticos originais.';
const attribution = bibleAttribution + ' Resumos didáticos originais.';
const format = 'concordancia-local';

export type BackupEntries = { favorites: Match[]; history: Criteria[] };

function validString(value: string, limit: number, allowEmpty = false, allowWhitespaceControls = false) {
  return value.length <= limit && (allowEmpty || !!value.trim()) && !/[\p{Cc}\p{Cs}]/u.test(allowWhitespaceControls ? value.replace(/[\t\r\n]/g, '') : value);
}

function exactKeys(value: object, keys: string[]) {
  const own = Object.keys(value);
  return own.length === keys.length && keys.every(key => Object.hasOwn(value,key));
}

export function encodeBackup<K extends BackupKind>(kind: K, entries: BackupEntries[K]): string {
  // Only known fields are exported, even if a legacy list has additional properties.
  const clean = kind === 'favorites'
    ? (entries as Match[]).map(({id, book, reference, testament, text, occurrences, match}) =>
      ({id, book, reference, testament, text, occurrences, match}))
    : (entries as Criteria[]).map(({q, mode, book, testament, corpus}) => ({q, mode, book, testament, corpus}));
  const raw = JSON.stringify({ format, version: 1, kind, attribution: kind === 'favorites' ? attribution : '', entries: clean });
  decodeBackup(kind, raw);
  return raw;
}

export function decodeBackup<K extends BackupKind>(kind: K, raw: string): BackupEntries[K] {
  const invalid = () => new Error('Cópia inválida ou incompatível.');
  if (new TextEncoder().encode(raw).byteLength > maxBackupBytes) throw invalid();
  const data = JSON.parse(raw);
  if (!data || typeof data !== 'object' || Array.isArray(data)
    || !exactKeys(data, ['format','version','kind','attribution','entries'])
    || data.format !== format || data.version !== 1 || data.kind !== kind
    || !(kind === 'favorites' ? [attribution, legacyAttribution].includes(data.attribution) : data.attribution === '') || !Array.isArray(data.entries)) throw invalid();
  if (kind === 'favorites') {
    if (data.entries.length > 10000) throw invalid();
    const entries = parseSavedFavorites(JSON.stringify(data.entries));
    if (entries.some(entry => !exactKeys(entry,['id','book','reference','testament','text','occurrences','match'])
      || !validString(entry.id,200) || !validString(entry.book,60) || !validString(entry.reference,200)
      || !validString(entry.text,20000) || !['AT','NT'].includes(entry.testament))
      || new Set(entries.map(entry => entry.id)).size !== entries.length) throw invalid();
    return entries as BackupEntries[K];
  }
  if (data.entries.length > 12) throw invalid();
  const entries = parseSavedHistory(JSON.stringify(data.entries));
  if (entries.some(entry => !exactKeys(entry,['q','mode','book','testament','corpus'])
    || !validString(entry.q,120,false,true) || !validString(entry.book,60,true) || !['','AT','NT'].includes(entry.testament))
    || new Set(entries.map(entry => searchUrl(entry))).size !== entries.length) throw invalid();
  return entries as BackupEntries[K];
}

export async function readBackup<K extends BackupKind>(kind: K, file: File): Promise<BackupEntries[K]> {
  if (file.size > maxBackupBytes) throw new Error('Cópia acima de 2 MB.');
  return decodeBackup(kind, new TextDecoder('utf-8', {fatal:true}).decode(await file.arrayBuffer()));
}
