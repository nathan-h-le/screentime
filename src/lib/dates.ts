import { lang, locale, tr } from './i18n';

const pad = (n: number) => String(n).padStart(2, '0');

export function ymd(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export function parseYmd(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}
export function addDays(s: string, n: number): string {
  const d = parseYmd(s);
  d.setDate(d.getDate() + n);
  return ymd(d);
}
export const today = () => ymd(new Date());

/** Thứ viết tắt, tuần bắt đầu thứ hai (0 = thứ hai). */
export const WD_SHORT_MON: string[] = tr(
  ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'],
  ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'],
  ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'],
);
/** Thứ đầy đủ, chỉ số theo Date.getDay() (0 = chủ nhật). */
export const WD_LONG: string[] = tr(
  ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'],
  ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'],
);
/** Thứ trong tuần, tuần bắt đầu thứ hai: 0 = T2 … 6 = CN. */
export const monIdx = (d: string) => (parseYmd(d).getDay() + 6) % 7;

/** "12/12" (vi), "12.12." (de), "12/12" kiểu tháng/ngày (en). */
export const ddmm = (s: string) => {
  const d = parseYmd(s);
  if (lang === 'de') return `${d.getDate()}.${d.getMonth() + 1}.`;
  if (lang === 'en') return `${d.getMonth() + 1}/${d.getDate()}`;
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
};
export const dayLabel = (s: string) => `${WD_SHORT_MON[monIdx(s)]} ${ddmm(s)}`;
/** "Thứ sáu, 12 tháng 12" / "Friday, Dec 12" / "Freitag, 12. Dez." */
export const longDay = (s: string) =>
  parseYmd(s).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: lang === 'vi' ? 'numeric' : 'short' });
export const monthLabel = (s: string) => {
  const t = parseYmd(s).toLocaleDateString(locale, { month: 'long', year: 'numeric' });
  return t.charAt(0).toUpperCase() + t.slice(1);
};
export const isWeekend = (s: string) => [0, 6].includes(parseYmd(s).getDay());

/** 125 → "2 giờ 5 phút" · "2 hr 5 min" · "2 Std. 5 Min." */
export function fmtMin(m: number): string {
  if (m > 0 && m < 0.5) return tr('under 1 min', 'dưới 1 phút', 'unter 1 Min.');
  const v = Math.round(m);
  const [H, M] = tr(['hr', 'min'], ['giờ', 'phút'], ['Std.', 'Min.']);
  if (v < 60) return `${v} ${M}`;
  const h = Math.floor(v / 60), r = v % 60;
  return r ? `${h} ${H} ${r} ${M}` : `${h} ${H}`;
}
/** 125 → "2g05" / "2h 5m", 45 → "45p" / "45m" */
export function fmtShort(m: number): string {
  if (m > 0 && m < 0.5) return tr('<1m', '<1p', '<1m');
  const v = Math.round(m);
  const h = Math.floor(v / 60), r = v % 60;
  if (lang === 'vi') {
    if (v < 60) return `${v}p`;
    return r ? `${h}g${pad(r)}` : `${h}g`;
  }
  if (v < 60) return `${v}m`;
  return r ? `${h}h ${r}m` : `${h}h`;
}
