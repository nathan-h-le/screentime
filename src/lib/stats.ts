import { addDays, today } from './dates';
import type { Range, Row } from './types';

export interface AppStat {
  app: string;
  total: number;
  /** Trung bình phút/ngày = tổng ÷ số ngày CÓ dữ liệu trong khoảng (không chia cho ngày trống). */
  avg: number;
  days: number;
}

export interface Summary {
  days: string[];
  totals: Map<string, number>;
  hasData: Set<string>;
  nData: number;
  avg: number;
  maxDay: string | null;
  top: AppStat[];
  perApp: Map<string, Map<string, number>>;
  todayTotal: number;
  todayHas: boolean;
  /** Trung bình/ngày của khoảng ngay trước đó (cùng độ dài), để so sánh. null nếu không có dữ liệu. */
  prevAvg: number | null;
}

export function summarize(rows: Row[], range: Range, now = today()): Summary | null {
  if (!rows.length) return null;
  const allDates = [...new Set(rows.map((r) => r.date))].sort();
  const first = allDates[0];
  const last = allDates[allDates.length - 1];
  const end = last > now ? last : now;
  const start = range === 'all' ? first : addDays(end, -(Number(range) - 1));
  const days: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) days.push(d);

  const totals = new Map(days.map((d) => [d, 0]));
  const hasData = new Set<string>();
  const perApp = new Map<string, Map<string, number>>();
  let sum = 0;
  for (const r of rows) {
    if (r.date < start || r.date > end) continue;
    totals.set(r.date, (totals.get(r.date) ?? 0) + r.minutes);
    hasData.add(r.date);
    sum += r.minutes;
    if (!perApp.has(r.app)) perApp.set(r.app, new Map());
    perApp.get(r.app)!.set(r.date, r.minutes);
  }
  const nData = hasData.size;
  let maxDay: string | null = null;
  for (const d of hasData) if (!maxDay || totals.get(d)! > totals.get(maxDay)!) maxDay = d;
  const top = [...perApp.entries()]
    .map(([app, m]) => {
      const total = [...m.values()].reduce((a, b) => a + b, 0);
      return { app, total, avg: nData ? total / nData : 0, days: m.size };
    })
    .sort((a, b) => b.total - a.total);

  let prevAvg: number | null = null;
  if (range !== 'all') {
    const n = Number(range);
    const pEnd = addDays(start, -1), pStart = addDays(start, -n);
    const pDays = new Set<string>();
    let pSum = 0;
    for (const r of rows) if (r.date >= pStart && r.date <= pEnd) { pDays.add(r.date); pSum += r.minutes; }
    if (pDays.size) prevAvg = pSum / pDays.size;
  }

  const todayRows = rows.filter((r) => r.date === now);
  return {
    days, totals, hasData, nData, avg: nData ? sum / nData : 0, maxDay, top, perApp,
    todayTotal: todayRows.reduce((s, r) => s + r.minutes, 0), todayHas: todayRows.length > 0, prevAvg,
  };
}
