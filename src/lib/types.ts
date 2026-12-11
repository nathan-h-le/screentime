/** Một dòng dữ liệu: số phút dùng một app trong một ngày. Khoá duy nhất là (date, app). */
export interface Row {
  date: string; // YYYY-MM-DD
  app: string;
  minutes: number;
}

export type Range = '7' | '14' | '28' | 'all';
