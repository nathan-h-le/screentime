import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as fbSignOut,
} from 'firebase/auth';
import { collection, doc, onSnapshot, setDoc, writeBatch, type Firestore } from 'firebase/firestore';
import { toast } from '../components/Toast';
import { auth, configured, db } from './firebase';
import { localAll, localPut } from './local';
import { cleanApp, parseCSV } from './csv';
import type { Goal } from './goals';
import { tr } from './i18n';
import { sampleRows } from './sample';
import type { Range, Row } from './types';

const K = { goals: 'st.goals', dailyGoal: 'st.dailyGoal', range: 'st.range', app: 'st.app', guest: 'st.guest', backup: 'st.lastBackup', synced: 'st.synced.', inbox: 'st.inbox.' };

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
  /** Lần cuối nhận dữ liệu Shortcut gửi thẳng lên Firestore (users/{uid}/inbox/shortcut). */
  lastAuto: { at: string; count: number } | null;
  /** Refresh token để Shortcut tự lấy quyền ghi (null nếu chưa đăng nhập). */
  shortcutToken: () => string | null;
  /** Mục tiêu theo app (đồng bộ Firestore users/{uid}/meta/settings khi đã đăng nhập). */
  goals: Goal[];
  saveGoal: (g: Goal) => void;
  deleteGoal: (app: string) => void;
  /** Mục tiêu tổng thời gian mỗi ngày (phút, 0 = tắt). */
  dailyGoal: number;
  setDailyGoal: (m: number) => void;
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
  const [range, setRangeState] = useState<Range>(() => {
    const r = load<string>(K.range, '28');
    return (['7', '28', '90', 'all'].includes(r) ? r : '28') as Range;
  });
  const [app, setAppState] = useState<string>(() => load(K.app, ''));
  const [lastBackup, setLastBackup] = useState<number | null>(() => load<number | null>(K.backup, null));
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(!configured);
  const [guest, setGuest] = useState(() => !configured || load(K.guest, false));
  const uid = useRef<string | null>(null);
  const [lastAuto, setLastAuto] = useState<{ at: string; count: number } | null>(null);
  const [goals, setGoals] = useState<Goal[]>(() => load<Goal[]>(K.goals, []));
  const [dailyGoal, setDailyGoalState] = useState<number>(() => load<number>(K.dailyGoal, 0));
  const settingsRef = useRef({ goals, dailyGoal });
  settingsRef.current = { goals, dailyGoal };

  /** Lưu cài đặt trên máy và (nếu đã đăng nhập) lên users/{uid}/meta/settings. */
  const persistSettings = useCallback((next: { goals: Goal[]; dailyGoal: number }) => {
    settingsRef.current = next;
    setGoals(next.goals);
    setDailyGoalState(next.dailyGoal);
    save(K.goals, next.goals);
    save(K.dailyGoal, next.dailyGoal);
    if (db && uid.current)
      setDoc(doc(db, 'users', uid.current, 'meta', 'settings'), { ...next, updatedAt: Date.now() }, { merge: true }).catch((e) =>
        console.error('Firestore', e),
      );
  }, []);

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
        setLastAuto(null);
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
      // Shortcut gửi CSV thẳng lên users/{uid}/inbox/shortcut = { csv, at } qua Firestore REST.
      // Mỗi giá trị `at` chỉ nạp một lần (khoá st.inbox.<uid>).
      // Mục tiêu và mục tiêu ngày: tài khoản thắng; nếu tài khoản chưa có thì đẩy bản trên máy lên.
      const settingsDoc = doc(store, 'users', u.uid, 'meta', 'settings');
      const stopSettings = onSnapshot(settingsDoc, (snap) => {
        if (!snap.exists()) {
          const cur = settingsRef.current;
          if (cur.goals.length || cur.dailyGoal)
            setDoc(settingsDoc, { ...cur, updatedAt: Date.now() }, { merge: true }).catch((e) => console.error('Firestore', e));
          return;
        }
        const d = snap.data() as { goals?: Goal[]; dailyGoal?: number };
        const next = { goals: Array.isArray(d.goals) ? d.goals : [], dailyGoal: Number(d.dailyGoal) || 0 };
        settingsRef.current = next;
        setGoals(next.goals);
        setDailyGoalState(next.dailyGoal);
        save(K.goals, next.goals);
        save(K.dailyGoal, next.dailyGoal);
      });
      const stopDays = stop;
      const stopInbox = onSnapshot(doc(store, 'users', u.uid, 'inbox', 'shortcut'), (snap) => {
        const d = snap.data() as { csv?: string; at?: string } | undefined;
        if (!d?.csv) return;
        const at = String(d.at || d.csv.length);
        const key = K.inbox + u.uid;
        const prev = load<{ at: string; count: number } | null>(key, null);
        if (prev?.at === at) {
          setLastAuto(prev);
          return;
        }
        const { rows } = parseCSV(d.csv);
        if (!rows.length) return;
        void (async () => {
          await localPut(rows);
          pushDays(store, u.uid, rows);
          const info = { at, count: rows.length };
          save(key, info);
          setLastAuto(info);
          const days = new Set(rows.map((r) => r.date)).size;
          toast(tr(`Received ${rows.length} rows (${days} days) from the shortcut`, `Đã nhận ${rows.length} dòng (${days} ngày) từ Shortcut`, `${rows.length} Zeilen (${days} Tage) vom Kurzbefehl erhalten`));
        })();
      });
      stop = () => {
        stopDays?.();
        stopInbox();
        stopSettings();
      };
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
      shortcutToken: () => auth?.currentUser?.refreshToken ?? null,
      saveGoal: (g: Goal) => {
        const cur = settingsRef.current;
        const list = cur.goals.some((x) => x.app === g.app) ? cur.goals.map((x) => (x.app === g.app ? g : x)) : [...cur.goals, g];
        persistSettings({ ...cur, goals: list });
      },
      deleteGoal: (app: string) => {
        const cur = settingsRef.current;
        persistSettings({ ...cur, goals: cur.goals.filter((x) => x.app !== app) });
      },
      setDailyGoal: (m: number) => persistSettings({ ...settingsRef.current, dailyGoal: Math.max(0, m) }),
    }),
    [reloadLocal, persistSettings],
  );

  return (
    <Ctx.Provider value={{ rows, realRows, isSample, loaded, range, app, lastBackup, user, authReady, guest, cloud: configured, lastAuto, goals, dailyGoal, ...api }}>
      {children}
    </Ctx.Provider>
  );
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('StoreProvider missing');
  return s;
}
