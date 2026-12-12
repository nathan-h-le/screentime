// Chỉ mục toàn bộ dữ liệu theo ngày, dùng cho Mục tiêu, Nhận xét và trang chi tiết app (cùng logic với Dataset của bản iOS).
import { addDays, monIdx } from './dates';
import type { Row } from './types';

export interface DayIndex {
  byDay: Map<string, Map<string, number>>;
  /** Ngày có dữ liệu, tăng dần. */
  days: string[];
  first: string | null;
  latest: string | null;
  /** Tên app, dùng nhiều nhất trước. */
  apps: string[];
}

export function indexRows(rows: Row[]): DayIndex {
  const byDay = new Map<string, Map<string, number>>();
  const totals = new Map<string, number>();
  for (const r of rows) {
    if (!(r.minutes > 0)) continue; // dòng 0 phút không tính (giống iOS)
    if (!byDay.has(r.date)) byDay.set(r.date, new Map());
    const m = byDay.get(r.date)!;
    m.set(r.app, (m.get(r.app) ?? 0) + r.minutes);
    totals.set(r.app, (totals.get(r.app) ?? 0) + r.minutes);
  }
  const days = [...byDay.keys()].sort();
  const apps = [...totals.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([a]) => a);
  return { byDay, days, first: days[0] ?? null, latest: days[days.length - 1] ?? null, apps };
}

export const hasDay = (ix: DayIndex, d: string) => ix.byDay.has(d);
export const minutesOf = (ix: DayIndex, app: string, d: string) => ix.byDay.get(d)?.get(app) ?? 0;
export function totalOf(ix: DayIndex, d: string): number {
  let t = 0;
  for (const v of ix.byDay.get(d)?.values() ?? []) t += v;
  return t;
}

/** Các ngày từ start tới end (gồm cả hai đầu). */
export function range(start: string, end: string): string[] {
  const out: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) out.push(d);
  return out;
}

/** n ngày gần nhất, kết thúc ở ngày có dữ liệu mới nhất (n = 0: toàn bộ). */
export function lastDays(ix: DayIndex, n: number, fallbackEnd: string): string[] {
  const end = ix.latest ?? fallbackEnd;
  const start = n > 0 ? addDays(end, -(n - 1)) : ix.first ?? end;
  return range(start, end);
}

/** Trung bình theo thứ (0 = T2), chỉ tính ngày có dữ liệu. Trả về [trung bình, số ngày]. */
export function weekdayAverages(ix: DayIndex, days: string[], app?: string): Array<[number, number]> {
  const sum = Array(7).fill(0);
  const n = Array(7).fill(0);
  for (const d of days) {
    if (!ix.byDay.has(d)) continue;
    const w = monIdx(d);
    sum[w] += app ? minutesOf(ix, app, d) : totalOf(ix, d);
    n[w]++;
  }
  return sum.map((s, i) => [n[i] ? s / n[i] : 0, n[i]]);
}

/** Số ngày liên tiếp (tính lùi từ ngày mới nhất có dữ liệu) có tổng ≤ mục tiêu. */
export function dailyGoalStreak(ix: DayIndex, goal: number): number {
  if (!(goal > 0)) return 0;
  let n = 0;
  for (let i = ix.days.length - 1; i >= 0; i--) {
    if (totalOf(ix, ix.days[i]) <= goal) n++;
    else break;
  }
  return n;
}
