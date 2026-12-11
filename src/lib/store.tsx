import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as fbSignOut,
} from 'firebase/auth';
import { collection, doc, onSnapshot, writeBatch, type Firestore } from 'firebase/firestore';
import { auth, configured, db } from './firebase';
import { localAll, localPut } from './local';
import { cleanApp } from './csv';
import { sampleRows } from './sample';
import type { Range, Row } from './types';

const K = { range: 'st.range', app: 'st.app', guest: 'st.guest', backup: 'st.lastBackup', synced: 'st.synced.' };

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* bộ nhớ đầy hoặc bị chặn */
  }
}

interface User {
  uid: string;
  email: string | null;
}

export interface ImportResult {
  added: number;
  updated: number;
}

interface Store {
  /** Dữ liệu đang hiển thị (dữ liệu mẫu nếu chưa có gì). */
  rows: Row[];
  /** Dữ liệu thật (không gồm mẫu), dùng để xuất CSV. */
  realRows: Row[];
  isSample: boolean;
  loaded: boolean;
  range: Range;
  app: string;
  lastBackup: number | null;
  user: User | null;
  authReady: boolean;
  guest: boolean;
  cloud: boolean;
  setRange: (r: Range) => void;
  setApp: (a: string) => void;
  importRows: (rows: Row[]) => Promise<ImportResult>;
  markBackup: () => void;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  continueAsGuest: () => void;
  leaveGuest: () => void;
}

const Ctx = createContext<Store | null>(null);

/** Firestore: users/{uid}/days/{YYYY-MM-DD} = { date, apps: { [tên app]: phút }, updatedAt }. Mỗi ngày một document. */
function pushDays(store: Firestore, uid: string, rows: Row[]) {
  const byDay = new Map<string, Record<string, number>>();
  for (const r of rows) {
    if (!byDay.has(r.date)) byDay.set(r.date, {});
    byDay.get(r.date)![r.app] = r.minutes;
  }
  const entries = [...byDay.entries()];
  const now = Date.now();
  for (let i = 0; i < entries.length; i += 400) {
    const batch = writeBatch(store);
    for (const [date, apps] of entries.slice(i, i + 400)) {
      // merge: true → chỉ ghi đè các app có trong lần nhập này, app khác của ngày đó giữ nguyên
      batch.set(doc(store, 'users', uid, 'days', date), { date, apps, updatedAt: now }, { merge: true });
    }
    // Không await: khi offline Firestore xếp hàng và tự gửi lại khi có mạng
    batch.commit().catch((e) => console.error('Firestore', e));
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [localRows, setLocalRows] = useState<Row[]>([]);
  const [cloudRows, setCloudRows] = useState<Row[] | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [range, setRangeState] = useState<Range>(() => load<Range>(K.range, '28'));
  const [app, setAppState] = useState<string>(() => load(K.app, ''));
  const [lastBackup, setLastBackup] = useState<number | null>(() => load<number | null>(K.backup, null));
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(!configured);
  const [guest, setGuest] = useState(() => !configured || load(K.guest, false));
  const uid = useRef<string | null>(null);

  const reloadLocal = useCallback(async () => {
    try {
      setLocalRows(await localAll());
    } catch (e) {
      console.error('IndexedDB', e);
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    void reloadLocal();
  }, [reloadLocal]);

  // Đăng nhập → đẩy dữ liệu trên máy lên tài khoản (một lần), rồi nghe thay đổi từ Firestore
  useEffect(() => {
    if (!auth || !db) return;
    const store = db;
    let stop: (() => void) | null = null;
    const off = onAuthStateChanged(auth, async (u) => {
      stop?.();
      stop = null;
      uid.current = u?.uid ?? null;
      setUser(u ? { uid: u.uid, email: u.email } : null);
      if (!u) {
        setCloudRows(null);
        setAuthReady(true);
        return;
      }
      if (!load(K.synced + u.uid, false)) {
        const local = await localAll().catch(() => []);
        if (local.length) pushDays(store, u.uid, local);
        save(K.synced + u.uid, true);
      }
      save(K.guest, false);
      setGuest(false);
      stop = onSnapshot(collection(store, 'users', u.uid, 'days'), (s) => {
        const rows: Row[] = [];
        s.forEach((d) => {
          const data = d.data() as { date: string; apps?: Record<string, number> };
          for (const [a, m] of Object.entries(data.apps ?? {})) rows.push({ date: data.date ?? d.id, app: cleanApp(a), minutes: m });
        });
        setCloudRows(rows);
      });
      setAuthReady(true);
    });
    return () => {
      off();
      stop?.();
    };
  }, []);

  const realRows = user && cloudRows ? cloudRows : localRows;
  const realRef = useRef(realRows);
  realRef.current = realRows;
  const isSample = loaded && realRows.length === 0 && !(user && cloudRows === null);
  const rows = useMemo(() => (isSample ? sampleRows() : realRows), [isSample, realRows]);

  const api = useMemo(
    () => ({
      setRange: (r: Range) => {
        setRangeState(r);
        save(K.range, r);
      },
      setApp: (a: string) => {
        setAppState(a);
        save(K.app, a);
      },
      importRows: async (incoming: Row[]): Promise<ImportResult> => {
        const have = new Set(realRef.current.map((r) => r.date + '\u0000' + r.app));
        let added = 0;
        for (const r of incoming) if (!have.has(r.date + '\u0000' + r.app)) added++;
        // Luôn lưu bản trên máy (kể cả khi đã đăng nhập) để có thêm một bản dự phòng
        await localPut(incoming);
        if (db && uid.current) pushDays(db, uid.current, incoming);
        await reloadLocal();
        return { added, updated: incoming.length - added };
      },
      markBackup: () => {
        const t = Date.now();
        setLastBackup(t);
        save(K.backup, t);
      },
      signIn: async (email: string, password: string) => {
        await signInWithEmailAndPassword(auth!, email, password);
      },
      signUp: async (email: string, password: string) => {
        await createUserWithEmailAndPassword(auth!, email, password);
      },
      resetPassword: (email: string) => sendPasswordResetEmail(auth!, email),
      signOut: async () => {
        await fbSignOut(auth!);
      },
      continueAsGuest: () => {
        save(K.guest, true);
        setGuest(true);
      },
      leaveGuest: () => {
        save(K.guest, false);
        setGuest(false);
      },
    }),
    [reloadLocal],
  );

  return (
    <Ctx.Provider value={{ rows, realRows, isSample, loaded, range, app, lastBackup, user, authReady, guest, cloud: configured, ...api }}>
      {children}
    </Ctx.Provider>
  );
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('StoreProvider missing');
  return s;
}
