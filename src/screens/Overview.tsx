import { useMemo, useRef, useState } from 'react';
import { AppIcon } from '../components/AppIcon';
import { SampleBanner } from '../components/SampleBanner';
import { Donut, MonthHeat, ShareList, StackBars, WeekdayBars } from '../components/Viz';
import { addDays, fmtMin, fmtShort, today } from '../lib/dates';
import { indexRows, weekdayAverages } from '../lib/dataset';
import { num, tr } from '../lib/i18n';
import { makeInsights } from '../lib/insights';
import { Ring } from './Goals';
import { colorMap, pct, pctChange, shift, slicesOf, spanLabel, spanOf, statsOf, type Period } from '../lib/period';
import { useStore } from '../lib/store';
import { aliasOf } from '../lib/alias';

const PERIODS: Array<[Period, string]> = [
  ['day', tr('Day', 'Ngày', 'Tag')],
  ['week', tr('Week', 'Tuần', 'Woche')],
  ['month', tr('Month', 'Tháng', 'Monat')],
];
const K_PERIOD = 'st.period';

function Change({ now, prev, what }: { now: number; prev: number | null; what: string }) {
  if (prev === null) return null;
  const c = pctChange(now, prev);
  if (c === null) return null;
  const up = c > 0;
  return (
    <span className={`delta ${c === 0 ? 'flat' : up ? 'up' : 'down'}`}>
      {c === 0 ? '=' : up ? '↗' : '↘'} {up ? '+' : c < 0 ? '−' : ''}{Math.abs(c)}% <span className="soft">{what}</span>
    </span>
  );
}

