import { initializeApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';

const env = import.meta.env;
// Cấu hình web của Firebase là thông tin công khai (nằm sẵn trong bundle), không phải bí mật.
// Dùng chung project với Point Habit; dữ liệu ScreenTime nằm ở users/{uid}/days và users/{uid}/inbox.
// Đặt VITE_FIREBASE_* trong .env.local (hoặc VITE_FIREBASE_API_KEY=off) để đổi project hoặc tắt đồng bộ.
const DEFAULT = {
  apiKey: 'AIzaSyCyHpH9l6FnzeamVuZRf7s2GWDuyYLt7zw',
  authDomain: 'point-habit-71d3f.firebaseapp.com',
  projectId: 'point-habit-71d3f',
  storageBucket: 'point-habit-71d3f.firebasestorage.app',
  messagingSenderId: '225852517424',
  appId: '1:225852517424:web:0e81be23a8cafc33a891f5',
};
const off = env.VITE_FIREBASE_API_KEY === 'off';
const config = {
  apiKey: off ? '' : env.VITE_FIREBASE_API_KEY || DEFAULT.apiKey,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || DEFAULT.authDomain,
  projectId: env.VITE_FIREBASE_PROJECT_ID || DEFAULT.projectId,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || DEFAULT.storageBucket,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || DEFAULT.messagingSenderId,
  appId: env.VITE_FIREBASE_APP_ID || DEFAULT.appId,
};

/** Chưa có .env.local thì app chạy ở chế độ lưu trên máy. */
export const configured = Boolean(config.apiKey && config.projectId);

let auth: Auth | null = null;
let db: Firestore | null = null;

if (configured) {
  const app = initializeApp(config);
  auth = getAuth(app);
  db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  });
}

export { auth, db };
