import { addDays, isWeekend, today } from './dates';
import type { Row } from './types';

/** Dữ liệu mẫu cố định (không lưu), chỉ để xem giao diện khi chưa nhập gì. */
export function sampleRows(): Row[] {
  const apps: Array<[string, number]> = [
    ['YouTube', 62], ['Zalo', 55], ['Facebook', 48], ['TikTok', 40], ['Safari', 30],
    ['Instagram', 25], ['Messenger', 22], ['Gmail', 10], ['Google Maps', 8], ['Ghi chú', 6],
  ];
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const t = today();
  const out: Row[] = [];
  for (let i = 27; i >= 0; i--) {
    const d = addDays(t, -i);
    const wk = isWeekend(d) ? 1.25 : 1;
    const part = i === 0 ? (new Date().getHours() + 1) / 24 : 1;
    for (const [a, m] of apps) if (rnd() > 0.03) out.push({ date: d, app: a, minutes: Math.max(1, Math.round(m * wk * part * (0.6 + rnd() * 0.8))) });
  }
  return out;
}
