# ScreenTime — bối cảnh dự án

File này để Claude (và chủ dự án) nắm lại bối cảnh khi quay lại cải tiến app. Cập nhật khi có quyết định mới.

## App là gì

PWA lưu lâu dài lịch sử thời gian dùng từng app trên iPhone và vẽ biểu đồ. iPhone chỉ giữ khoảng 4 tuần Screen Time, app này giữ lại lâu hơn và cho xuất CSV để phân tích bằng Python/Excel.

- Bản đang chạy: https://nathan-h-le.github.io/screentime/ (GitHub Pages, deploy bằng GitHub Actions khi push `main`)
- Mã nguồn: https://github.com/nathan-h-le/screentime
- Làm theo kiến trúc và phong cách của repo `point-habit` của cùng chủ dự án.
- Bản iOS (repo private `nathan-h-le/screentime-ios`) là bản chính từ 2026-12-12. Web giữ cùng tính năng và quy ước tính khi hợp lý (mục tiêu theo app, nhận xét, 3 ngôn ngữ, danh sách bundle ID cho icon), nhưng không chép mã Swift.

## Nguồn dữ liệu

App **không tự đo** thời gian. Shortcut trên iPhone dùng action Screen Time có sẵn của Apple (lấy hoạt động app theo ngày, lặp 28 ngày giống cách app finit làm), chuyển thành CSV `date,app,minutes` rồi đưa vào app (chọn file, dán, hoặc mở `#csv=<base64>`).

Chưa kiểm chứng (tính đến 2026-12-11): action đó có cho đọc tên app/thời lượng dưới dạng chữ không; automation hằng ngày có cần chạm xác nhận không; mở `#csv=` từ Shortcut sẽ vào Safari hay app trên Màn hình chính (trên iOS hai nơi này có kho dữ liệu riêng, nên khi chưa bật Firebase thì dữ liệu có thể vào nhầm kho).

## Công nghệ

- Vite 8 + React 19 + TypeScript 7, CSS thuần (`src/styles.css`), không thư viện UI/router/chart.
- `vite-plugin-pwa` (autoUpdate). `base` = `/screentime/` cho GitHub Pages; đặt biến `BASE=/` nếu host ở tên miền riêng.
- Font `@fontsource`: Baloo 2 (tiêu đề, số), Be Vietnam Pro (chữ). Màu oklch pastel, `--hue` cố định 255 (xanh dương).
- **Giao diện theo bản iOS (2026-12-20):** `src/ios.css` nạp sau `styles.css` và chỉ ghi đè: màu lấy từ `Palette` trong `Theme.swift` của bản iOS, font hệ thống (SF Pro, số dùng `ui-rounded`), thẻ nền đặc bo 24, segmented control và tab bar kính mờ kiểu Liquid Glass, tiêu đề lớn ở mọi tab, thẻ tổng nền trắng như iOS. Baloo 2 / Be Vietnam Pro chỉ còn là font dự phòng. Bỏ dòng `import './ios.css'` trong `main.tsx` là về giao diện cũ.
- Firebase JS SDK 13 (Auth Email/Password + Firestore), tùy chọn.

## Lưu dữ liệu

- **Trên máy:** IndexedDB `screentime`, store `usage`, keyPath `[date, app]`. Đây là tên của bản v1 (HTML thuần), **đừng đổi** kẻo mất dữ liệu đã nhập. Lưu ý mọi repo GitHub Pages của `nathan-h-le` dùng chung origin `nathan-h-le.github.io`, nên khoá `localStorage` đều có tiền tố `st.`.
- **Firebase (khi có biến `VITE_FIREBASE_*`):** `users/{uid}/days/{YYYY-MM-DD}` = `{ date, apps: { [tên app]: phút }, updatedAt }`, ghi `merge: true`. Mỗi ngày một document nên nhập 28 ngày chỉ tốn khoảng 28 lượt ghi. Lần đăng nhập đầu, dữ liệu trên máy được đẩy lên (cờ `st.synced.<uid>`). Khi đã đăng nhập, mỗi lần nhập vẫn ghi thêm một bản vào IndexedDB.
- Cấu hình Firebase mặc định (project `point-habit-71d3f`, dùng chung với Point Habit) nằm thẳng trong `src/lib/firebase.ts` vì đây là cấu hình web công khai; proxy của Claude không cho đặt biến Actions. `VITE_FIREBASE_API_KEY=off` để tắt đồng bộ khi build/test.
- Chọn "Dùng trên máy này" thì chạy chế độ lưu trên máy.
- **Cài đặt (2026-12-12):** mục tiêu theo app và mục tiêu tổng mỗi ngày lưu ở `localStorage` (`st.goals`, `st.dailyGoal`); khi đăng nhập thì đồng bộ `users/{uid}/meta/settings` = `{ goals, dailyGoal, updatedAt }` (tài khoản thắng; nếu tài khoản chưa có thì đẩy bản trên máy lên).
- **Shortcut gửi thẳng (2026-12-12):** Shortcut đổi refresh token (tab Dữ liệu → "Sao chép mã kết nối") lấy id_token qua `securetoken.googleapis.com/v1/token`, rồi PATCH Firestore REST `users/{uid}/inbox/shortcut` = `{ csv, at }`. App nghe document này, mỗi `at` chỉ nạp một lần (khoá `st.inbox.<uid>`), ghi vào IndexedDB và `days`. Thu hồi mã = đổi mật khẩu.

## Quy ước tính

