// Tìm icon cho tên app/trang web. Không có máy chủ riêng nên:
// - Trang web (tên dạng "claude.ai"): favicon qua dịch vụ favicon của Google.
// - App iOS của Apple/hệ thống: emoji cố định (không có trên App Store hoặc tên không khớp).
// - App khác: tra iTunes Search API (JSONP, không cần CORS), lưu kết quả vào localStorage
//   khoá `st.icon.<tên>` để mỗi tên chỉ tra một lần. Không tìm thấy thì hiện chữ cái đầu.

export type IconInfo = { kind: 'img'; src: string } | { kind: 'emoji'; text: string } | { kind: 'letter' };

const SYSTEM: Record<string, string> = {
  Web: '🌐',
  Safari: '🧭',
  Settings: '⚙️',
  Phone: '📞',
  InCallService: '📞',
  FaceTime: '📹',
  Camera: '📷',
  Screenshots: '📸',
  Photos: '🖼️',
  Messages: '💬',
  Chat: '💬',
  Wallet: '💳',
  ServicesPaymentAngel: '💳',
  Clock: '⏰',
  Weather: '🌤️',
  Shortcuts: '⚡',
  'App Store': '🛍️',
  'User Authentication': '🔐',
  WebSheet: '🔐',
  Mail: '✉️',
  Notes: '📝',
  Calendar: '📅',
  Maps: '🗺️',
  Music: '🎵',
  Files: '📁',
  Calculator: '🧮',
  Reminders: '☑️',
  Health: '❤️',
  Contacts: '👤',
  'Control Center': '🎛️',
  'Home Screen': '📱',
  'Lock Screen': '🔒',
};

const DOMAIN = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i;
const KEY = 'st.icon.';
const RETRY_MISS_MS = 7 * 24 * 3600 * 1000;

export function iconNow(name: string): IconInfo | null {
  if (SYSTEM[name]) return { kind: 'emoji', text: SYSTEM[name] };
  if (DOMAIN.test(name)) return { kind: 'img', src: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(name)}&sz=64` };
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

type Hit = { trackName: string; artworkUrl100?: string; artworkUrl512?: string };

/** Chọn kết quả có tên bắt đầu bằng đúng tên app (theo ranh giới từ). */
export function pickHit(name: string, results: Hit[]): string {
  const n = norm(name);
  if (!n) return '';
  const ok = (t: string) => {
    const m = norm(t);
    return m === n || m.startsWith(n + ' ');
  };
  const hit = results.find((r) => ok(r.trackName));
  return hit?.artworkUrl100 ?? '';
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
      const q = encodeURIComponent(name);
      const data = await jsonp(`https://itunes.apple.com/search?term=${q}&entity=software&country=${COUNTRY}&limit=8`);
      const u = pickHit(name, data.results ?? []);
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
