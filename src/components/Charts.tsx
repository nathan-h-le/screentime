import { useState } from 'react';
import { ddmm, dayLabel, fmtMin, fmtShort } from '../lib/dates';
import type { AppStat, Summary } from '../lib/stats';
import { AppIcon } from './AppIcon';
import { aliasOf, useAlias } from '../lib/alias';
import type { Goal } from '../lib/goals';
import { tr } from '../lib/i18n';

const NODATA = (): string => tr('no data yet', 'chưa có dữ liệu', 'noch keine Daten');

const W = 340;
const L = 36;
const T = 8;
const B = 22;

function niceMax(v: number) {
  if (v <= 0) return 60;
  for (const s of [15, 30, 60, 120, 180, 240, 360, 480, 600, 720]) if (v <= s * 4) return Math.ceil(v / s) * s;
  return Math.ceil(v / 60) * 60;
}
const labelEvery = (n: number) => (n <= 7 ? 1 : n <= 14 ? 2 : n <= 31 ? 7 : Math.ceil(n / 5));

function Grid({ H, max }: { H: number; max: number }) {
  return (
    <>
      {[0, 1, 2, 3, 4].map((i) => {
        const y = T + H - (H * i) / 4;
        return (
          <g key={i}>
            <line x1={L} x2={W} y1={y} y2={y} className={i ? 'grid' : 'axis'} />
            <text x={L - 6} y={y + 3} textAnchor="end" className="chart-label">
              {fmtShort((max * i) / 4)}
            </text>
          </g>
        );
      })}
    </>
  );
}

/** Cột tổng thời gian mỗi ngày. Chạm cột để xem chi tiết. */
export function DailyBars({ s }: { s: Summary }) {
  const [sel, setSel] = useState<number | null>(null);
  const H = 150;
  const n = s.days.length;
  const max = niceMax(Math.max(...s.days.map((d) => s.totals.get(d) ?? 0)));
  const slot = (W - L) / n;
  const bw = Math.max(2, Math.min(22, slot - 2));
  const every = labelEvery(n);
  const d = sel === null ? null : s.days[sel];
  const tops = d
    ? s.top.map((t) => [t.app, s.perApp.get(t.app)!.get(d) ?? 0] as const).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 3)
    : [];
  return (
    <>
      <svg className="chart" viewBox={`0 0 ${W} ${T + H + B}`} role="img" aria-label={tr('Total time per day', 'Tổng thời gian theo ngày', 'Gesamtzeit pro Tag')}>
        <Grid H={H} max={max} />
        {s.days.map((day, i) => {
          const v = s.totals.get(day) ?? 0;
          const h = (H * v) / max;
          const x = L + i * slot + (slot - bw) / 2;
          const y = T + H - h;
          const r = Math.min(4, bw / 2, h);
          return (
            <g key={day}>
              {v > 0 && (
                <path
                  className={`bar${sel !== null && sel !== i ? ' dim' : ''}`}
                  d={`M${x},${T + H} V${y + r} Q${x},${y} ${x + r},${y} H${x + bw - r} Q${x + bw},${y} ${x + bw},${y + r} V${T + H} Z`}
                />
              )}
              {(n - 1 - i) % every === 0 && (
                <text x={x + bw / 2} y={T + H + 15} textAnchor="middle" className="chart-label">
                  {ddmm(day)}
                </text>
              )}
              <rect className="hit" data-i={i} x={L + i * slot} y={T} width={slot} height={H} onClick={() => setSel(sel === i ? null : i)}>
                <title>{`${dayLabel(day)}: ${fmtMin(v)}`}</title>
              </rect>
            </g>
          );
        })}
      </svg>
      <div className="readout" id="dailyReadout">
        {d ? (
          <>
            <strong>
              {dayLabel(d)}: {s.hasData.has(d) ? fmtMin(s.totals.get(d)!) : NODATA()}
            </strong>
            {tops.length > 0 && <span className="soft"> · {tops.map(([a, m]) => `${aliasOf(a)} ${fmtMin(m)}`).join(' · ')}</span>}
          </>
        ) : (
          <span className="soft">{tr('Tap a bar for details.', 'Chạm vào cột để xem chi tiết.', 'Tippe auf einen Balken für Details.')}</span>
        )}
      </div>
    </>
  );
}

