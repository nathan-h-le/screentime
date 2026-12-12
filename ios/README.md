# ScreenTime cho iOS (SwiftUI)

Bản app iPhone của ScreenTime. Dữ liệu lấy từ tác vụ Screen Time có sẵn trong app Phím tắt, lưu trên máy bằng SwiftData, vẽ biểu đồ bằng Swift Charts, xuất CSV `date,app,minutes`. Không đăng nhập, không máy chủ.

- Yêu cầu: Xcode 26 trở lên, iPhone chạy iOS 26.
- Mở `ios/ScreenTime.xcodeproj`, chọn Team (tài khoản miễn phí là "Personal Team"), cắm iPhone, bấm Run.
- Ngôn ngữ: tiếng Anh (gốc), tiếng Việt, tiếng Đức. App theo ngôn ngữ của iPhone; đổi riêng ở Cài đặt → ScreenTime → Ngôn ngữ.

## Cấu trúc

| Thư mục | Nội dung |
| --- | --- |
| `ScreenTime/Core/` | Phần lõi chỉ dùng Foundation: đọc mục "Facebook (1h 40m)" (`ActivityParser`), CSV, thống kê (`Dataset`, `Span`, `Insights`), dữ liệu mẫu. `Store.swift` là SwiftData. |
| `ScreenTime/Core/Goals.swift` | Mục tiêu theo app: `limit` (app xấu, dùng ≤ ngưỡng là đạt) và `target` (app tốt, dùng ≥ ngưỡng là đạt); tỉ lệ đạt, chuỗi, điểm ngày. Ngày không có dữ liệu không tính. |
| `ScreenTime/Core/IconMatch.swift`, `Design/AppIcons.swift` | Icon app như màn Screen Time: trang web → vòng tròn xám chữ cái; app hệ thống không có trên App Store → SF Symbol; app có trong `Core/AppCatalog.swift` (506 tên app phổ biến VN/US/DE → bundle ID, không kèm ảnh) → iTunes lookup theo bundle ID; còn lại → iTunes Search API (App Store theo vùng của máy), lưu ảnh trong Caches, mỗi tên tra một lần; tắt được ở tab Dữ liệu. |
| `ScreenTime/Intents/` | Action cho Phím tắt: "Save to ScreenTime" (nhận thẳng kết quả của tác vụ Screen Time), "Import CSV into ScreenTime", "Latest Screen Time summary". |
| `ScreenTime/Views/` | 4 tab Tổng quan / Ứng dụng / Mục tiêu / Dữ liệu, màn cài phím tắt, màn giới thiệu. |
| `ScreenTime/App/AppConfig.swift` | Link iCloud của shortcut dựng sẵn (điền khi có) và câu lệnh AI cho Phím tắt. |
| `ScreenTime/*.xcstrings` | Bản dịch. **Đừng sửa tay**: sửa `tools/translations.py` rồi chạy `python3 ios/tools/l10n.py`. |
| `CoreTests/main.swift` | Test phần lõi, chạy được trên Linux/macOS không cần Xcode. |

## Chạy test phần lõi

```bash
cd ios
swiftc -swift-version 5 $(ls ScreenTime/Core/*.swift | grep -v Store.swift) CoreTests/main.swift -o /tmp/core-tests && /tmp/core-tests
# Không có Swift trên máy: docker run --rm -v $PWD:/w -w /w swift:6.2 bash -c '...'
```

## Quy ước

- Trung bình/ngày = tổng phút ÷ số ngày có dữ liệu (giống bản web và script Python).
- 8 app dùng nhiều nhất từ trước tới nay giữ màu cố định (cùng bảng màu với bản web), còn lại là "Khác".
- Dòng 0 phút (app dùng dưới 30 giây) không được lưu.
- Model SwiftData không dùng `@Attribute(.unique)` và mọi thuộc tính có giá trị mặc định, để sau này bật iCloud (CloudKit) không phải đổi cấu trúc. iCloud cần gói Apple Developer Program trả phí.
- Chuỗi hiển thị viết tiếng Anh; chuỗi tạo trong code dùng `L("...")`, chỉ chèn `String` (số thì định dạng trước) để khoá luôn là `%@`.
