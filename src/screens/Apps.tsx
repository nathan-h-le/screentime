import { useMemo, useState } from 'react';
import { TrendLine } from '../components/Charts';
import { AppIcon } from '../components/AppIcon';
import { RangeSeg } from '../components/RangeSeg';
import { SampleBanner } from '../components/SampleBanner';
import { WeekdayBars } from '../components/Viz';
import { useAlias } from '../lib/alias';
import { fmtMin, longDay } from '../lib/dates';
import { indexRows, weekdayAverages } from '../lib/dataset';
import { report } from '../lib/goals';
import { num, tr } from '../lib/i18n';
import { colorMap, pct } from '../lib/period';
import type { AppStat, Summary } from '../lib/stats';
import { useStore } from '../lib/store';
import { GoalCard, GoalEditor } from './Goals';

export function Apps({ s }: { s: Summary | null }) {
  const [open, setOpen] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const { rows } = useStore();
  const al = useAlias();
  const colors = useMemo(() => colorMap(rows), [rows]);
  if (open && s) return <AppDetail s={s} app={open} colors={colors} onBack={() => setOpen(null)} />;
  const q = query.trim().toLowerCase();
  const list = (s?.top ?? []).filter((t) => !q || t.app.toLowerCase().includes(q) || al(t.app).toLowerCase().includes(q));
  return (
    <>
      <header className="top">
        <h1 className="page-title">{tr('Apps', 'Ứng dụng', 'Apps')}</h1>
      </header>
      <SampleBanner />
      <RangeSeg />
      <input
        className="field search"
        id="appSearch"
        type="search"
        placeholder={tr('Search apps and websites', 'Tìm app và trang web', 'Apps und Websites suchen')}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {s && (
        <>
          {list.length === 0 && <p className="quiet center">{tr('Nothing found.', 'Không tìm thấy.', 'Nichts gefunden.')}</p>}
          <ul className="app-rows" id="appRows">
            {list.map((t) => (
              <li key={t.app}>
                <AppRow s={s} t={t} slot={colors.get(t.app) ?? 0} onOpen={() => setOpen(t.app)} />
              </li>
            ))}
          </ul>
          <p className="hint center">
            {tr(
              `Averages count only the ${s.nData} days with data.`,
              `Trung bình chỉ tính ${s.nData} ngày có dữ liệu.`,
              `Durchschnitte zählen nur die ${s.nData} Tage mit Daten.`,
            )}
          </p>
        </>
      )}
    </>
  );
}

function Spark({ s, app, slot }: { s: Summary; app: string; slot: number }) {
  const days = s.days.slice(-28);
  const m = s.perApp.get(app);
  const vals = days.map((d) => m?.get(d) ?? 0);
  const max = Math.max(1, ...vals);
  const W = 84, H = 34;
  const x = (i: number) => (days.length < 2 ? W / 2 : (i * W) / (days.length - 1));
  const y = (v: number) => H - 2 - ((H - 4) * v) / max;
  const line = vals.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  return (
    <svg className="spark" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true" style={{ color: `var(--c${slot})` }}>
      <path d={`${line} L${W},${H} L0,${H} Z`} className="spark-area" />
      <path d={line} className="spark-line" />
    </svg>
  );
}

function AppRow({ s, t, slot, onOpen }: { s: Summary; t: AppStat; slot: number; onOpen: () => void }) {
  const al = useAlias();
  return (
    <button className="app-row" onClick={onOpen}>
      <AppIcon name={t.app} />
      <span className="ar-main">
        <span className="ar-name">{al(t.app)}</span>
        <span className="soft small">{tr(`${fmtMin(t.avg)} per day`, `${fmtMin(t.avg)} mỗi ngày`, `${fmtMin(t.avg)} pro Tag`)}</span>
      </span>
      <Spark s={s} app={t.app} slot={slot} />
    </button>
  );
}

