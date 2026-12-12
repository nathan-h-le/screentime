import { parseCSV } from './csv';
import { tr } from './i18n';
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
      text:
        tr(`No valid rows found (${source}).`, `Không đọc được dòng hợp lệ nào (${source}).`, `Keine gültigen Zeilen gefunden (${source}).`) +
        (e0 ? tr(`\nExample: line ${e0.line}: ${e0.reason} → “${e0.text}”`, `\nVí dụ lỗi: dòng ${e0.line}: ${e0.reason} → “${e0.text}”`, `\nBeispiel: Zeile ${e0.line}: ${e0.reason} → „${e0.text}“`) : ''),
    };
  }
  const { added, updated } = await importRows(res.rows);
  const nd = new Set(res.rows.map((r) => r.date)).size;
  const na = new Set(res.rows.map((r) => r.app)).size;
  return {
    ok: true,
    text:
      tr(
        `Imported ${res.rows.length} rows from ${source} (${nd} days, ${na} apps): ${added} new, ${updated} updated.`,
        `Đã nhập ${res.rows.length} dòng từ ${source} (${nd} ngày, ${na} app): ${added} mới, ${updated} ghi đè.`,
        `${res.rows.length} Zeilen aus ${source} importiert (${nd} Tage, ${na} Apps): ${added} neu, ${updated} aktualisiert.`,
      ) +
      (res.zeros ? tr(`\nSkipped ${res.zeros} rows with 0 minutes.`, `\nBỏ qua ${res.zeros} dòng 0 phút.`, `\n${res.zeros} Zeilen mit 0 Minuten übersprungen.`) : '') +
      (res.errors.length
        ? tr(
            `\nSkipped ${res.errors.length} bad rows, e.g. line ${e0!.line}: ${e0!.reason}.`,
            `\nBỏ qua ${res.errors.length} dòng lỗi, ví dụ dòng ${e0!.line}: ${e0!.reason}.`,
            `\n${res.errors.length} fehlerhafte Zeilen übersprungen, z. B. Zeile ${e0!.line}: ${e0!.reason}.`,
          )
        : ''),
  };
}
