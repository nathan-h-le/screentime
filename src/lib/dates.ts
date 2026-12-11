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

const WD = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
export const ddmm = (s: string) => {
  const d = parseYmd(s);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
};
export const dayLabel = (s: string) => `${WD[parseYmd(s).getDay()]} ${ddmm(s)}`;
export const isWeekend = (s: string) => [0, 6].includes(parseYmd(s).getDay());

/** 125 → "2 giờ 5 phút" */
export function fmtMin(m: number): string {
  const v = Math.round(m);
  if (v < 60) return `${v} phút`;
  const h = Math.floor(v / 60), r = v % 60;
  return r ? `${h} giờ ${r} phút` : `${h} giờ`;
}
/** 125 → "2g05", 45 → "45p" */
export function fmtShort(m: number): string {
  const v = Math.round(m);
  if (v < 60) return `${v}p`;
  const h = Math.floor(v / 60), r = v % 60;
  return r ? `${h}g${pad(r)}` : `${h}g`;
}
