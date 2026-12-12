import { useMemo, useRef, useState } from 'react';
import { AppIcon } from '../components/AppIcon';
import { SampleBanner } from '../components/SampleBanner';
import { AwakeWaffle, Donut, MonthHeat, ShareList, StackBars, WeekdayBars } from '../components/Viz';
import { addDays, fmtMin, fmtShort, today } from '../lib/dates';
import { colorMap, pct, pctChange, shift, slicesOf, spanLabel, spanOf, statsOf, type Period, type PeriodStats } from '../lib/period';
import { useStore } from '../lib/store';
import { aliasOf } from '../lib/alias';

const PERIODS: Array<[Period, string]> = [
  ['day', 'Ngày'],
  ['week', 'Tuần'],
  ['month', 'Tháng'],
];
const K_PERIOD = 'st.period';

function Change({ now, prev, what }: { now: number; prev: number | null; what: string }) {
  if (prev === null) return null;
  const c = pctChange(now, prev);
  if (c === null) return null;
  const up = c > 0;
  return (
    <span className={`delta ${c === 0 ? 'flat' : up ? 'up' : 'down'}`}>
      {c === 0 ? '＝' : up ? '▲' : '▼'} {Math.abs(c)}% {what}
    </span>
  );
}

/** So sánh vui: thời gian này bằng bao nhiêu việc khác. Số liệu quy đổi là ước lượng. */
function Equivalents({ minutes }: { minutes: number }) {
  const items: Array<[string, string, string]> = [
    ['🎬', (minutes / 120).toFixed(1).replace('.', ','), 'bộ phim 2 giờ'],
    ['📖', String(Math.round(minutes / 2)), 'trang sách'],
    ['🚶', (minutes / 12).toFixed(1).replace('.', ','), 'km đi bộ'],
    ['🏋️', (minutes / 45).toFixed(1).replace('.', ','), 'buổi tập 45 phút'],
  ];
  return (
    <div className="equiv">
      {items.map(([e, v, l]) => (
        <div key={l} className="eq">
          <span className="eq-e" aria-hidden="true">
            {e}
          </span>
          <span className="eq-v">{v}</span>
          <span className="eq-l">{l}</span>
        </div>
      ))}
    </div>
  );
}

