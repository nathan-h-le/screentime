# ScreenTime iOS: nhật ký và bối cảnh

Đọc file này trước khi làm tiếp. Ghi lại Nathan đã làm gì, đã quyết định gì, cái gì còn dở. Cập nhật mỗi khi có thay đổi lớn.
(Fact = đã kiểm chứng; Giả định = chưa kiểm chứng.)

## 1. Mục tiêu

- iPhone chỉ giữ khoảng 4 tuần Screen Time. ScreenTime giữ lâu dài, vẽ biểu đồ, cho xuất CSV để phân tích bằng Python/Excel, và giúp người dùng dùng iPhone có chủ đích hơn (mục tiêu cho từng app).
- Kế hoạch: chạy thử bằng tài khoản Apple **miễn phí** (Xcode, ký lại mỗi 7 ngày). Nếu ổn thì mua gói Apple Developer $99/năm và **bán trên App Store**.

## 2. Dòng thời gian

**2026-12-11: bản web (PWA) v1, v2**
- Repo public `nathan-h-le/screentime`, chạy ở https://nathan-h-le.github.io/screentime/. v1 là HTML thuần; v2 làm lại bằng Vite + React + TS theo phong cách repo `point-habit` (Baloo 2 / Be Vietnam Pro, màu pastel, 3 tab Tổng quan / Ứng dụng / Dữ liệu).
- Fact (kiểm chứng trên iPhone của Nathan, iOS 26, máy để tiếng Đức): tác vụ Phím tắt **"Get App & Website Activity"** (đồng hồ cát, của Apple) cho ra từng mục dạng `Facebook (1h 40m)`. Có cả trang web (claude.ai…). App dùng dưới 30 giây ra 0 phút. Convert Duration ra số kiểu Đức "100,045 min".
- Shortcut "Log Screen Time to CSV" và automation 09:00 hằng ngày đã chạy. Lần nhập thật đầu tiên: 81 dòng, 2 ngày (10–11/12).

**2026-12-12 sáng: bản web có Firebase, icon, Tổng quan mới**
- Đồng bộ Firebase (project `point-habit-71d3f`), Shortcut gửi thẳng lên Firestore. Icon app kiểu màn Screen Time. Tổng quan Ngày/Tuần/Tháng.

**2026-12-12 (08:44–11:50): app iOS gốc**
1. Nathan muốn app iOS để thử, nếu ổn thì bán. Yêu cầu "bàn bạc trước, làm sau". Đã thống nhất:
   - Không đăng nhập (App Review 5.1.1(v)), dữ liệu lưu trên máy bằng SwiftData. iCloud/CloudKit để sau khi có gói trả phí (tài khoản miễn phí không bật được iCloud).
   - App **không thể** tự cài shortcut hay automation. Cách ít thao tác nhất: action App Intents nhận thẳng dữ liệu, nút mở link iCloud của shortcut dựng sẵn, và nút **chép câu lệnh AI** dán vào ô mô tả của Phím tắt trong iOS 26 (cần Apple Intelligence).
   - Xuất CSV do người dùng tự bấm là hợp lệ. Nhãn quyền riêng tư dự kiến "Data Not Collected".
2. Làm app: SwiftUI, iOS 26, Swift Charts, 3 tab. Thiết kế pha trộn từ các app đoạt giải (Opal, Tide Guide, Structured, Moonlitt), không sao chép. Liquid Glass cho nút điều hướng.
3. Nathan yêu cầu **3 ngôn ngữ: tiếng Anh (mặc định), tiếng Việt, tiếng Đức**.
4. Nathan yêu cầu **mục tiêu theo app**: app xấu đặt giới hạn (ví dụ Facebook 5 giờ, dùng ít hơn là đạt), app tốt đặt mức tối thiểu (ví dụ Anki 1 giờ, dùng nhiều hơn là đạt), kèm thống kê. Đã thêm tab thứ 4 "Mục tiêu".
5. Nathan yêu cầu **icon thật cho từng app** từ App Store. Đã đồng ý **không đóng gói ảnh icon** (rủi ro nhãn hiệu, mục 5.2), chỉ đóng gói danh sách tên → bundle ID (506 tên, soạn tay). Ảnh tải lúc chạy rồi lưu trên máy.
6. Mã nằm trong PR #1 của repo public `nathan-h-le/screentime` (thư mục `ios/`). Nathan muốn **tách sang repo private riêng `screentime-ios`**. Repo này giữ nguyên lịch sử commit.

