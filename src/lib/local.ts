import type { Row } from './types';
import { cleanApp } from './csv';

// Giữ đúng tên kho của bản v1 (IndexedDB "screentime", store "usage", khoá [date, app])
// để dữ liệu đã nhập trước đây vẫn còn. Đừng đổi.
const DB_NAME = 'screentime';
const STORE = 'usage';
let dbp: Promise<IDBDatabase> | null = null;

function db(): Promise<IDBDatabase> {
  dbp ??= new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => {
      const s = r.result.createObjectStore(STORE, { keyPath: ['date', 'app'] });
      s.createIndex('date', 'date');
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbp;
}

export async function localAll(): Promise<Row[]> {
  const d = await db();
  const all = await new Promise<Row[]>((res, rej) => {
    const r = d.transaction(STORE).objectStore(STORE).getAll();
    r.onsuccess = () => res((r.result as Row[]).map(({ date, app, minutes }) => ({ date, app, minutes })));
    r.onerror = () => rej(r.error);
  });
  // Dữ liệu nhập trước khi có cleanApp có thể mang tên "Facebook (1h 40m)": sửa lại tên một lần
  const bad = all.filter((r) => cleanApp(r.app) !== r.app);
  if (!bad.length) return all;
  const map = new Map<string, Row>();
  for (const r of all) {
    const row = { ...r, app: cleanApp(r.app) };
    const k = row.date + '\u0000' + row.app;
    const prev = map.get(k);
    if (!prev || row.minutes > prev.minutes) map.set(k, row);
  }
  await new Promise<void>((res, rej) => {
    const tx = d.transaction(STORE, 'readwrite');
    const st = tx.objectStore(STORE);
    const now = Date.now();
    for (const r of bad) st.delete([r.date, r.app]);
    for (const r of map.values()) st.put({ ...r, updatedAt: now });
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
  return [...map.values()];
}

export async function localPut(rows: Row[]): Promise<void> {
  const d = await db();
  return new Promise((res, rej) => {
    const tx = d.transaction(STORE, 'readwrite');
    const st = tx.objectStore(STORE);
    const now = Date.now();
    for (const r of rows) st.put({ ...r, updatedAt: now });
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
}
