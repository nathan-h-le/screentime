import { tr } from './i18n';
import type { Row } from './types';

const pad = (n: number) => String(n).padStart(2, '0');

function isValidDate(y: number, m: number, d: number) {
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/** Nhận YYYY-MM-DD (cho phép tháng/ngày 1 chữ số, dấu / hoặc .). Trả về null nếu sai. */
export function normDate(s: string): string | null {
  const m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(s.trim());
  if (!m) return null;
  const y = +m[1], mo = +m[2], d = +m[3];
  if (!isValidDate(y, mo, d)) return null;
  return `${y}-${pad(mo)}-${pad(d)}`;
}

// Ký tự vô hình mà iOS hay chèn quanh số liệu (bidi isolate, zero-width…)
const INVISIBLE = /[\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g;

/** Đơn vị → số phút của 1 đơn vị (Anh, Việt, Đức và vài thứ tiếng khác, giống bản iOS). */
function unitFactor(raw: string): number | null {
  const u = raw.toLowerCase().replace(/^[.\s]+|[.\s]+$/g, '');
  if (['h', 'hr', 'hrs', 'hour', 'hours', 'std', 'stunde', 'stunden', 'giờ', 'g', 't', 'tim', 'timer', 'uur', 'heure', 'heures', 'ore', 'ora', 'horas', 'hora'].includes(u))
    return 60;
  if (['m', 'min', 'mins', 'minute', 'minutes', 'minuten', 'phút', 'p', 'minuti', 'minutos', 'minuto'].includes(u)) return 1;
  if (['s', 'sec', 'secs', 'second', 'seconds', 'sek', 'sekunde', 'sekunden', 'giây', 'seg', 'secondes', 'secondi', 'segundos'].includes(u)) return 1 / 60;
  return null;
}

/** Thời lượng dạng chữ: "1h 47m", "1 Std., 40 Min.", "1 giờ 5 phút", "45 Sek.", "58m". Trả về null nếu không đọc được. */
export function parseDuration(input: string): number | null {
  const s = String(input ?? '').replace(INVISIBLE, '').replace(/[\u00A0\u202F\s]+/g, ' ').trim();
  if (!s) return null;
  const re = /(\d+(?:[.,]\d+)?)\s*([a-zà-ỹ.]+)/giy;
  const sep = /^(?:[\s,;]+|\s*(?:và|and|und|et|e|y)\s+)*/i;
  let i = 0;
  let total = 0;
  let found = false;
  const skip = () => {
    const m = sep.exec(s.slice(i));
    if (m) i += m[0].length;
  };
  skip();
  while (i < s.length) {
    re.lastIndex = i;
    const m = re.exec(s);
    if (!m) return null;
    const f = unitFactor(m[2]);
    if (f === null) return null;
    total += Number(m[1].replace(',', '.')) * f;
    found = true;
    i = re.lastIndex;
    skip();
  }
  return found ? total : null;
}

/** Số phút: 12, 12.5, 1:05, 1:05:30, "1h 47m", "1 giờ 5 phút", "1 Std., 40 Min.", "58m", "30s". */
export function normMinutes(s: string, delim = ','): number | null {
  const raw = s.replace(INVISIBLE, '').trim();
  if (/^\d+:\d{1,2}(:\d{1,2})?$/.test(raw)) {
    const p = raw.split(':').map(Number);
    return p.length === 2 ? p[0] * 60 + p[1] : p[0] * 60 + p[1] + p[2] / 60;
  }
  let t = raw;
  if (delim === ';') t = t.replace(',', '.'); // CSV kiểu Excel tiếng Việt: 12,5
  if (/^\d+(\.\d+)?$/.test(t)) return Number(t);
  return parseDuration(raw);
}

interface RawRow {
  cells: string[];
  line: number;
}

function splitRows(text: string, delim: string): RawRow[] {
  const rows: RawRow[] = [];
  let row: string[] = [];
  let field = '';
  let q = false;
  let line = 1;
  let rowLine = 1;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else q = false;
      } else {
        if (c === '\n') line++;
        field += c;
      }
    } else if (c === '"' && field.trim() === '') {
      field = '';
      q = true;
    } else if (c === delim) {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      rows.push({ cells: row, line: rowLine });
      row = [];
      field = '';
      line++;
      rowLine = line;
    } else field += c;
  }
  if (field !== '' || row.length) {
    row.push(field);
    rows.push({ cells: row, line: rowLine });
  }
  return rows;
}

const HEAD: Record<keyof Row, string[]> = {
  date: ['date', 'ngày', 'ngay', 'day'],
  app: ['app', 'ứng dụng', 'ung dung', 'application', 'name', 'tên'],
  minutes: ['minutes', 'phút', 'phut', 'mins', 'min', 'duration'],
};

