// Thống kê theo Ngày / Tuần / Tháng cho màn Tổng quan.
import { addDays, monIdx, monthLabel, parseYmd, WD_LONG, ymd } from './dates';
import { lang, tr } from './i18n';
import type { Row } from './types';

export { monIdx, WD_SHORT_MON } from './dates';

export type Period = 'day' | 'week' | 'month';

export interface Span {
  start: string;
  end: string;
  days: string[];
}


export function spanOf(p: Period, anchor: string): Span {
  let start = anchor;
  let end = anchor;
  if (p === 'week') {
    start = addDays(anchor, -monIdx(anchor));
    end = addDays(start, 6);
  } else if (p === 'month') {
    const d = parseYmd(anchor);
    start = ymd(new Date(d.getFullYear(), d.getMonth(), 1));
    end = ymd(new Date(d.getFullYear(), d.getMonth() + 1, 0));
  }
  const days: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) days.push(d);
  return { start, end, days };
}

export function shift(p: Period, anchor: string, dir: 1 | -1): string {
  if (p === 'day') return addDays(anchor, dir);
  if (p === 'week') return addDays(anchor, 7 * dir);
  const d = parseYmd(anchor);
  const t = new Date(d.getFullYear(), d.getMonth() + dir, 1);
  const last = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate();
  t.setDate(Math.min(d.getDate(), last));
  return ymd(t);
}

export function spanLabel(p: Period, s: Span, latest: string): string {
  const a = parseYmd(s.start);
  const dm = (d: Date) => (lang === 'en' ? `${d.getMonth() + 1}/${d.getDate()}` : lang === 'de' ? `${d.getDate()}.${d.getMonth() + 1}.` : `${d.getDate()}/${d.getMonth() + 1}`);
  if (p === 'day') {
    const wd = s.start === latest ? `${WD_LONG[a.getDay()]} (${tr('latest', 'mới nhất', 'neueste')})` : WD_LONG[a.getDay()];
    return `${wd}, ${dm(a)}`;
  }
  if (p === 'week') {
    const b = parseYmd(s.end);
    return `${dm(a)} – ${dm(b)}${lang === 'de' ? '' : '/'}${b.getFullYear()}`;
  }
  return monthLabel(s.start);
}

export interface AppShare {
  app: string;
  total: number;
  share: number; // 0..1 trong khoảng
  days: number; // số ngày có dùng
}

export interface PeriodStats {
  span: Span;
  total: number;
  /** Ngày có dữ liệu trong khoảng. */
  dataDays: string[];
  avg: number; // tổng ÷ số ngày có dữ liệu
  apps: AppShare[];
  byDay: Map<string, Map<string, number>>;
  dayTotal: Map<string, number>;
}

export function statsOf(rows: Row[], span: Span): PeriodStats {
  const byDay = new Map<string, Map<string, number>>();
  const dayTotal = new Map<string, number>();
  const perApp = new Map<string, { total: number; days: number }>();
  let total = 0;
  for (const r of rows) {
    if (r.date < span.start || r.date > span.end || !(r.minutes > 0)) continue;
    if (!byDay.has(r.date)) byDay.set(r.date, new Map());
    byDay.get(r.date)!.set(r.app, r.minutes);
    dayTotal.set(r.date, (dayTotal.get(r.date) ?? 0) + r.minutes);
    total += r.minutes;
    const a = perApp.get(r.app) ?? { total: 0, days: 0 };
    a.total += r.minutes;
    if (r.minutes > 0) a.days++;
    perApp.set(r.app, a);
  }
  const dataDays = [...byDay.keys()].sort();
  const apps = [...perApp.entries()]
    .map(([app, a]) => ({ app, total: a.total, days: a.days, share: total ? a.total / total : 0 }))
    .filter((a) => a.total > 0)
    .sort((x, y) => y.total - x.total);
  return { span, total, dataDays, avg: dataDays.length ? total / dataDays.length : 0, apps, byDay, dayTotal };
}

/** Màu cố định theo app (không theo thứ hạng trong từng khoảng): 8 app dùng nhiều nhất từ trước tới nay. */
export const SLOTS = 8;
export function colorMap(rows: Row[]): Map<string, number> {
  const t = new Map<string, number>();
  for (const r of rows) t.set(r.app, (t.get(r.app) ?? 0) + r.minutes);
  const top = [...t.entries()].sort((a, b) => b[1] - a[1]).slice(0, SLOTS);
  return new Map(top.map(([app], i) => [app, i + 1]));
}

/** Gom thành các phần cho biểu đồ: app có màu riêng, còn lại vào "Khác". */
export interface Slice {
  key: string;
  label: string;
  value: number;
  share: number;
  slot: number; // 0 = Khác (xám)
}
export function slicesOf(apps: AppShare[], colors: Map<string, number>, max = 6): Slice[] {
  const out: Slice[] = [];
  let rest = 0;
  let restShare = 0;
  for (const a of apps) {
    const slot = colors.get(a.app);
    if (slot && out.length < max) out.push({ key: a.app, label: a.app, value: a.total, share: a.share, slot });
    else {
      rest += a.total;
      restShare += a.share;
    }
  }
  if (rest > 0) out.push({ key: '__other', label: tr('Other', 'Khác', 'Andere'), value: rest, share: restShare, slot: 0 });
  return out;
}

export function pctChange(now: number, prev: number): number | null {
  if (!prev) return null;
  return Math.round(((now - prev) / prev) * 100);
}

export const pct = (x: number) => {
  const v = x * 100;
  if (v > 0 && v < 1) return '<1%';
  return `${Math.round(v)}%`;
};