function AppDetail({ s, app, colors, onBack }: { s: Summary; app: string; colors: Map<string, number>; onBack: () => void }) {
  const { rows, goals } = useStore();
  const al = useAlias();
  const ix = useMemo(() => indexRows(rows), [rows]);
  const [editing, setEditing] = useState(false);
  const goal = goals.find((g) => g.app === app);
  const m = s.perApp.get(app) ?? new Map<string, number>();
  let total = 0;
  let used = 0;
  let peak: string | null = null;
  for (const [d, v] of m) {
    total += v;
    if (v > 0) used++;
    if (!peak || v > (m.get(peak) ?? 0)) peak = d;
  }
  let all = 0;
  for (const v of s.totals.values()) all += v;
  const avg = s.nData ? total / s.nData : 0;
  const slot = colors.get(app) ?? 0;
  return (
    <>
      <button className="back" onClick={onBack}>
        ‹ {tr('Apps', 'Ứng dụng', 'Apps')}
      </button>
      <header className="detail-head">
        <span className="big-icon">
          <AppIcon name={app} />
        </span>
        <div>
          <h1 className="page-title">{al(app)}</h1>
          <span className="soft">{tr(`${pct(all ? total / all : 0)} of your screen time`, `${pct(all ? total / all : 0)} thời gian dùng máy của bạn`, `${pct(all ? total / all : 0)} deiner Bildschirmzeit`)}</span>
        </div>
      </header>
      <RangeSeg />
      <section className="card">
        <div className="metrics">
          <div>
            <span className="soft small">{tr('Daily average', 'Trung bình/ngày', 'Tagesdurchschnitt')}</span>
            <b>{fmtMin(avg)}</b>
          </div>
          <div>
            <span className="soft small">{tr('Total', 'Tổng', 'Gesamt')}</span>
            <b>{fmtMin(total)}</b>
          </div>
          <div>
            <span className="soft small">{tr('Days used', 'Số ngày dùng', 'Tage genutzt')}</span>
            <b>{num(used)}</b>
          </div>
        </div>
      </section>
      <section className="card" id="trendCard">
        <h2 className="card-title">{tr('Trend', 'Xu hướng', 'Verlauf')}</h2>
        <TrendLine key={app + s.days.length} s={s} app={app} goal={goal} slot={slot} />
      </section>
      {goal ? (
        <GoalCard rep={report(goal, ix, s.days)} showName={false} onTap={() => setEditing(true)} />
      ) : (
        <button className="btn" id="setGoal" onClick={() => setEditing(true)}>
          🎯 {tr('Set a goal for this app', 'Đặt mục tiêu cho app này', 'Ziel für diese App festlegen')}
        </button>
      )}
      <section className="card">
        <h2 className="card-title">{tr('Weekly rhythm', 'Nhịp tuần', 'Wochenrhythmus')}</h2>
        <p className="hint first">{tr('Average per weekday, counting only days with data', 'Trung bình theo thứ, chỉ tính ngày có dữ liệu', 'Durchschnitt pro Wochentag, nur Tage mit Daten')}</p>
        <WeekdayBars avg={weekdayAverages(ix, s.days, app)} slot={slot} />
      </section>
      {peak && (m.get(peak) ?? 0) > 0 && (
        <section className="card peak-card">
          <span className="peak-icon" aria-hidden="true">
            🏆
          </span>
          <div>
            <span className="soft small">{tr('Most in one day', 'Nhiều nhất trong một ngày', 'Am meisten an einem Tag')}</span>
            <b>{fmtMin(m.get(peak) ?? 0)}</b>
            <span className="soft small">{longDay(peak)}</span>
          </div>
        </section>
      )}
      {editing && (
        <GoalEditor
          ix={ix}
          initial={goal ?? { app, kind: 'limit', minutes: Math.max(15, Math.round(avg / 15) * 15) || 60, createdAt: Date.now() }}
          isNew={!goal}
          lockApp
          onClose={() => setEditing(false)}
        />
      )}
    </>
  );
}