/** Thanh ngang: trung bình phút/ngày của từng app. */
export function TopList({ top, limit = 10, onPick }: { top: AppStat[]; limit?: number; onPick?: (app: string) => void }) {
  const al = useAlias();
  const list = top.slice(0, limit);
  const max = list[0]?.avg || 1;
  if (!list.length) return <p className="quiet">{tr('No data in this period yet.', 'Chưa có dữ liệu trong khoảng này.', 'Noch keine Daten in diesem Zeitraum.')}</p>;
  return (
    <ul className="toplist" id="topList">
      {list.map((t) => (
        <li key={t.app}>
          <button onClick={() => onPick?.(t.app)}>
            <AppIcon name={t.app} />
            <span className="name" title={t.app}>
              {al(t.app)}
            </span>
            <span className="track">
              <span className="fill" style={{ width: `${((t.avg / max) * 100).toFixed(1)}%` }} />
            </span>
            <span className="val">{fmtMin(t.avg)}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Đường xu hướng của một app. Ngày không có dữ liệu nào thì ngắt đường. */
export function TrendLine({ s, app, goal, slot }: { s: Summary; app: string; goal?: Goal; slot?: number }) {
  const [sel, setSel] = useState<number | null>(null);
  const H = 130;
  const n = s.days.length;
  const m = s.perApp.get(app) ?? new Map<string, number>();
  const pts = s.days.map((d, i) => ({ d, i, v: s.hasData.has(d) ? m.get(d) ?? 0 : null }));
  const max = niceMax(Math.max(1, goal?.minutes ?? 0, ...pts.map((p) => p.v ?? 0)));
  const x = (i: number) => (n === 1 ? L + (W - L) / 2 : L + 6 + (i * (W - L - 12)) / (n - 1));
  const y = (v: number) => T + H - (H * v) / max;
  let path = '';
  let pen = false;
  for (const p of pts) {
    if (p.v === null) {
      pen = false;
      continue;
    }
    path += `${pen ? 'L' : 'M'}${x(p.i).toFixed(1)},${y(p.v).toFixed(1)} `;
    pen = true;
  }
  const every = labelEvery(n);
  const hw = (W - L) / n;
  const vals = pts.filter((p) => p.v !== null);
  const avg = vals.length ? vals.reduce((a, p) => a + p.v!, 0) / vals.length : 0;
  const p = sel === null ? null : pts[sel];
  return (
    <>
      <svg className="chart" viewBox={`0 0 ${W} ${T + H + B}`} role="img" aria-label={tr(`Trend for ${app}`, `Xu hướng thời gian dùng ${app}`, `Verlauf für ${app}`)} style={slot !== undefined ? { color: `var(--c${slot})` } : undefined}>
        <Grid H={H} max={max} />
        {avg > 0 && (
          <g className="avgline">
            <line x1={L} x2={W} y1={y(avg)} y2={y(avg)} />
          </g>
        )}
        {goal && (
          <g className={`goalline ${goal.kind}`}>
            <line x1={L} x2={W} y1={y(goal.minutes)} y2={y(goal.minutes)} />
            <text x={L + 4} y={y(goal.minutes) - 4} className="chart-label">
              {goal.kind === 'limit' ? tr('Limit', 'Giới hạn', 'Limit') : tr('Target', 'Tối thiểu', 'Mindestens')} {fmtShort(goal.minutes)}
            </text>
          </g>
        )}
        <path d={path} className={`trend${slot !== undefined ? ' tinted' : ''}`} />
        {pts.map((q) =>
          (n - 1 - q.i) % every === 0 ? (
            <text key={'l' + q.d} x={x(q.i)} y={T + H + 15} textAnchor="middle" className="chart-label">
              {ddmm(q.d)}
            </text>
          ) : null,
        )}
        {n <= 31 && pts.map((q) => (q.v === null ? null : <circle key={'c' + q.d} className={`dot${sel === q.i ? ' on' : ''}`} cx={x(q.i)} cy={y(q.v)} r={sel === q.i ? 6 : n <= 14 ? 4.5 : 3.5} />))}
        {pts.map((q) => (
          <rect key={'h' + q.d} className="hit" x={x(q.i) - hw / 2} y={T} width={hw} height={H} onClick={() => setSel(sel === q.i ? null : q.i)}>
            <title>{`${dayLabel(q.d)}: ${q.v === null ? NODATA() : fmtMin(q.v)}`}</title>
          </rect>
        ))}
      </svg>
      <div className="readout">
        {p ? (
          <strong>
            {aliasOf(app)} · {dayLabel(p.d)}: {p.v === null ? NODATA() : fmtMin(p.v)}
          </strong>
        ) : (
          <span className="soft">{tr(`Average ${fmtMin(avg)} per day. Tap the chart to see each day.`, `Trung bình ${fmtMin(avg)}/ngày. Chạm vào biểu đồ để xem từng ngày.`, `Durchschnitt ${fmtMin(avg)} pro Tag. Tippe ins Diagramm für jeden Tag.`)}</span>
        )}
      </div>
    </>
  );
}
