// Câu nhận xét ngắn cho một khoảng (giống Insights của bản iOS).
import { aliasOf } from './alias';
import { fmtMin, longDay } from './dates';
import { dailyGoalStreak, type DayIndex } from './dataset';
import { dailyScores, type Goal } from './goals';
import { num, tr } from './i18n';
import { pct, shift, spanOf, statsOf, type Period, type PeriodStats } from './period';
import type { Row } from './types';

export interface Insight {
  icon: string;
  text: string;
}

export function makeInsights(
  rows: Row[],
  ix: DayIndex,
  period: Period,
  anchor: string,
  cur: PeriodStats,
  dailyGoal: number,
  goals: Goal[],
): Insight[] {
  if (!cur.dataDays.length) return [];
  const prev = statsOf(rows, spanOf(period, shift(period, anchor, -1)));
  const out: Insight[] = [];
  const nCur = cur.dataDays.length;

  if (period !== 'day') {
    let peak: string | null = null;
    for (const d of cur.dataDays) if (!peak || (cur.dayTotal.get(d) ?? 0) > (cur.dayTotal.get(peak) ?? 0)) peak = d;
    if (peak) {
      const v = fmtMin(cur.dayTotal.get(peak) ?? 0);
      out.push({ icon: '🔥', text: tr(`Busiest day: ${longDay(peak)}, ${v}.`, `Dùng nhiều nhất vào ${longDay(peak)}: ${v}.`, `Meiste Nutzung am ${longDay(peak)}: ${v}.`) });
    }
  }

  // App thay đổi nhiều nhất (phút/ngày) so với kỳ trước, tối thiểu 5 phút.
  const nPrev = prev.dataDays.length;
  if (nPrev > 0) {
    const pm = new Map(prev.apps.map((a) => [a.app, a.total / nPrev]));
    let best: { app: string; diff: number } | null = null;
    for (const a of cur.apps.slice(0, 15)) {
      const diff = a.total / nCur - (pm.get(a.app) ?? 0);
      if (Math.abs(diff) >= 5 && Math.abs(diff) > Math.abs(best?.diff ?? 0)) best = { app: a.app, diff };
    }
    if (best) {
      const app = aliasOf(best.app);
      const d = fmtMin(Math.abs(best.diff));
      const up = best.diff > 0;
      let text: string;
      if (period === 'day')
        text = up
          ? tr(`${app} up ${d} from the day before.`, `${app} tăng ${d} so với hôm trước.`, `${app}: ${d} mehr als am Vortag.`)
          : tr(`${app} down ${d} from the day before.`, `${app} giảm ${d} so với hôm trước.`, `${app}: ${d} weniger als am Vortag.`);
      else
        text = up
          ? tr(`${app} up ${d} per day from the previous period.`, `${app} tăng ${d} mỗi ngày so với kỳ trước.`, `${app}: ${d} pro Tag mehr als im Vorzeitraum.`)
          : tr(`${app} down ${d} per day from the previous period.`, `${app} giảm ${d} mỗi ngày so với kỳ trước.`, `${app}: ${d} pro Tag weniger als im Vorzeitraum.`);
      out.push({ icon: up ? '↗️' : '↘️', text });
    }
  }

  if (dailyGoal > 0) {
    if (period === 'day') {
      const t = cur.total;
      out.push(
        t <= dailyGoal
          ? { icon: '✅', text: tr(`Within your goal, ${fmtMin(dailyGoal - t)} to spare.`, `Trong mục tiêu, còn dư ${fmtMin(dailyGoal - t)}.`, `Im Ziel, ${fmtMin(dailyGoal - t)} Luft.`) }
          : { icon: '⚠️', text: tr(`Over your goal by ${fmtMin(t - dailyGoal)}.`, `Vượt mục tiêu ${fmtMin(t - dailyGoal)}.`, `${fmtMin(t - dailyGoal)} über deinem Ziel.`) },
      );
    } else {
      const ok = cur.dataDays.filter((d) => (cur.dayTotal.get(d) ?? 0) <= dailyGoal).length;
      out.push({
        icon: '🎯',
        text: tr(`Goal met on ${num(ok)} of ${num(nCur)} days with data.`, `Đạt mục tiêu ${num(ok)}/${num(nCur)} ngày có dữ liệu.`, `Ziel an ${num(ok)} von ${num(nCur)} Tagen mit Daten erreicht.`),
      });
    }
    const streak = dailyGoalStreak(ix, dailyGoal);
    if (streak >= 2)
      out.push({ icon: '🌿', text: tr(`${num(streak)}-day streak within your goal.`, `Chuỗi ${num(streak)} ngày liền trong mục tiêu.`, `${num(streak)} Tage in Folge im Ziel.`) });
  }

  if (goals.length) {
    const sc = dailyScores(goals, ix, cur.span.days);
    const met = sc.reduce((s, x) => s + x.met, 0);
    const total = sc.reduce((s, x) => s + x.total, 0);
    if (total > 0) {
      out.push({
        icon: '🎯',
        text:
          period === 'day'
            ? tr(`App goals met: ${num(met)} of ${num(total)}.`, `Mục tiêu theo app: đạt ${num(met)}/${num(total)}.`, `App-Ziele erreicht: ${num(met)} von ${num(total)}.`)
            : tr(
                `App goals met ${pct(met / total)} of the time (${num(met)} of ${num(total)} checks).`,
                `Mục tiêu theo app đạt ${pct(met / total)} (${num(met)}/${num(total)} lượt).`,
                `App-Ziele zu ${pct(met / total)} erreicht (${num(met)} von ${num(total)}).`,
              ),
      });
    }
  }

  if (period !== 'day' && nCur < cur.span.days.length) {
    const latest = ix.latest ?? '';
    const missing = cur.span.days.filter((d) => d <= latest && !cur.byDay.has(d)).length;
    if (missing > 0)
      out.push({
        icon: '📅',
        text: tr(
          `${num(missing)} days without data are left out of the average.`,
          `${num(missing)} ngày chưa có dữ liệu, không tính vào trung bình.`,
          `${num(missing)} Tage ohne Daten zählen nicht zum Durchschnitt.`,
        ),
      });
  }
  return out;
}