export interface ParseError {
  line: number;
  reason: string;
  text: string;
}
export interface ParseResult {
  rows: Row[];
  errors: ParseError[];
  duplicates: number;
  /** Dòng 0 phút: bỏ qua, không lưu (giống bản iOS). */
  zeros: number;
  delimiter: string;
}

/** Đọc CSV date,app,minutes. Có/không có dòng tiêu đề, dấu , ; hoặc tab. Trùng (ngày, app) thì lấy dòng sau. */
export function parseCSV(input: string): ParseResult {
  const text = String(input || '').replace(/^﻿/, '');
  const firstLine = text.split(/\r?\n/).find((l) => l.trim()) || '';
  const delim =
    !firstLine.includes(',') && firstLine.includes(';') ? ';' : !firstLine.includes(',') && firstLine.includes('\t') ? '\t' : ',';
  const raw = splitRows(text, delim).filter((r) => r.cells.some((c) => c.trim() !== ''));
  let col: Record<keyof Row, number> = { date: 0, app: 1, minutes: 2 };
  let start = 0;
  if (raw.length) {
    const h = raw[0].cells.map((c) => c.trim().toLowerCase());
    const found: Partial<Record<keyof Row, number>> = {};
    for (const k of Object.keys(HEAD) as (keyof Row)[]) {
      const i = h.findIndex((x) => HEAD[k].includes(x));
      if (i >= 0) found[k] = i;
    }
    if (Object.keys(found).length === 3) {
      col = found as Record<keyof Row, number>;
      start = 1;
    } else if (!normDate(raw[0].cells[0] || '') && h.length >= 3) start = 1; // tiêu đề lạ: bỏ qua
  }
  const map = new Map<string, Row>();
  const errors: ParseError[] = [];
  let duplicates = 0;
  let zeros = 0;
  const need = Math.max(col.date, col.app, col.minutes) + 1;
  for (let i = start; i < raw.length; i++) {
    const { cells, line } = raw[i];
    const text = cells.join(delim);
    if (cells.length < need) {
      errors.push({ line, reason: tr('missing columns', 'thiếu cột', 'Spalten fehlen'), text });
      continue;
    }
    const date = normDate(cells[col.date]);
    const app = cleanApp(cells[col.app]);
    const minutes = normMinutes(cells[col.minutes], delim);
    if (!date) errors.push({ line, reason: tr('invalid date', 'ngày không hợp lệ', 'ungültiges Datum'), text });
    else if (!app) errors.push({ line, reason: tr('missing app name', 'thiếu tên app', 'App-Name fehlt'), text });
    else if (minutes === null || !isFinite(minutes)) errors.push({ line, reason: tr('invalid minutes', 'số phút không hợp lệ', 'ungültige Minuten'), text });
    else if (!(minutes > 0)) zeros++;
    else {
      const key = date + '\u0000' + app;
      if (map.has(key)) duplicates++;
      map.set(key, { date, app, minutes: Math.round(minutes * 100) / 100 });
    }
  }
  return { rows: [...map.values()], errors, duplicates, zeros, delimiter: delim };
}

export function toCSV(rows: Row[]): string {
  const q = (s: string) => (/[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  const sorted = [...rows].sort((a, b) =>
    a.date < b.date ? -1 : a.date > b.date ? 1 : b.minutes - a.minutes || a.app.localeCompare(b.app),
  );
  return 'date,app,minutes\n' + sorted.map((r) => `${r.date},${q(r.app)},${r.minutes}`).join('\n') + '\n';
}

/** Giải mã phần sau #csv= : Base64 thường hoặc URL-safe, có thể bị URL-encode hoặc chèn xuống dòng. */
export function decodeBase64Payload(p: string): string {
  let s = p;
  if (/%[0-9A-Fa-f]{2}/.test(s)) {
    try {
      s = decodeURIComponent(s);
    } catch {
      /* giữ nguyên */
    }
  }
  s = s.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  const bin = atob(s);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder('utf-8').decode(bytes);
}

/** Chuẩn hoá tên app. Shortcuts có thể trả về "Facebook (1h 40m)": bỏ phần thời lượng trong ngoặc ở cuối. */
export function cleanApp(name: string): string {
  let s = String(name ?? '').replace(INVISIBLE, '').replace(/\s+/g, ' ').trim();
  const m = s.match(/^(.*?)\s*\(([^()]*)\)$/);
  if (m && m[1] && parseDuration(m[2]) !== null) s = m[1].trim();
  return s;
}
