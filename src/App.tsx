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

  // Icon tô đặc theo SF Symbols của bản iOS: chart.pie.fill, square.stack.3d.up.fill, target, tray.full.fill
  const tabs: Array<[Tab, string, string]> = [
    ['overview', tr('Overview', 'Tổng quan', 'Übersicht'), 'M11 3.05A9 9 0 1 0 20.95 13H11zM13 1.05V11h9.95A10 10 0 0 0 13 1.05'],
    ['apps', tr('Apps', 'Ứng dụng', 'Apps'), 'M12 2 2 7l10 5 10-5zM4.2 10.9 2 12l10 5 10-5-2.2-1.1L12 14.8zm0 5L2 17l10 5 10-5-2.2-1.1L12 19.8z'],
    ['goals', tr('Goals', 'Mục tiêu', 'Ziele'), 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20m0 2.2a7.8 7.8 0 1 1 0 15.6 7.8 7.8 0 0 1 0-15.6M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10m0 2.2a2.8 2.8 0 1 1 0 5.6 2.8 2.8 0 0 1 0-5.6'],
    ['data', tr('Data', 'Dữ liệu', 'Daten'), 'M6.5 3h11l3.5 8v7a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3v-7zm.9 2-2.6 6H9a3 3 0 0 0 6 0h4.2l-2.6-6z'],
  ];

  return (
    <div className="app">
      <main className="screen" key={tab} data-tab={tab}>
        {tab === 'overview' && <Overview goTo={setTab} />}
        {tab === 'apps' && <Apps s={s} />}
        {tab === 'goals' && <Goals />}
        {tab === 'data' && <Data msg={msg} setMsg={setMsg} />}
      </main>
      <nav className="tabbar">
        {tabs.map(([id, label, d]) => (
          <button key={id} data-tab={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)} aria-current={tab === id ? 'page' : undefined}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d={d} fillRule="evenodd" />
            </svg>
            <span>{label}</span>
          </button>
        ))}
      </nav>
      <Toast />
    </div>
  );
}
