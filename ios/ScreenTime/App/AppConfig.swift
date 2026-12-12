import Foundation

/// Các giá trị chủ app cần điền trước khi phát hành.
enum AppConfig {
    /// Link iCloud của shortcut "Ghi Screen Time hôm qua" (Phím tắt → giữ shortcut → Chia sẻ → Sao chép liên kết iCloud).
    /// Để nil thì app chỉ hiện câu lệnh AI và hướng dẫn tay.
    static let dailyShortcutURL: URL? = nil
    /// Link iCloud của shortcut "Nhập 28 ngày Screen Time".
    static let historyShortcutURL: URL? = nil

    /// Tên shortcut giữ nguyên tiếng Anh ở mọi ngôn ngữ, để link iCloud, câu lệnh AI và nút "Chạy thử" khớp nhau.
    static let dailyShortcutName = "Log Screen Time"
    static let historyShortcutName = "Import 28 days of Screen Time"

    /// Câu lệnh dán vào ô mô tả AI khi bấm + trong tab Tự động hoá (iOS 26). Viết tiếng Anh vì AI hiểu ổn định nhất.
    static var automationPrompt: String {
        """
        Every day at 9:00, run the shortcut "\(dailyShortcutName)". Run immediately without asking for confirmation and without notifying me. Do not add any other actions.
        """
    }

    /// Câu lệnh để AI của Phím tắt tự dựng shortcut hằng ngày. Tên action lấy theo ngôn ngữ máy.
    static var dailyShortcutPrompt: String {
        """
        Create a shortcut named "\(dailyShortcutName)": get app and website activity for yesterday, then pass the result to the ScreenTime action "\(saveAction)" with the date set to yesterday. Do not add variables, repeat loops, text, or show result actions.
        """
    }

    /// Câu lệnh để AI dựng shortcut nhập lịch sử 28 ngày.
    static var historyShortcutPrompt: String {
        """
        Create a shortcut named "\(historyShortcutName)": repeat 28 times; in each repeat, compute the date that is (repeat index) days before today, get app and website activity for that date, then pass the result to the ScreenTime action "\(saveAction)" with that date. Do not add show result actions.
        """
    }

    private static var saveAction: String { L("Save to ScreenTime") }

    static let shortcutsAppURL = URL(string: "shortcuts://")!

    static func runShortcutURL(_ name: String) -> URL? {
        var c = URLComponents()
        c.scheme = "shortcuts"
        c.host = "run-shortcut"
        c.queryItems = [URLQueryItem(name: "name", value: name)]
        return c.url
    }
}
