// Tên hiển thị ngắn cho app/trang web. Chỉ đổi chữ hiện trong app, dữ liệu gốc (và file CSV xuất ra) giữ nguyên tên.
import { useSyncExternalStore } from 'react';

/** Web app của chủ dự án trên màn hình chính: Screen Time ghi theo tên miền. */
export const DEFAULT_ALIAS: Record<string, string> = {
  'nathan-h-le.github.io': 'ScreenTime',
  'point-habit-71d3f.web.app': 'Point Habit',
  'point-time-16151e.web.app': 'Point Time',
};

const KEY = 'st.alias';
let user: Record<string, string> = load();
const subs = new Set<() => void>();

function load(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}');
  } catch {
    return {};
  }
}

export function aliasOf(app: string): string {
  const u = user[app];
  if (u !== undefined) return u || app; // '' = người dùng chọn giữ tên gốc
  return DEFAULT_ALIAS[app] ?? app;
}

export function setAlias(app: string, name: string) {
  const v = name.trim();
  user = { ...user };
  if (v === (DEFAULT_ALIAS[app] ?? '')) delete user[app];
  else user[app] = v === app ? '' : v;
  localStorage.setItem(KEY, JSON.stringify(user));
  subs.forEach((f) => f());
}

/** Danh sách đang được đổi tên (mặc định + của người dùng). */
export function aliasList(): Array<[string, string]> {
  const keys = new Set([...Object.keys(DEFAULT_ALIAS), ...Object.keys(user)]);
  return [...keys].map((k) => [k, aliasOf(k)] as [string, string]).filter(([k, v]) => k !== v);
}

const subscribe = (f: () => void) => {
  subs.add(f);
  return () => subs.delete(f);
};
let ver = 0;
subs.add(() => ver++);
/** Gọi trong component để vẽ lại khi đổi tên. Trả về hàm aliasOf. */
export function useAlias(): (app: string) => string {
  useSyncExternalStore(subscribe, () => ver);
  return aliasOf;
}