export function Overview({ goTo }: { goTo: (t: 'apps' | 'data') => void }) {
  const { rows, realRows, isSample, dailyGoal, goals } = useStore();
  const ix = useMemo(() => indexRows(rows), [rows]);
  const latest = useMemo(() => {
    let m = '';
    for (const r of rows) if (r.date > m) m = r.date;
    return m || today();
  }, [rows]);
  const earliest = useMemo(() => rows.reduce((m, r) => (r.date < m ? r.date : m), latest), [rows, latest]);
  const [period, setPeriodRaw] = useState<Period>(() => (sessionStorage.getItem(K_PERIOD) as Period) || 'day');
  const [anchorRaw, setAnchor] = useState<string | null>(null);
  const anchor = anchorRaw ?? latest;
  const setPeriod = (p: Period) => {
    sessionStorage.setItem(K_PERIOD, p);
    setPeriodRaw(p);
  };
  const colors = useMemo(() => colorMap(rows), [rows]);
  const st = useMemo(() => statsOf(rows, spanOf(period, anchor)), [rows, period, anchor]);
  const prev = useMemo<number | null>(() => {
    if (period === 'day') {
      // so với trung bình 7 ngày trước đó (chỉ ngày có dữ liệu)
      const p = statsOf(rows, { start: addDays(anchor, -7), end: addDays(anchor, -1), days: [] });
      return p.dataDays.length ? p.avg : null;
    }
    const p = statsOf(rows, spanOf(period, shift(period, anchor, -1)));
    return p.dataDays.length ? p.avg : null;
  }, [rows, period, anchor]);
  const dateRef = useRef<HTMLInputElement>(null);
  const openDay = (d: string) => {
    setPeriod('day');
    setAnchor(d);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const canNext = st.span.end < latest;
  const canPrev = st.span.start > earliest;
  const nd = new Set(realRows.map((r) => r.date)).size;
  const na = new Set(realRows.map((r) => r.app)).size;
  const has = st.dataDays.length > 0;
  const slices = slicesOf(st.apps, colors);
  const top = st.apps[0];
  const top3 = st.apps.slice(0, 3).reduce((s, a) => s + a.share, 0);
  const insights = useMemo(() => makeInsights(rows, ix, period, anchor, st, dailyGoal, goals), [rows, ix, period, anchor, st, dailyGoal, goals]);
  const heroValue = period === 'day' ? st.total : st.avg;
  const pName = period === 'week' ? tr('week', 'tuần', 'Woche') : tr('month', 'tháng', 'Monat');

  return (
    <>
      <header className="top">
        <h1 className="page-title">{tr('Overview', 'Tổng quan', 'Übersicht')}</h1>
        <span className="top-date" id="dataInfo">
          {isSample ? tr('sample data', 'dữ liệu mẫu', 'Beispieldaten') : tr(`${num(nd)} days · ${num(na)} apps`, `${num(nd)} ngày · ${num(na)} app`, `${num(nd)} Tage · ${num(na)} Apps`)}
        </span>
      </header>
      <SampleBanner onGo={() => goTo('data')} />

      <div className="seg" role="group" aria-label={tr('View by', 'Xem theo', 'Ansicht')} id="periodSeg">
        {PERIODS.map(([p, l]) => (
          <button key={p} data-period={p} aria-pressed={period === p} className={period === p ? 'on' : ''} onClick={() => setPeriod(p)}>
            {l}
          </button>
        ))}
      </div>

      <div className="pnav">
        <button className="pn-btn" aria-label={tr('Previous', 'Trước', 'Zurück')} disabled={!canPrev} onClick={() => setAnchor(shift(period, anchor, -1))}>
          ‹
        </button>
        <label className="pn-label" id="spanLabel">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <rect x="3.5" y="5" width="17" height="15" rx="3" />
            <path d="M3.5 10h17M8 3v4M16 3v4" />
          </svg>
          <span>{spanLabel(period, st.span, latest)}</span>
          <input
            ref={dateRef}
            type="date"
            id="datePick"
            aria-label={tr('Choose a date', 'Chọn ngày', 'Datum wählen')}
            value={anchor}
            min={earliest}
            max={latest}
            onChange={(e) => e.target.value && setAnchor(e.target.value)}
          />
        </label>
        <button className="pn-btn" aria-label={tr('Next', 'Sau', 'Weiter')} disabled={!canNext} onClick={() => setAnchor(shift(period, anchor, 1))}>
          ›
        </button>
      </div>
      {anchor !== latest && (
        <button className="chip center" onClick={() => setAnchor(null)}>
          {tr('Back to latest day', 'Về ngày mới nhất', 'Zum neuesten Tag')}
        </button>
      )}

      {!has ? (
        <section className="card empty-card">
          <div className="empty-ill" aria-hidden="true">
            📭
          </div>
          <p>{tr('No data for this period yet.', 'Chưa có dữ liệu cho khoảng này.', 'Noch keine Daten für diesen Zeitraum.')}</p>
          <button className="chip" onClick={() => setAnchor(null)}>
            {tr('Show latest day', 'Xem ngày mới nhất', 'Neuesten Tag zeigen')}
          </button>
        </section>
      ) : (
        <>
          <section className={`hero${dailyGoal > 0 ? ' has-ring' : ''}`} id="hero">
            {dailyGoal > 0 && (
              <div className="hero-ring" title={tr(`Goal ${fmtMin(dailyGoal)} per day`, `Mục tiêu ${fmtMin(dailyGoal)}/ngày`, `Ziel ${fmtMin(dailyGoal)} pro Tag`)}>
                <Ring value={heroValue / dailyGoal} size={76} stroke={9} cls={heroValue > dailyGoal ? 'over' : 'under'}>
                  <b className="ring-num small-num">{Math.round((heroValue / dailyGoal) * 100)}%</b>
                  <span className="ring-sub">{tr('of goal', 'mục tiêu', 'vom Ziel')}</span>
                </Ring>
              </div>
            )}
            <span className="hero-label">
              {period === 'day' ? tr('Total screen time', 'Tổng thời gian dùng', 'Bildschirmzeit gesamt') : tr(`Total this ${pName}`, `Tổng ${pName}`, period === 'week' ? 'Gesamt diese Woche' : 'Gesamt diesen Monat')}
            </span>
            <span className="hero-value" id="heroTotal">
              {fmtMin(st.total)}
            </span>
            {period === 'day' ? (
              <Change now={st.total} prev={prev} what={tr('vs. previous 7-day avg', 'so với TB 7 ngày trước', 'ggü. Ø der 7 Tage davor')} />
            ) : (
              <Change now={st.avg} prev={prev} what={tr(`avg/day vs. last ${pName}`, `TB/ngày so với ${pName} trước`, period === 'week' ? 'Ø/Tag ggü. Vorwoche' : 'Ø/Tag ggü. Vormonat')} />
            )}
            <div className="hero-stats">
              {period !== 'day' && (
                <div>
                  <b>{fmtShort(st.avg)}</b>
                  <span>{tr('avg/day', 'TB/ngày', 'Ø/Tag')}</span>
                </div>
              )}
              {period !== 'day' && (
                <div>
                  <b>
                    {st.dataDays.length}/{st.span.days.length}
                  </b>
                  <span>{tr('days with data', 'ngày có dữ liệu', 'Tage mit Daten')}</span>
                </div>
              )}
              <div>
                <b>{st.apps.length}</b>
                <span>{tr('apps used', 'app đã dùng', 'Apps genutzt')}</span>
              </div>
              {period === 'day' && (
                <div>
                  <b>{pct(top3)}</b>
                  <span>{tr('from top 3 apps', 'do top 3 app', 'durch Top-3-Apps')}</span>
                </div>
              )}
            </div>
            {top && (
              <div className="hero-top">
                <AppIcon name={top.app} />
                <span>
                  {tr('Most used', 'Dùng nhiều nhất', 'Meistgenutzt')}: <b>{aliasOf(top.app)}</b> · {fmtMin(top.total)} · {pct(top.share)}
                </span>
              </div>
            )}
          </section>

          {/* Thứ tự thẻ theo OverviewScreen.swift của bản iOS:
              Ngày: vòng theo app → nhận xét → danh sách app
              Tuần/Tháng: cột theo ngày → (Tháng: lịch) → nhịp tuần → nhận xét → danh sách app */}
          {period === 'day' && (
            <section className="card">
              <h2 className="card-title">{tr('Share by app', 'Tỉ lệ theo app', 'Anteil pro App')}</h2>
              <Donut slices={slices} total={st.total} centerSub={tr('whole day', 'cả ngày', 'ganzer Tag')} />
            </section>
          )}

          {period !== 'day' && (
            <section className="card">
              <h2 className="card-title">{tr('By day', 'Theo ngày', 'Nach Tag')}</h2>
              <StackBars st={st} colors={colors} onOpenDay={openDay} avgLine={st.avg} goalLine={dailyGoal || undefined} />
            </section>
          )}

          {period === 'month' && (
            <section className="card">
              <h2 className="card-title">{tr('Month calendar', 'Lịch tháng', 'Monatskalender')}</h2>
              <MonthHeat st={st} onOpenDay={openDay} latest={latest} />
            </section>
          )}

          {period !== 'day' && (
            <section className="card">
              <h2 className="card-title">
                {tr('Weekly rhythm', 'Nhịp tuần', 'Wochenrhythmus')} <span className="soft small">{tr('(average)', '(trung bình)', '(Durchschnitt)')}</span>
              </h2>
              <WeekdayBars avg={weekdayAverages(ix, st.span.days)} />
            </section>
          )}

          {insights.length > 0 && (
            <section className="card" id="insights">
              <h2 className="card-title">{tr('Highlights', 'Điểm đáng chú ý', 'Auffälligkeiten')}</h2>
              <ul className="insights">
                {insights.map((it) => (
                  <li key={it.icon + it.text}>
                    <span aria-hidden="true">{it.icon}</span>
                    <span>{it.text}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="card">
            <h2 className="card-title">
              {tr('Apps and websites', 'Từng app', 'Apps und Websites')} <span className="soft small">{tr('(time · % of total)', '(giờ dùng · % tổng)', '(Zeit · % gesamt)')}</span>
            </h2>
            <ShareList apps={st.apps} colors={colors} perDay={period === 'day' ? undefined : st.dataDays.length} />
            <button className="link" onClick={() => goTo('apps')}>
              {tr('See each app’s trend →', 'Xem xu hướng từng app →', 'Verlauf jeder App →')}
            </button>
          </section>
        </>
      )}
    </>
  );
}