export function Overview({ goTo }: { goTo: (t: 'apps' | 'data') => void }) {
  const { rows, realRows, isSample } = useStore();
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

  return (
    <>
      <header className="top">
        <h1 className="wordmark">ScreenTime</h1>
        <span className="top-date" id="dataInfo">
          {isSample ? 'dữ liệu mẫu' : `${nd} ngày · ${na} app`}
        </span>
      </header>
      <SampleBanner onGo={() => goTo('data')} />

      <div className="seg" role="group" aria-label="Xem theo" id="periodSeg">
        {PERIODS.map(([p, l]) => (
          <button key={p} data-period={p} aria-pressed={period === p} className={period === p ? 'on' : ''} onClick={() => setPeriod(p)}>
            {l}
          </button>
        ))}
      </div>

      <div className="pnav">
        <button className="pn-btn" aria-label="Trước" disabled={!canPrev} onClick={() => setAnchor(shift(period, anchor, -1))}>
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
            aria-label="Chọn ngày"
            value={anchor}
            min={earliest}
            max={latest}
            onChange={(e) => e.target.value && setAnchor(e.target.value)}
          />
        </label>
        <button className="pn-btn" aria-label="Sau" disabled={!canNext} onClick={() => setAnchor(shift(period, anchor, 1))}>
          ›
        </button>
      </div>
      {anchor !== latest && (
        <button className="chip center" onClick={() => setAnchor(null)}>
          Về ngày mới nhất
        </button>
      )}

      {!has ? (
        <section className="card empty-card">
          <div className="empty-ill" aria-hidden="true">
            📭
          </div>
          <p>Chưa có dữ liệu cho khoảng này.</p>
          <button className="chip" onClick={() => setAnchor(null)}>
            Xem ngày mới nhất
          </button>
        </section>
      ) : (
        <>
          <section className="hero" id="hero">
            <span className="hero-label">{period === 'day' ? 'Tổng thời gian dùng' : `Tổng ${period === 'week' ? 'tuần' : 'tháng'}`}</span>
            <span className="hero-value" id="heroTotal">
              {fmtMin(st.total)}
            </span>
            {period === 'day' ? (
              <Change now={st.total} prev={prev} what="so với TB 7 ngày trước" />
            ) : (
              <Change now={st.avg} prev={prev} what={`TB/ngày so với ${period === 'week' ? 'tuần' : 'tháng'} trước`} />
            )}
            <div className="hero-stats">
              {period !== 'day' && (
                <div>
                  <b>{fmtShort(st.avg)}</b>
                  <span>TB/ngày</span>
                </div>
              )}
              {period !== 'day' && (
                <div>
                  <b>
                    {st.dataDays.length}/{st.span.days.length}
                  </b>
                  <span>ngày có dữ liệu</span>
                </div>
              )}
              <div>
                <b>{st.apps.length}</b>
                <span>app đã dùng</span>
              </div>
              {period === 'day' && (
                <div>
                  <b>{pct(top3)}</b>
                  <span>do top 3 app</span>
                </div>
              )}
            </div>
            {top && (
              <div className="hero-top">
                <AppIcon name={top.app} />
                <span>
                  Dùng nhiều nhất: <b>{aliasOf(top.app)}</b> · {fmtMin(top.total)} · {pct(top.share)}
                </span>
              </div>
            )}
          </section>

          {period === 'day' && <DayView st={st} />}

          {period === 'week' && (
            <section className="card">
              <h2 className="card-title">Từng ngày trong tuần</h2>
              <StackBars st={st} colors={colors} onOpenDay={openDay} avgLine={st.avg} />
            </section>
          )}

          {period === 'month' && (
            <>
              <section className="card">
                <h2 className="card-title">Lịch tháng</h2>
                <MonthHeat st={st} onOpenDay={openDay} latest={latest} />
              </section>
              <section className="card">
                <h2 className="card-title">Từng ngày, chia theo app</h2>
                <StackBars st={st} colors={colors} onOpenDay={openDay} avgLine={st.avg} />
              </section>
              <section className="card">
                <h2 className="card-title">
                  Thứ nào dùng nhiều? <span className="soft small">(trung bình)</span>
                </h2>
                <WeekdayBars st={st} />
              </section>
            </>
          )}

          <section className="card">
            <h2 className="card-title">Tỉ lệ theo app</h2>
            <Donut slices={slices} total={st.total} centerSub={period === 'day' ? 'cả ngày' : period === 'week' ? 'cả tuần' : 'cả tháng'} />
          </section>

          <section className="card">
            <h2 className="card-title">
              Từng app <span className="soft small">(giờ dùng · % tổng)</span>
            </h2>
            <ShareList apps={st.apps} colors={colors} perDay={period === 'day' ? undefined : st.dataDays.length} />
            <button className="link" onClick={() => goTo('apps')}>
              Xem xu hướng từng app →
            </button>
          </section>
        </>
      )}
    </>
  );
}

function DayView({ st }: { st: PeriodStats }) {
  const awake = st.total / (16 * 60);
  return (
    <section className="card">
      <h2 className="card-title">Một ngày của bạn</h2>
      <p className="awake-line">
        <b>{pct(awake)}</b> trong 16 giờ thức dành cho điện thoại
      </p>
      <AwakeWaffle minutes={st.total} />
      <p className="hint">Mỗi ô là 1 giờ thức. Phần tô màu là thời gian dùng điện thoại.</p>
      <h3 className="mini-title">Bằng với thời gian để…</h3>
      <Equivalents minutes={st.total} />
    </section>
  );
}
