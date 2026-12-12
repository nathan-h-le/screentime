// Icon vẽ lại (SVG đơn giản) cho các app hệ thống của iPhone không có trên App Store,
// nên không tra được qua iTunes. Góc bo do CSS (.app-icon) lo.

const svg = (body: string) =>
  'data:image/svg+xml,' +
  encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60">${body}</svg>`);

const grad = (id: string, a: string, b: string) =>
  `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>`;

const PHONE = svg(
  grad('g', '#6af58a', '#1fc83f') +
    '<rect width="60" height="60" fill="url(#g)"/>' +
    '<path fill="#fff" d="M19.5 13.5c1.6-.9 3.4-.3 4.3 1.3l2.6 5c.8 1.5.4 3.1-.8 4.1l-2.3 1.9c1.5 4.1 4.9 7.6 9 9.1l1.9-2.3c1-1.2 2.7-1.6 4.1-.8l5 2.6c1.6.9 2.2 2.8 1.3 4.3l-1.4 2.4c-1.1 1.8-3.2 2.7-5.3 2.3-11.4-2.2-18.8-9.6-21-21-.4-2.1.5-4.2 2.3-5.3z"/>'
);

const CAMERA = svg(
  grad('g', '#f2f2f4', '#b9b9be') +
    '<rect width="60" height="60" fill="url(#g)"/>' +
    '<rect x="9" y="17" width="42" height="28" rx="6" fill="#2b2b30"/>' +
    '<circle cx="30" cy="31" r="10.5" fill="#d9d9de"/><circle cx="30" cy="31" r="8" fill="#1a1a2e"/>' +
    '<circle cx="30" cy="31" r="4.5" fill="#3b3f8f"/><circle cx="27.5" cy="28.5" r="1.6" fill="#cfd3ff"/>' +
    '<circle cx="44" cy="22" r="1.6" fill="#ffd60a"/>'
);

const petals = ['#fdb827', '#f98b2b', '#f2545b', '#c86dd7', '#8e7cf0', '#4ea7f2', '#3cc8a4', '#9ad14b']
  .map(
    (c, i) =>
      `<ellipse cx="30" cy="19" rx="5.6" ry="10" fill="${c}" opacity=".85" style="mix-blend-mode:multiply" transform="rotate(${i * 45} 30 30)"/>`
  )
  .join('');
const PHOTOS = svg('<rect width="60" height="60" fill="#fff"/>' + petals);

const SETTINGS = svg(
  grad('g', '#c7c7cc', '#8e8e93') +
    '<rect width="60" height="60" fill="url(#g)"/>' +
    '<circle cx="30" cy="30" r="17" fill="none" stroke="#4a4a4f" stroke-width="7" stroke-dasharray="3.4 3.27"/>' +
    '<circle cx="30" cy="30" r="14" fill="#e5e5ea" stroke="#4a4a4f" stroke-width="2"/>' +
    '<circle cx="30" cy="30" r="9" fill="none" stroke="#6e6e73" stroke-width="2.4"/>' +
    '<path d="M30 21v18M22.2 34.5 37.8 25.5M22.2 25.5l15.6 9" stroke="#6e6e73" stroke-width="2.2"/>' +
    '<circle cx="30" cy="30" r="3" fill="#4a4a4f"/>'
);

const WALLET = svg(
  '<rect width="60" height="60" fill="#111"/>' +
    '<rect x="11" y="13" width="38" height="26" rx="4" fill="#2f8fff"/>' +
    '<rect x="11" y="18" width="38" height="26" rx="4" fill="#ffb800"/>' +
    '<rect x="11" y="23" width="38" height="26" rx="4" fill="#2ccf62"/>' +
    '<rect x="11" y="28" width="38" height="26" rx="4" fill="#ff5a4f"/>' +
    '<path d="M9 33h13c2 4 5 6 8 6s6-2 8-6h13v14a5 5 0 0 1-5 5H14a5 5 0 0 1-5-5z" fill="#d8cbbb"/>'
);

