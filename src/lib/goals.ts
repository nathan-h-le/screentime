// Mục tiêu theo app (giống bản iOS):
// - limit: app "xấu", dùng ÍT HƠN hoặc bằng ngưỡng là đạt (không mở cũng đạt).
// - target: app "tốt", dùng NHIỀU HƠN hoặc bằng ngưỡng là đạt.
// Ngày không có dữ liệu nào thì không tính đạt hay trượt.
import { addDays } from './dates';
import { hasDay, minutesOf, range, type DayIndex } from './dataset';
import { tr } from './i18n';

export type GoalKind = 'limit' | 'target';

export interface Goal {
  app: string;
  kind: GoalKind;
  minutes: number;
  createdAt: number;
}

export const kindTitle = (k: GoalKind) => (k === 'limit' ? tr('Limit', 'Giới hạn', 'Limit') : tr('Target', 'Tối thiểu', 'Mindestens'));
export const kindExplain = (k: GoalKind) =>
  k === 'limit'
    ? tr(
        'An app you want to use less. A day passes when you stay at or under the time.',
        'App bạn muốn dùng ít đi. Một ngày đạt khi dùng không quá thời gian này.',
        'Eine App, die du weniger nutzen willst. Ein Tag zählt, wenn du höchstens so lange drin bist.',
      )
    : tr(
        'An app you want to use more. A day passes when you reach the time.',
        'App bạn muốn dùng nhiều hơn. Một ngày đạt khi dùng đủ thời gian này.',
        'Eine App, die du mehr nutzen willst. Ein Tag zählt, wenn du die Zeit erreichst.',
      );
export const kindIcon = (k: GoalKind) => (k === 'limit' ? '⏳' : '🌱');
export const kindSign = (k: GoalKind) => (k === 'limit' ? '≤' : '≥');

export const passes = (g: Pick<Goal, 'kind' | 'minutes'>, used: number) => (g.kind === 'limit' ? used <= g.minutes : used >= g.minutes);
export const progress = (g: Pick<Goal, 'minutes'>, used: number) => (g.minutes > 0 ? used / g.minutes : 0);

export interface GoalDay {
  day: string;
  used: number;
  passed: boolean;
}

export interface GoalReport {
  goal: Goal;
  days: GoalDay[];
  passed: number;
  rate: number;
  average: number;
  currentStreak: number;
  bestStreak: number;
}

export function report(goal: Goal, ix: DayIndex, days: string[]): GoalReport {
  const list = days.filter((d) => hasDay(ix, d)).map((d) => {
    const used = minutesOf(ix, goal.app, d);
    return { day: d, used, passed: passes(goal, used) };
  });
  const passed = list.filter((d) => d.passed).length;
  let cur = 0;
  for (let i = list.length - 1; i >= 0 && list[i].passed; i--) cur++;
  let best = 0;
  let run = 0;
  for (const d of list) {
    run = d.passed ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return {
    goal,
    days: list,
    passed,
    rate: list.length ? passed / list.length : 0,
    average: list.length ? list.reduce((s, d) => s + d.used, 0) / list.length : 0,
    currentStreak: cur,
    bestStreak: best,
  };
}

export interface DayScore {
  day: string;
  met: number;
  total: number;
}

/** Mỗi ngày có dữ liệu: đạt bao nhiêu trên tổng số mục tiêu. */
export function dailyScores(goals: Goal[], ix: DayIndex, days: string[]): DayScore[] {
  if (!goals.length) return [];
  return days
    .filter((d) => hasDay(ix, d))
    .map((d) => ({ day: d, met: goals.filter((g) => passes(g, minutesOf(ix, g.app, d))).length, total: goals.length }));
}

/** Số ngày liên tiếp (tính lùi từ ngày mới nhất có dữ liệu) đạt TẤT CẢ mục tiêu. */
export function perfectStreak(goals: Goal[], ix: DayIndex): number {
  if (!goals.length) return 0;
  let n = 0;
  for (let i = ix.days.length - 1; i >= 0; i--) {
    const d = ix.days[i];
    if (goals.every((g) => passes(g, minutesOf(ix, g.app, d)))) n++;
    else break;
  }
  return n;
}

/** Gợi ý khi chưa có mục tiêu: app dùng nhiều nhất 28 ngày qua làm "giới hạn", ngưỡng ≈ 80% mức trung bình, làm tròn 15 phút. */
export function suggestions(ix: DayIndex, existing: Set<string>, count = 3): Goal[] {
  if (!ix.latest) return [];
  const days = range(addDays(ix.latest, -27), ix.latest).filter((d) => hasDay(ix, d));
  if (!days.length) return [];
  const tot = new Map<string, number>();
  for (const d of days) for (const [a, m] of ix.byDay.get(d)!) tot.set(a, (tot.get(a) ?? 0) + m);
  return [...tot.entries()]
    .filter(([a]) => !existing.has(a))
    .sort((a, b) => b[1] - a[1])
    .slice(0, count)
    .map(([app, m]) => ({
      app,
      kind: 'limit' as const,
      minutes: Math.max(15, Math.round((m / days.length) * 0.8 / 15) * 15),
      createdAt: 0,
    }));
}
