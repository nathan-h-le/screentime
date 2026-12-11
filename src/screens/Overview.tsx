import { DailyBars, TopList } from '../components/Charts';
import { RangeSeg } from '../components/RangeSeg';
import { SampleBanner } from '../components/SampleBanner';
import { dayLabel, fmtMin, fmtShort } from '../lib/dates';
import type { Summary } from '../lib/stats';
import { useStore } from '../lib/store';

function Change({ now, prev }: { now: number; prev: number | null }) {
  if (prev === null || prev === 0) return null;
  const pct = Math.round(((now - prev) / prev) * 100);
  if (pct === 0) return <span className="sub">bằng kỳ trước</span>;
  return (
    <span className="sub">
      {pct > 0 ? '▲' : '▼'} {Math.abs(pct)}% so với kỳ trước
    </span>
  );
}

export function Overview({ s, goTo }: { s: Summary | null; goTo: (t: 'apps' | 'data') => void }) {
  const { realRows, isSample } = useStore();
  const nd = new Set(realRows.map((r) => r.date)).size;
  const na = new Set(realRows.map((r) => r.app)).size;
  const now = new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'numeric' });
  return (
    <>
      <header className="top">
        <h1 className="wordmark">ScreenTime</h1>
        <span className="top-date" id="dataInfo">{isSample ? now : `${nd} ngày · ${na} app`}</span>
      </header>
      <SampleBanner onGo={() => goTo('data')} />
      <RangeSeg />
      {s && (
        <>
          <div className="tiles">
            <div className="tile">
              <span className="label">Hôm nay</span>
              <span className="value" id="tToday">{s.todayHas ? fmtShort(s.todayTotal) : '–'}</span>
              <span className="sub">{s.todayHas ? 'tính đến lần nhập gần nhất' : 'chưa nhập hôm nay'}</span>
            </div>
            <div className="tile">
              <span className="label">Trung bình/ngày</span>
              <span className="value" id="tAvg">{s.nData ? fmtShort(s.avg) : '–'}</span>
              <Change now={s.avg} prev={s.prevAvg} />
              {s.prevAvg === null && <span className="sub">{s.nData} ngày có dữ liệu</span>}
            </div>
            <div className="tile">
              <span className="label">Ngày cao nhất</span>
              <span className="value" id="tMax">{s.maxDay ? fmtShort(s.totals.get(s.maxDay)!) : '–'}</span>
              <span className="sub" id="tMaxSub">{s.maxDay ? dayLabel(s.maxDay) : ''}</span>
            </div>
          </div>

          <section className="card">
            <h2 className="card-title">Tổng theo ngày</h2>
            <div id="dailyChart">
              <DailyBars key={s.days.length} s={s} />
            </div>
            <details>
              <summary>Xem dạng bảng</summary>
              <table>
                <thead>
                  <tr>
                    <th>Ngày</th>
                    <th className="num">Tổng</th>
                  </tr>
                </thead>
                <tbody>
                  {[...s.days].reverse().map((d) => (
                    <tr key={d}>
                      <td>{dayLabel(d)}</td>
                      <td className="num">{s.hasData.has(d) ? fmtMin(s.totals.get(d)!) : '–'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </section>

          <section className="card">
            <h2 className="card-title">
              Top 5 app <span className="soft small">(trung bình/ngày)</span>
            </h2>
            <TopList top={s.top} limit={5} onPick={() => goTo('apps')} />
            <button className="link" onClick={() => goTo('apps')}>
              Xem tất cả và xu hướng từng app →
            </button>
          </section>
        </>
      )}
    </>
  );
}