## 3. Trạng thái hiện tại

- Fact: build thành công trên Xcode 26.6 (GitHub Actions, Simulator). Test phần lõi đạt. Ảnh chụp Simulator ở 3 ngôn ngữ, sáng/tối, hiện đúng icon.
- **Chưa chạy trên iPhone thật.**
- Giả định chưa kiểm chứng: tác vụ Screen Time truyền sang action "Save to ScreenTime" dưới dạng chữ `Facebook (1h 40m)` (hoặc dạng tiếng Đức "1 Std., 40 Min."). Nếu sai, app báo lỗi kèm mục đầu tiên nhận được.
- Giả định: tên các nút iOS tiếng Việt/Đức trong hướng dẫn (Tự động hoá, Chạy ngay lập tức…) chưa đối chiếu trên máy thật.
- `App/AppConfig.swift`: link iCloud của 2 shortcut (`Log Screen Time`, `Import 28 days of Screen Time`) **chưa có** (đang là `nil`).
- Bundle ID tạm: `io.github.nathan-h-le.screentime`. Nếu Xcode báo trùng thì thêm `.test`. Sau khi phát hành thì không đổi nữa.

## 4. Việc tiếp theo

1. Nathan build lên iPhone (hướng dẫn: `ScreenTime_iOS_v1/ScreenTime_iOS_Guide_v1.md` trong thư mục dự án của Claude).
2. Tạo shortcut 2 bước (Get App & Website Activity → Save to ScreenTime), chạy thử, chọn "Luôn cho phép". Gửi ảnh chụp nếu lỗi.
3. Chia sẻ link iCloud của shortcut, rồi điền vào `AppConfig.swift`.
4. Tạo automation 09:00 hằng ngày.
5. Có thể làm thêm: danh sách app lớn hơn từ bảng xếp hạng App Store. Auto mode đã chặn việc cho CI tải hộ vì itunes.apple.com nằm ngoài giới hạn mạng; cần Nathan đồng ý. Ngoài ra: widget, đồng bộ iCloud (sau gói $99), trang chính sách quyền riêng tư.
6. Trước khi lên App Store: đổi Team sang tài khoản trả phí, chốt bundle ID, viết ghi chú cho reviewer (dữ liệu từ Phím tắt, có dữ liệu mẫu, không cần tài khoản), chuẩn bị ảnh chụp 6.9 inch và mô tả 3 ngôn ngữ.

## 5. Bản đồ mã

| Đường dẫn | Nội dung |
| --- | --- |
| `ScreenTime/Core/ActivityParser.swift` | Đọc `Facebook (1h 40m)`, `1 Std., 40 Min.`, `1 giờ 5 phút`, `1:40`, số phút trơn |
| `ScreenTime/Core/CSV.swift` | CSV `date,app,minutes` (giống bản web) |
| `ScreenTime/Core/Stats.swift` | `Dataset`, `Span` (Ngày/Tuần/Tháng), `Insights` |
| `ScreenTime/Core/Goals.swift` | Mục tiêu theo app: `limit` / `target`, tỉ lệ đạt, chuỗi |
| `ScreenTime/Core/IconMatch.swift`, `AppCatalog.swift`, `Design/AppIcons.swift` | Icon app |
| `ScreenTime/Core/Store.swift` | SwiftData: `UsageRecord`, `AppGoal` |
| `ScreenTime/Intents/Intents.swift` | Action cho Phím tắt: Save to ScreenTime, Import CSV into ScreenTime, Latest Screen Time summary |
| `ScreenTime/Views/` | Overview, Apps (+ chi tiết app), Goals, Data, SetupGuide, Onboarding |
| `tools/translations.py`, `tools/l10n.py` | Bản dịch → `*.xcstrings` |
| `CoreTests/main.swift` | Test phần lõi (không cần Xcode) |

## 6. Cách Nathan làm việc

- Viết tiếng Việt, có đầy đủ dấu. Thích câu trả lời ngắn, làm được ngay. Muốn chỉ ra cả ưu và nhược điểm, và tách rõ fact với giả định.
- Không xoá file. Commit dùng tác giả `Nathan Le <nathan-h-le@users.noreply.github.com>`.
- Máy iPhone để tiếng Đức, ở Đức (App Store vùng DE).
