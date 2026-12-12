import { TopList, TrendLine } from '../components/Charts';
import { RangeSeg } from '../components/RangeSeg';
import { SampleBanner } from '../components/SampleBanner';
import type { Summary } from '../lib/stats';
import { useStore } from '../lib/store';
import { useAlias } from '../lib/alias';

export function Apps({ s }: { s: Summary | null }) {
  const { app, setApp } = useStore();
  const al = useAlias();
  const apps = s?.top.map((t) => t.app) ?? [];
  const current = apps.includes(app) ? app : apps[0] ?? '';
  const pick = (a: string) => {
    setApp(a);
    document.getElementById('trendCard')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  return (
    <>
      <header className="top">
        <h1 className="page-title">Ứng dụng</h1>
      </header>
      <SampleBanner />
      <RangeSeg />
      {s && (
        <>
          <section className="card">
            <h2 className="card-title">
              Top app <span className="soft small">(trung bình/ngày)</span>
            </h2>
            <TopList top={s.top} limit={50} onPick={pick} />
            <p className="hint">Trung bình tính trên {s.nData} ngày có dữ liệu. Chạm tên app để xem xu hướng.</p>
          </section>
          <section className="card" id="trendCard">
            <h2 className="card-title">Xu hướng từng app</h2>
            <select className="field" id="appSelect" aria-label="Chọn app" value={current} onChange={(e) => setApp(e.target.value)}>
              {apps.map((a) => (
                <option key={a} value={a}>
                  {al(a)}
                </option>
              ))}
            </select>
            {current && (
              <div id="trendChart">
                <TrendLine key={current + s.days.length} s={s} app={current} />
              </div>
            )}
          </section>
        </>
      )}
    </>
  );
}
