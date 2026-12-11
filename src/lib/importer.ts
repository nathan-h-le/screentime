import { parseCSV } from './csv';
import type { ImportResult } from './store';
import type { Row } from './types';

export interface ImportMessage {
  ok: boolean;
  text: string;
}

/** Đọc CSV rồi ghi vào kho; trả về câu thông báo cho người dùng. */
export async function importText(text: string, source: string, importRows: (r: Row[]) => Promise<ImportResult>): Promise<ImportMessage> {
  const res = parseCSV(text);
  const e0 = res.errors[0];
  if (!res.rows.length) {
    return {
      ok: false,
      text: `Không đọc được dòng hợp lệ nào (${source}).` + (e0 ? `\nVí dụ lỗi: dòng ${e0.line}: ${e0.reason} → “${e0.text}”` : ''),
    };
  }
  const { added, updated } = await importRows(res.rows);
  const nd = new Set(res.rows.map((r) => r.date)).size;
  const na = new Set(res.rows.map((r) => r.app)).size;
  return {
    ok: true,
    text:
      `Đã nhập ${res.rows.length} dòng từ ${source} (${nd} ngày, ${na} app): ${added} mới, ${updated} ghi đè.` +
      (res.errors.length ? `\nBỏ qua ${res.errors.length} dòng lỗi, ví dụ dòng ${e0!.line}: ${e0!.reason}.` : ''),
  };
}
