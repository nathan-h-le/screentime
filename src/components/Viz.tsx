// Biểu đồ cho màn Tổng quan (Ngày / Tuần / Tháng). SVG vẽ tay, màu theo app cố định (--c1…--c8, --c0 = Khác).
import { useState } from 'react';
import { ddmm, fmtMin, fmtShort, parseYmd } from '../lib/dates';
import { monIdx, pct, WD_SHORT_MON, type AppShare, type PeriodStats, type Slice } from '../lib/period';
import { AppIcon } from './AppIcon';
import { aliasOf, useAlias } from '../lib/alias';
import { tr } from '../lib/i18n';

const NODATA = (): string => tr('no data yet', 'chưa có dữ liệu', 'noch keine Daten');

const col = (slot: number) => `var(--c${slot})`;

/* ---------- Vòng tròn tỉ lệ ---------- */
export function Donut({ slices, total, centerSub }: { slices: Slice[]; total: number; centerSub: string }) {
  const [sel, setSel] = useState<string | null>(null);
  const al = useAlias();
  slices = slices.map((s) => (s.slot ? { ...s, label: al(s.key) } : s));
  const R = 70;
  const C = 2 * Math.PI * R;
  const gap = slices.length > 1 ? 2.5 : 0;
  let acc = 0;
  const cur = slices.find((s) => s.key === sel) ?? null;
  return (
    <div className="donut-wrap">
      <svg viewBox="0 0 180 180" className="donut" role="img" aria-label={tr('Share of time per app', 'Tỉ lệ thời gian theo app', 'Zeitanteil pro App')}>
        <circle cx="90" cy="90" r={R} className="donut-track" />
        {slices.map((s) => {
          const len = Math.max(0, s.share * C - gap);
          const el = (
            <circle
              key={s.key}
              cx="90"
              cy="90"
              r={R}
              className={`donut-seg${sel && sel !== s.key ? ' dim' : ''}`}
              stroke={col(s.slot)}
              strokeDasharray={`${len} ${C - len}`}
              strokeDashoffset={-acc}
              onClick={() => setSel(sel === s.key ? null : s.key)}
            >
              <title>{`${s.label}: ${fmtMin(s.value)} (${pct(s.share)})`}</title>
            </circle>
          );
          acc += s.share * C;
          return el;
        })}
      </svg>
      <div className="donut-center" aria-live="polite">
        {cur ? (
          <>
            <span className="dc-label">{cur.label}</span>
            <span className="dc-value">{pct(cur.share)}</span>
            <span className="dc-sub">{fmtMin(cur.value)}</span>
          </>
        ) : (
          <>
            <span className="dc-label">{centerSub}</span>
            <span className="dc-value">{fmtShort(total)}</span>
            <span className="dc-sub">{tr('tap to see %', 'chạm để xem %', 'tippen für %')}</span>
          </>
        )}
      </div>
      <ul className="legend">
        {slices.map((s) => (
          <li key={s.key}>
            <button className={sel === s.key ? 'on' : ''} onClick={() => setSel(sel === s.key ? null : s.key)}>
              <i style={{ background: col(s.slot) }} />
              <span className="lg-name">{s.label}</span>
              <span className="lg-pct">{pct(s.share)}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------- Danh sách app: giờ dùng + % ---------- */
export function ShareList({
  apps,
  colors,
  perDay,
  limit = 12,
}: {
  apps: AppShare[];
  colors: Map<string, number>;
  perDay?: number; // số ngày có dữ liệu: hiện thêm trung bình/ngày
  limit?: number;
}) {
  const [all, setAll] = useState(false);
  const al = useAlias();
  const list = all ? apps : apps.slice(0, limit);
  const max = apps[0]?.total || 1;
  return (
    <>
      <ul className="sharelist">
        {list.map((a) => (
          <li key={a.app}>
            <AppIcon name={a.app} />
            <div className="sl-main">
              <div className="sl-top">
                <span className="sl-name">{al(a.app)}</span>
                <span className="sl-time">{fmtMin(a.total)}</span>
              </div>
              <div className="sl-bar">
                <span style={{ width: `${Math.max(1.5, (a.total / max) * 100)}%`, background: col(colors.get(a.app) ?? 0) }} />
              </div>
              <div className="sl-sub">
                <span>{tr(`${pct(a.share)} of total`, `${pct(a.share)} tổng thời gian`, `${pct(a.share)} der Gesamtzeit`)}</span>
                {perDay && perDay > 1 ? <span>{tr(`Avg ${fmtShort(a.total / perDay)}/day`, `TB ${fmtShort(a.total / perDay)}/ngày`, `Ø ${fmtShort(a.total / perDay)}/Tag`)}</span> : null}
              </div>
            </div>
          </li>
        ))}
      </ul>
      {apps.length > limit && (
        <button className="link" onClick={() => setAll(!all)}>
          {all ? tr('Show less', 'Thu gọn', 'Weniger') : tr(`Show all ${apps.length} apps`, `Xem tất cả ${apps.length} app`, `Alle ${apps.length} Apps zeigen`)}
        </button>
      )}
    </>
  );
}

/* ---------- Cột chồng theo ngày (tuần / tháng) ---------- */
const W = 340;
const L = 34;
const T = 10;
const B = 22;
function niceMax(v: number) {
  if (v <= 0) return 60;
  for (const s of [15, 30, 60, 120, 180, 240, 360]) if (v <= s * 4) return Math.ceil(v / s) * s;
  return Math.ceil(v / 60) * 60;
}

export function StackBars({
  st,
  colors,
  onOpenDay,
  avgLine,
  goalLine,
}: {
  st: PeriodStats;
  colors: Map<string, number>;
  onOpenDay: (d: string) => void;
  avgLine?: number;
  goalLine?: number;
}) {
  const [sel, setSel] = useState<number | null>(null);
  const days = st.span.days;
  const n = days.length;
  const H = 160;
  const max = niceMax(Math.max(0, goalLine ?? 0, ...days.map((d) => st.dayTotal.get(d) ?? 0)));
  const slot = (W - L) / n;
  const bw = Math.max(3, Math.min(30, slot - (n > 10 ? 2 : 8)));
  const y = (v: number) => T + H - (H * v) / max;
  const d = sel === null ? null : days[sel];
  const dayApps = d ? [...(st.byDay.get(d) ?? new Map()).entries()].sort((a, b) => b[1] - a[1]) : [];
  const dTotal = d ? st.dayTotal.get(d) ?? 0 : 0;
  return (
    <>
      <svg className="chart" viewBox={`0 0 ${W} ${T + H + B}`} role="img" aria-label={tr('Time per day, split by app', 'Thời gian mỗi ngày, chia theo app', 'Zeit pro Tag, nach App')}>
        {[0, 1, 2, 3, 4].map((i) => {
          const yy = T + H - (H * i) / 4;
          return (
            <g key={i}>
              <line x1={L} x2={W} y1={yy} y2={yy} className={i ? 'grid' : 'axis'} />
              <text x={L - 6} y={yy + 3} textAnchor="end" className="chart-label">
                {fmtShort((max * i) / 4)}
              </text>
            </g>
          );
        })}
        {days.map((day, i) => {
          const x = L + i * slot + (slot - bw) / 2;
          const m = st.byDay.get(day);
          const segs: Array<[number, number]> = [];
          if (m) {
            const byslot = new Map<number, number>();
            for (const [app, v] of m) {
              const s = colors.get(app) ?? 0;
              byslot.set(s, (byslot.get(s) ?? 0) + v);
            }
            for (let s = 1; s <= 8; s++) if (byslot.get(s)) segs.push([s, byslot.get(s)!]);
            if (byslot.get(0)) segs.push([0, byslot.get(0)!]);
          }
          let base = 0;
          const tot = st.dayTotal.get(day) ?? 0;
          const showLbl = n <= 7 || (n - 1 - i) % 7 === 0 || i === 0;
          const lbl = n <= 7 ? WD_SHORT_MON[monIdx(day)] : String(parseYmd(day).getDate());
          return (
            <g key={day} className={sel !== null && sel !== i ? 'dim' : ''}>
              {segs.map(([s, v], k) => {
                const y0 = y(base);
                const y1 = y(base + v);
                base += v;
                const top = k === segs.length - 1;
                const h = Math.max(0, y0 - y1 - (top ? 0 : 1.5));
                const r = top ? Math.min(4, bw / 2, h) : 0;
                const yt = y0 - h;
                return (
                  <path
                    key={s}
                    fill={col(s)}
                    d={`M${x},${y0} V${yt + r} Q${x},${yt} ${x + r},${yt} H${x + bw - r} Q${x + bw},${yt} ${x + bw},${yt + r} V${y0} Z`}
                  />
                );
              })}
              {!m && <rect x={x} y={T + H - 3} width={bw} height={3} rx={1.5} className="nodata" />}
              {showLbl && (
                <text x={x + bw / 2} y={T + H + 15} textAnchor="middle" className="chart-label">
                  {lbl}
                </text>
              )}
              <rect className="hit" x={L + i * slot} y={T} width={slot} height={H + B} onClick={() => setSel(sel === i ? null : i)}>
                <title>{`${ddmm(day)}: ${m ? fmtMin(tot) : NODATA()}`}</title>
              </rect>
            </g>
          );
        })}
        {avgLine ? (
          <g className="avgline">
            <line x1={L} x2={W} y1={y(avgLine)} y2={y(avgLine)} />
            <text x={W} y={y(avgLine) - 4} textAnchor="end" className="chart-label">
              {tr('Avg', 'TB', 'Ø')} {fmtShort(avgLine)}
            </text>
          </g>
        ) : null}
        {goalLine ? (
          <g className="goalline">
            <line x1={L} x2={W} y1={y(goalLine)} y2={y(goalLine)} />
            <text x={L + 4} y={y(goalLine) - 4} className="chart-label">
              {tr('Goal', 'Mục tiêu', 'Ziel')} {fmtShort(goalLine)}
            </text>
          </g>
        ) : null}
      </svg>
      <div className="readout">
        {d ? (
          <div className="ro-day">
            <div>
              <strong>
                {WD_SHORT_MON[monIdx(d)]} {ddmm(d)}: {st.byDay.has(d) ? fmtMin(dTotal) : NODATA()}
              </strong>
              {dayApps.length > 0 && (
                <span className="soft">
                  {' '}
                  · {dayApps
                    .slice(0, 3)
                    .map(([a, v]) => `${aliasOf(a)} ${pct(v / dTotal)}`)
                    .join(' · ')}
                </span>
              )}
            </div>
            {st.byDay.has(d) && (
              <button className="chip" onClick={() => onOpenDay(d)}>
                {tr('Open this day →', 'Xem ngày này →', 'Diesen Tag öffnen →')}
              </button>
            )}
          </div>
        ) : (
          <span className="soft">{tr('Tap a bar to see that day.', 'Chạm vào cột để xem từng ngày.', 'Tippe auf einen Balken für den Tag.')}</span>
        )}
      </div>
    </>
  );
}

/* ---------- Lịch nhiệt của tháng ---------- */
export function MonthHeat({ st, onOpenDay, latest }: { st: PeriodStats; onOpenDay: (d: string) => void; latest: string }) {
  const days = st.span.days;
  const lead = monIdx(days[0]);
  const vals = [...st.dayTotal.values()];
  const max = Math.max(1, ...vals);
  const level = (v: number) => Math.min(5, Math.max(1, Math.ceil((v / max) * 5)));
  return (
    <>
      <div className="heat">
        {WD_SHORT_MON.map((w) => (
          <span key={w} className="heat-wd">
            {w}
          </span>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <span key={'e' + i} />
        ))}
        {days.map((d) => {
          const has = st.byDay.has(d);
          const v = st.dayTotal.get(d) ?? 0;
          const future = d > latest;
          return (
            <button
              key={d}
              className={`heat-cell${has ? ` l${level(v)}` : future ? ' future' : ' empty'}`}
              disabled={!has}
              onClick={() => onOpenDay(d)}
              title={`${ddmm(d)}: ${has ? fmtMin(v) : NODATA()}`}
            >
              <span className="hd">{parseYmd(d).getDate()}</span>
              {has && <span className="hv">{fmtShort(v)}</span>}
            </button>
          );
        })}
      </div>
      <div className="heat-legend">
        <span>{tr('Less', 'Ít', 'Wenig')}</span>
        {[1, 2, 3, 4, 5].map((l) => (
          <i key={l} className={`heat-cell l${l}`} />
        ))}
        <span>{tr('More', 'Nhiều', 'Viel')}</span>
        <span className="soft">· {tr('tap a day to open it', 'chạm ô để xem ngày', 'Tag antippen zum Öffnen')}</span>
      </div>
    </>
  );
}

/* ---------- Trung bình theo thứ trong tuần ---------- */
/** avg[i] = [trung bình phút, số ngày có dữ liệu], i = 0 là thứ hai. */
export function WeekdayBars({ avg, slot }: { avg: Array<[number, number]>; slot?: number }) {
  const vals = avg.map(([v]) => v);
  const max = Math.max(1, ...vals);
  const top = vals.indexOf(Math.max(...vals));
  return (
    <div className="wdbars" style={slot !== undefined ? { ['--wd' as string]: `var(--c${slot})` } : undefined}>
      {avg.map(([v, n], i) => (
        <div key={i} className={`wd${i === top && v > 0 ? ' top' : ''}`}>
          <span className="wd-v">{n ? fmtShort(v) : '–'}</span>
          <span className="wd-track">
            <span style={{ height: `${(v / max) * 100}%` }} />
          </span>
          <span className="wd-l">{WD_SHORT_MON[i]}</span>
        </div>
      ))}
    </div>
  );
}

/* ---------- 16 ô = 16 giờ thức ---------- */
export function AwakeWaffle({ minutes }: { minutes: number }) {
  const hours = minutes / 60;
  return (
    <div className="waffle" role="img" aria-label={tr(`${pct(hours / 16)} of 16 waking hours`, `${pct(hours / 16)} trong 16 giờ thức`, `${pct(hours / 16)} von 16 wachen Stunden`)}>
      {Array.from({ length: 16 }, (_, i) => {
        const f = Math.max(0, Math.min(1, hours - i));
        return (
          <span key={i} className="wf">
            <span style={{ width: `${f * 100}%` }} />
          </span>
        );
      })}
    </div>
  );
}