- Trung bình/ngày = tổng phút ÷ **số ngày có dữ liệu** trong khoảng (không chia cho ngày trống). Script Python cũng dùng quy ước này.
- "So với kỳ trước" so trung bình/ngày với khoảng liền trước cùng độ dài.
- Khoảng 7/28/90 ngày (tab Ứng dụng) kết thúc ở hôm nay (hoặc ngày dữ liệu mới nhất nếu muộn hơn). Tab Mục tiêu kết thúc ở ngày có dữ liệu mới nhất.
- Dòng 0 phút không lưu (bỏ qua khi đọc CSV) và không tính là ngày có dữ liệu.
- Mục tiêu theo app: `limit` (app xấu, dùng ≤ ngưỡng là đạt, không mở cũng đạt) và `target` (app tốt, dùng ≥ ngưỡng là đạt). Ngày không có dữ liệu không tính.

## Cấu trúc mã

| File | Vai trò |
| --- | --- |
| `src/lib/csv.ts` | `parseCSV`, `toCSV`, `decodeBase64Payload`, `parseDuration` (đọc "1h 40m", "1 Std., 40 Min.", "1 giờ 5 phút") |
| `src/lib/i18n.ts` | Ngôn ngữ: Anh (mặc định), Việt, Đức. `tr('English', 'Tiếng Việt', 'Deutsch')` viết ngay tại chỗ dùng. Theo ngôn ngữ máy hoặc chọn ở tab Dữ liệu (`st.lang`, đổi thì tải lại trang) |
| `src/lib/dataset.ts` | Chỉ mục dữ liệu theo ngày (`indexRows`), trung bình theo thứ, chuỗi ngày trong mục tiêu |
| `src/lib/goals.ts` | Mục tiêu theo app: `report` (tỉ lệ đạt, chuỗi), `dailyScores`, `perfectStreak`, `suggestions` |
| `src/lib/insights.ts` | Thẻ "Điểm đáng chú ý" ở Tổng quan |
| `src/lib/appCatalog.ts` | 506 tên app → bundle ID (lấy từ bản iOS), để tra icon chính xác |
| `src/lib/local.ts` | IndexedDB |
| `src/lib/store.tsx` | Trạng thái app, đăng nhập, đồng bộ Firestore |
| `src/lib/stats.ts` | `summarize`: tổng theo ngày, top app, trung bình, kỳ trước |
| `src/lib/sample.ts` | Dữ liệu mẫu (chỉ hiển thị khi chưa có dữ liệu, có banner) |
| `src/lib/icons.ts`, `src/components/AppIcon.tsx` | Icon cạnh tên app, theo kiểu màn Screen Time: trang web → vòng tròn xám chữ cái đầu; app hệ thống không có trên App Store → SVG vẽ lại (`src/lib/sysIcons.ts`); app Apple có trên App Store → iTunes lookup theo bundle ID; app có trong `appCatalog.ts` → iTunes lookup theo bundle ID; app khác → iTunes Search API (JSONP, App Store Đức), lưu `st.icon3.<tên>`; tắt được ở tab Dữ liệu (`st.iconsOff`); không thấy → chữ cái đầu |
| `src/lib/alias.ts` | Tên hiển thị ngắn (`aliasOf`, `useAlias`): mặc định cho web app của chủ dự án (nathan-h-le.github.io → ScreenTime, point-habit-71d3f.web.app → Point Habit…), người dùng tự đổi ở tab Dữ liệu, lưu `st.alias`. Chỉ đổi chữ hiển thị; dữ liệu và CSV giữ tên gốc |
| `src/lib/period.ts` | Ngày/Tuần (bắt đầu thứ hai)/Tháng: `spanOf`, `shift`, `statsOf`, `colorMap` (8 app dùng nhiều nhất từ trước tới nay giữ màu cố định `--c1…--c8`, còn lại `--c0` "Khác") |
| `src/components/Viz.tsx` | `Donut` (tỉ lệ %), `ShareList` (giờ + %), `StackBars` (cột chồng theo app), `MonthHeat` (lịch nhiệt), `WeekdayBars`, `AwakeWaffle` |
| `src/components/Charts.tsx` | `DailyBars`, `TopList`, `TrendLine` (SVG vẽ tay, dùng ở tab Ứng dụng) |
| `src/screens/` | `Overview` (Tổng quan: Ngày/Tuần/Tháng, chọn ngày bằng ô lịch, mặc định ngày có dữ liệu mới nhất, vòng mục tiêu ngày, nhận xét), `Apps` (Ứng dụng: danh sách + tìm kiếm + đường nhỏ, chạm vào để xem chi tiết app), `Goals` (Mục tiêu), `Data` (Dữ liệu: nhập/xuất, mục tiêu ngày, đổi tên, ngôn ngữ, icon), `Auth` |

## Lệnh

```bash
npm run dev      # chạy thử
npm run build    # tsc --noEmit rồi vite build → dist/
npm run icons    # tạo lại icon từ public/favicon.svg
```

## Cách làm việc

- Chủ dự án giao tiếp bằng tiếng Việt. Từ 2026-12-12 app có 3 ngôn ngữ như bản iOS (Nathan chọn): tiếng Anh mặc định, tiếng Việt có đầy đủ dấu, tiếng Đức. Thêm chữ mới thì viết đủ cả 3 bản bằng `tr(...)`.
- Không xóa file. Ghi rõ đâu là fact, đâu là giả định.
- Kiểm tra giao diện ở khổ iPhone, cả sáng và tối. `window.ST` có sẵn `parseCSV`, `toCSV`, `decodeBase64Payload`, `getAll` để test.
- Commit dùng tác giả `Nathan Le <nathan-h-le@users.noreply.github.com>`.
- Tài liệu kèm theo (hướng dẫn Shortcut, script Python, test) nằm ở thư mục dự án của Claude, không ở repo này.