const MESSAGES = svg(
  grad('g', '#6af58a', '#1fc83f') +
    '<rect width="60" height="60" fill="url(#g)"/>' +
    '<ellipse cx="30" cy="28" rx="19" ry="15" fill="#fff"/>' +
    '<path d="M15 37c-.5 4-2.5 6.5-4.5 8 5 .3 9-1.5 11.5-4z" fill="#fff"/>'
);

const SAFARI = svg(
  '<rect width="60" height="60" fill="#fff"/>' +
    grad('b', '#1ac8ff', '#1166ee') +
    '<circle cx="30" cy="30" r="22" fill="url(#b)"/>' +
    '<circle cx="30" cy="30" r="19" fill="none" stroke="#fff" stroke-width="1.2" stroke-dasharray="1 2.3" opacity=".8"/>' +
    '<path d="M42 18 32.2 32.2 18 42l9.8-14.2z" fill="#fff"/><path d="M42 18 32.2 32.2 27.8 27.8z" fill="#ff3b30"/>'
);

const APPSTORE = svg(
  grad('g', '#1ec4ff', '#1a6dff') +
    '<rect width="60" height="60" fill="url(#g)"/>' +
    '<path d="M24.5 16.5 37 38.5M35.5 16.5 23 38.5M16 32h28M38.5 41l2.5 4.5M21.5 41 19 45.5" stroke="#fff" stroke-width="4" stroke-linecap="round"/>'
);

// iOS hiện icon "khung lưới" trống cho dịch vụ hệ thống không có icon riêng.
const PLACEHOLDER = svg(
  '<rect width="60" height="60" fill="#fafafa"/>' +
    '<g fill="none" stroke="#c9c9ce" stroke-width=".9">' +
    '<path d="M0 6h60M0 54h60M6 0v60M54 0v60M0 0l60 60M60 0 0 60M30 0v60M0 30h60"/>' +
    '<circle cx="30" cy="30" r="12"/><circle cx="30" cy="30" r="20"/><rect x="12" y="12" width="36" height="36" rx="6"/></g>'
);

export const SYSTEM_SVG: Record<string, string> = {
  Phone: PHONE,
  InCallService: PHONE,
  Camera: CAMERA,
  Photos: PHOTOS,
  Screenshots: PHOTOS,
  Settings: SETTINGS,
  Wallet: WALLET,
  Messages: MESSAGES,
  Chat: MESSAGES,
  Safari: SAFARI,
  Web: SAFARI,
  'App Store': APPSTORE,
  ServicesPaymentAngel: PLACEHOLDER,
  'User Authentication': PLACEHOLDER,
  WebSheet: PLACEHOLDER,
};

// App có trên App Store tra thẳng theo bundle ID cho chắc (tìm theo tên dễ ra app khác).
export const APPLE_BUNDLE: Record<string, string> = {
  Weather: 'com.apple.weather',
  Clock: 'com.apple.mobiletimer',
  Shortcuts: 'com.apple.shortcuts',
  Mail: 'com.apple.mobilemail',
  Notes: 'com.apple.mobilenotes',
  Maps: 'com.apple.Maps',
  Calendar: 'com.apple.mobilecal',
  Calculator: 'com.apple.calculator',
  Reminders: 'com.apple.reminders',
  Music: 'com.apple.Music',
  Files: 'com.apple.DocumentsApp',
  FaceTime: 'com.apple.facetime',
  Podcasts: 'com.apple.podcasts',
  Books: 'com.apple.iBooks',
  Translate: 'com.apple.Translate',
  'Find My': 'com.apple.findmy',
  Home: 'com.apple.Home',
  Contacts: 'com.apple.MobileAddressBook',
  Freeform: 'com.apple.freeform',
  Stocks: 'com.apple.stocks',
  'Voice Memos': 'com.apple.VoiceMemos',
  'Apple Store': 'com.apple.store.Jolly',
  TV: 'com.apple.tv',
  Fitness: 'com.apple.Fitness',
  Tips: 'com.apple.tips',
  // Không phải của Apple nhưng tên hiển thị khác tên trên App Store.
  Chrome: 'com.google.chrome.ios',
};
