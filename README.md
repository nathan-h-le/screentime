# ScreenTime — lịch sử thời gian dùng iPhone

PWA lưu lâu dài và vẽ biểu đồ thời gian dùng từng app trên iPhone (Vite + React + TypeScript, làm theo cách của Point Habit). Dữ liệu lấy từ Screen Time của Apple qua Shortcuts, nhập vào app dưới dạng CSV `date,app,minutes`.

- Bản đang chạy: https://nathan-h-le.github.io/screentime/
- iPhone: mở link bằng Safari → Chia sẻ → Thêm vào Màn hình chính.

## Chạy thử trên máy

```bash
npm install
npm run dev
```

Chưa có cấu hình Firebase thì app chạy chế độ lưu trên máy (IndexedDB), không cần đăng nhập.

## Bật đồng bộ Firebase (tùy chọn)

1. Dùng project Firebase có sẵn (ví dụ của Point Habit) hoặc tạo mới. Cần **Authentication → Email/Password** và **Firestore**.
2. **Authentication → Settings → Authorized domains** → thêm `nathan-h-le.github.io`.
3. Luật Firestore: dùng `firestore.rules` (mỗi người chỉ đọc/ghi `users/{uid}/…`). Project Point Habit đã có luật này.
4. Trên GitHub: **Settings → Secrets and variables → Actions → Variables**, thêm 6 biến `VITE_FIREBASE_*` như trong `.env.example`.
5. Chạy lại workflow **Deploy GitHub Pages** (tab Actions → Run workflow).

Chạy trên máy thì chép `.env.example` thành `.env.local` và điền các giá trị.

## Đưa lên mạng

Push lên `main` là GitHub Actions tự build và deploy (`.github/workflows/deploy.yml`). Settings → Pages → Source phải là **GitHub Actions**.

## Định dạng CSV

`date,app,minutes`, date là `YYYY-MM-DD`. Cột minutes nhận `107`, `1:47`, `1h 47m`, `1 giờ 47 phút`. Nhập lại cùng (ngày, app) thì ghi đè. Ba cách nhập: chọn file, dán, hoặc mở `https://…/screentime/#csv=<base64>`.
