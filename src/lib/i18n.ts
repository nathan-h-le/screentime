// Ba ngôn ngữ giống bản iOS: tiếng Anh (mặc định), tiếng Việt, tiếng Đức.
// Chọn theo ngôn ngữ máy, hoặc theo lựa chọn ở tab Dữ liệu (khoá st.lang). Đổi ngôn ngữ thì tải lại trang.
// Cách viết: tr('English', 'Tiếng Việt', 'Deutsch') ngay tại chỗ dùng, để ba bản nằm cạnh nhau.

export type Lang = 'en' | 'vi' | 'de';
export type LangChoice = Lang | 'auto';

const KEY = 'st.lang';

export function langChoice(): LangChoice {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'en' || v === 'vi' || v === 'de' ? v : 'auto';
  } catch {
    return 'auto';
  }
}

function detect(): Lang {
  const c = langChoice();
  if (c !== 'auto') return c;
  const list = typeof navigator !== 'undefined' ? [...(navigator.languages ?? []), navigator.language] : [];
  for (const l of list) {
    const p = String(l || '').toLowerCase().slice(0, 2);
    if (p === 'vi' || p === 'de' || p === 'en') return p;
  }
  return 'en';
}

export const lang: Lang = detect();
/** Locale cho Intl (ngày, số). */
export const locale = lang === 'vi' ? 'vi-VN' : lang === 'de' ? 'de-DE' : 'en-US';

if (typeof document !== 'undefined') document.documentElement.lang = lang;

export function setLang(c: LangChoice) {
  try {
    if (c === 'auto') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, c);
  } catch {
    /* bỏ qua */
  }
  location.reload();
}

/** Chọn bản dịch theo ngôn ngữ đang dùng. */
export function tr<T>(en: T, vi: T, de: T): T {
  return lang === 'vi' ? vi : lang === 'de' ? de : en;
}

/** Số nguyên theo locale: 1,234 / 1.234 */
/** "1 day" / "3 days" theo ngôn ngữ. */
export const daysText = (n: number) =>
  tr(n === 1 ? '1 day' : `${num(n)} days`, `${num(n)} ngày`, n === 1 ? '1 Tag' : `${num(n)} Tage`);

export const num = (n: number) => Math.round(n).toLocaleString(locale);
