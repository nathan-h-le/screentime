import { useEffect, useMemo, useState } from 'react';
import { Toast, toast } from './components/Toast';
import { decodeBase64Payload } from './lib/csv';
import { importText, type ImportMessage } from './lib/importer';
import { summarize } from './lib/stats';
import { useStore } from './lib/store';
import { Apps } from './screens/Apps';
import { Auth } from './screens/Auth';
import { Data } from './screens/Data';
import { Goals } from './screens/Goals';
import { tr } from './lib/i18n';
import { Overview } from './screens/Overview';

type Tab = 'overview' | 'apps' | 'goals' | 'data';

export default function App() {
  const { rows, range, loaded, authReady, user, guest, cloud, importRows } = useStore();
  const [tab, setTab] = useState<Tab>('overview');
  const [msg, setMsg] = useState<ImportMessage | null>(null);
  const s = useMemo(() => summarize(rows, range), [rows, range]);
  const needAuth = cloud && !user && !guest;
  const ready = loaded && authReady && !needAuth;

  // Shortcut mở https://…/#csv=<base64> → nhập ngay khi kho dữ liệu sẵn sàng
  useEffect(() => {
    if (!ready) return;
    const run = async () => {
      const m = /^#csv=(.+)$/s.exec(location.hash);
      if (!m) return;
      history.replaceState(null, '', location.pathname + location.search);
      setTab('data');
      try {
        const r = await importText(decodeBase64Payload(m[1]), 'Shortcut', importRows);
        setMsg(r);
        toast(r.ok ? r.text.split(' (')[0] : tr('No valid rows', 'Không có dòng hợp lệ', 'Keine gültigen Zeilen'));
      } catch {
        setMsg({
          ok: false,
          text: tr(
            'Could not decode the Base64 data in the link. Check the Base64 Encode step in the shortcut.',
            'Không giải mã được dữ liệu Base64 từ đường dẫn. Kiểm tra bước Base64 Encode trong Shortcut.',
            'Die Base64-Daten im Link ließen sich nicht lesen. Prüfe den Schritt Base64-Codierung im Kurzbefehl.',
          ),
        });
        toast(tr('Import from shortcut failed', 'Lỗi nhập từ Shortcut', 'Import vom Kurzbefehl fehlgeschlagen'));
      }
    };
    void run();
    window.addEventListener('hashchange', run);
    return () => window.removeEventListener('hashchange', run);
  }, [ready, importRows]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [tab]);

  if (!loaded || !authReady) return <div className="splash" />;
  if (needAuth) return <Auth />;

  const tabs: Array<[Tab, string, string]> = [
    ['overview', tr('Overview', 'Tổng quan', 'Übersicht'), 'M5 20v-7m7 7V5m7 15v-10'],
    ['apps', tr('Apps', 'Ứng dụng', 'Apps'), 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z'],
    ['goals', tr('Goals', 'Mục tiêu', 'Ziele'), 'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18m0 4.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 1 0 0-9m0 3.5a1 1 0 1 0 0 2 1 1 0 1 0 0-2'],
    ['data', tr('Data', 'Dữ liệu', 'Daten'), 'M12 4v11m0 0-4-4m4 4 4-4M5 20h14'],
  ];

  return (
    <div className="app">
      <main className="screen" key={tab}>
        {tab === 'overview' && <Overview goTo={setTab} />}
        {tab === 'apps' && <Apps s={s} />}
        {tab === 'goals' && <Goals />}
        {tab === 'data' && <Data msg={msg} setMsg={setMsg} />}
      </main>
      <nav className="tabbar">
        {tabs.map(([id, label, d]) => (
          <button key={id} data-tab={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)} aria-current={tab === id ? 'page' : undefined}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d={d} />
            </svg>
            <span>{label}</span>
          </button>
        ))}
      </nav>
      <Toast />
    </div>
  );
}
