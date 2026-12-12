// Tìm icon cho tên app/trang web. Không có máy chủ riêng nên:
// Mục tiêu: giống màn Screen Time của iPhone.
// - Trang web (tên dạng "claude.ai"): vòng tròn xám có chữ cái đầu, như iOS.
// - App hệ thống không có trên App Store (Phone, Camera, Settings...): SVG vẽ lại trong sysIcons.ts.
// - App của Apple có trên App Store (Weather, Shortcuts...): tra iTunes theo bundle ID.
// - App khác: tra iTunes Search API (JSONP, không cần CORS), lưu kết quả vào localStorage
//   khoá `st.icon.<tên>` để mỗi tên chỉ tra một lần. Không tìm thấy thì hiện chữ cái đầu.

import { APP_CATALOG } from './appCatalog';
import { APPLE_BUNDLE, SYSTEM_SVG } from './sysIcons';

export type IconInfo = { kind: 'img'; src: string } | { kind: 'site' } | { kind: 'letter' };

const DOMAIN = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i;
// v3 (2026-12-12): thêm danh sách tên → bundle ID của bản iOS (appCatalog.ts), tra lại để lấy đúng icon.
const KEY = 'st.icon3.';
/** Người dùng có thể tắt việc gửi tên app tới App Store (tab Dữ liệu), khi đó chỉ hiện chữ cái đầu. */
const OFF_KEY = 'st.iconsOff';
export function iconsEnabled(): boolean {
  try {
    return localStorage.getItem(OFF_KEY) !== '1';
  } catch {
    return true;
  }
}
export function setIconsEnabled(on: boolean) {
  try {
    if (on) localStorage.removeItem(OFF_KEY);
    else localStorage.setItem(OFF_KEY, '1');
  } catch {
    /* bỏ qua */
  }
}
const RETRY_MISS_MS = 7 * 24 * 3600 * 1000;

export function iconNow(name: string): IconInfo | null {
  if (SYSTEM_SVG[name]) return { kind: 'img', src: SYSTEM_SVG[name] };
  if (DOMAIN.test(name)) return { kind: 'site' };
  if (!iconsEnabled()) return { kind: 'letter' };
  const c = readCache(name);
  if (c === undefined) return null; // cần tra
  return c ? { kind: 'img', src: c } : { kind: 'letter' };
}

function readCache(name: string): string | undefined {
  try {
    const raw = localStorage.getItem(KEY + name);
    if (raw == null) return undefined;
    const v = JSON.parse(raw) as { u: string; t: number };
    if (!v.u && Date.now() - v.t > RETRY_MISS_MS) return undefined;
    return v.u;
  } catch {
    return undefined;
  }
}
function writeCache(name: string, u: string) {
  try {
    localStorage.setItem(KEY + name, JSON.stringify({ u, t: Date.now() }));
  } catch {
    /* đầy bộ nhớ thì thôi */
  }
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** Ảnh 100px hơi mờ trên màn Retina, xin bản 128px. */
const big = (u?: string) => (u ? u.replace(/\/100x100bb\./, '/128x128bb.') : '');

type Hit = { trackName: string; artworkUrl100?: string; artworkUrl512?: string };

/** Chọn kết quả có tên bắt đầu bằng đúng tên app (theo ranh giới từ). */
export function pickHit(name: string, results: Hit[]): string {
  const n = norm(name);
  if (!n) return '';
  const ok = (t: string) => {
    const m = norm(t);
    return m === n || m.startsWith(n + ' ');
  };
  // Tên trên App Store hay có thêm hãng ở đầu: "Google Chrome", "Microsoft OneDrive".
  const word = (t: string) => {
    const m = ` ${norm(t)} `;
    return m.includes(` ${n} `);
  };
  const hit =
    results.find((r) => norm(r.trackName) === n) ?? results.find((r) => ok(r.trackName)) ?? results.find((r) => word(r.trackName));
  return big(hit?.artworkUrl100);
}

let seq = 0;
function jsonp(url: string, ms = 8000): Promise<{ results: Hit[] }> {
  return new Promise((resolve, reject) => {
    const cb = `__stIcon${Date.now()}_${seq++}`;
    const s = document.createElement('script');
    const w = window as unknown as Record<string, unknown>;
    const done = () => {
      clearTimeout(timer);
      delete w[cb];
      s.remove();
    };
    const timer = setTimeout(() => {
      done();
      reject(new Error('timeout'));
    }, ms);
    w[cb] = (data: { results: Hit[] }) => {
      done();
      resolve(data);
    };
    s.onerror = () => {
      done();
      reject(new Error('network'));
    };
    s.src = `${url}&callback=${cb}`;
    document.head.appendChild(s);
  });
}

// Hàng đợi: Apple giới hạn khoảng 20 lượt/phút, nên tra lần lượt, cách nhau một chút.
const pending = new Map<string, Promise<IconInfo>>();
let chain: Promise<unknown> = Promise.resolve();
const GAP_MS = 400;
// Chủ dự án ở Đức: nhiều app chỉ có trên App Store Đức (Kaufland, Mein dm, Trade Republic).
const COUNTRY = 'de';

export function lookupIcon(name: string): Promise<IconInfo> {
  const now = iconNow(name);
  if (now) return Promise.resolve(now);
  const p0 = pending.get(name);
  if (p0) return p0;
  const p = (chain = chain.then(async (): Promise<IconInfo> => {
    try {
      const bundle = APPLE_BUNDLE[name] ?? APP_CATALOG[name];
      let u = '';
      if (bundle) {
        const data = await jsonp(`https://itunes.apple.com/lookup?bundleId=${encodeURIComponent(bundle)}&country=${COUNTRY}`);
        u = big(data.results?.[0]?.artworkUrl100);
      }
      if (!u) {
        const q = encodeURIComponent(name);
        const data = await jsonp(`https://itunes.apple.com/search?term=${q}&entity=software&country=${COUNTRY}&limit=10`);
        u = pickHit(name, data.results ?? []);
      }
      writeCache(name, u);
      await new Promise((r) => setTimeout(r, GAP_MS));
      return u ? { kind: 'img', src: u } : { kind: 'letter' };
    } catch {
      return { kind: 'letter' }; // lỗi mạng: không lưu, lần sau thử lại
    }
  })) as Promise<IconInfo>;
  pending.set(name, p);
  p.finally(() => pending.delete(name));
  return p;
}

/** Màu nền ổn định cho chữ cái đầu. */
export function hueOf(name: string): number {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return h;
}
