import Foundation

/// Chọn icon cho tên app/trang web, giống màn Screen Time của iPhone (cùng logic với bản web, src/lib/icons.ts).
/// - Trang web ("claude.ai"): vòng tròn xám chữ cái đầu.
/// - App hệ thống không có trên App Store (Phone, Camera…): biểu tượng SF Symbol vẽ sẵn.
/// - App Apple có trên App Store: tra iTunes theo bundle ID.
/// - App khác: iTunes Search API, chọn kết quả khớp tên.
nonisolated enum IconMatch {
    static func isDomain(_ name: String) -> Bool {
        let parts = name.split(separator: ".", omittingEmptySubsequences: false)
        guard parts.count >= 2, !name.contains(" ") else { return false }
        return parts.allSatisfy { p in !p.isEmpty && p.allSatisfy { $0.isASCII && ($0.isLetter || $0.isNumber || $0 == "-") } }
    }

    /// chữ thường, bỏ dấu, ký tự khác chữ/số thành dấu cách.
    static func norm(_ s: String) -> String {
        let folded = s.folding(options: [.diacriticInsensitive, .caseInsensitive], locale: Locale(identifier: "en_US_POSIX")).lowercased()
        var out = ""
        var space = false
        for ch in folded {
            if ch.isASCII && (ch.isLetter || ch.isNumber) {
                out.append(ch)
                space = false
            } else if !space && !out.isEmpty {
                out.append(" ")
                space = true
            }
        }
        return out.trimmingCharacters(in: .whitespaces)
    }

    /// Ảnh 100px mờ trên màn Retina, xin bản 256px.
    static func bigger(_ url: String?) -> String? {
        guard let url, !url.isEmpty else { return nil }
        return url.replacingOccurrences(of: "/100x100bb.", with: "/256x256bb.")
    }

    /// Ưu tiên: trùng tên → tên bắt đầu bằng tên app → tên chứa đủ từ (vd "Google Chrome").
    static func pick(_ name: String, _ results: [(name: String, artwork: String?)]) -> String? {
        let n = norm(name)
        guard !n.isEmpty else { return nil }
        let exact = results.first { norm($0.name) == n }
        let prefix = results.first { norm($0.name).hasPrefix(n + " ") }
        let word = results.first { (" " + norm($0.name) + " ").contains(" " + n + " ") }
        return bigger((exact ?? prefix ?? word)?.artwork)
    }

    /// App Apple (và vài app có tên hiển thị khác tên trên App Store) tra thẳng theo bundle ID cho chắc.
    static let bundles: [String: String] = [
        "Weather": "com.apple.weather", "Clock": "com.apple.mobiletimer", "Shortcuts": "com.apple.shortcuts",
        "Mail": "com.apple.mobilemail", "Notes": "com.apple.mobilenotes", "Maps": "com.apple.Maps",
        "Calendar": "com.apple.mobilecal", "Calculator": "com.apple.calculator", "Reminders": "com.apple.reminders",
        "Music": "com.apple.Music", "Files": "com.apple.DocumentsApp", "FaceTime": "com.apple.facetime",
        "Podcasts": "com.apple.podcasts", "Books": "com.apple.iBooks", "Translate": "com.apple.Translate",
        "Find My": "com.apple.findmy", "Home": "com.apple.Home", "Contacts": "com.apple.MobileAddressBook",
        "Freeform": "com.apple.freeform", "Stocks": "com.apple.stocks", "Voice Memos": "com.apple.VoiceMemos",
        "Apple Store": "com.apple.store.Jolly", "TV": "com.apple.tv", "Fitness": "com.apple.Fitness",
        "Tips": "com.apple.tips", "Journal": "com.apple.journal", "Passwords": "com.apple.Passwords",
        "Chrome": "com.google.chrome.ios",
    ]

    /// App hệ thống không có trên App Store: (SF Symbol, màu nền trên, màu nền dưới, màu biểu tượng) dạng hex.
    static let system: [String: (symbol: String, top: UInt32, bottom: UInt32, fg: UInt32)] = [
        "Phone": ("phone.fill", 0x6AF58A, 0x1FC83F, 0xFFFFFF),
        "InCallService": ("phone.fill", 0x6AF58A, 0x1FC83F, 0xFFFFFF),
        "Messages": ("message.fill", 0x6AF58A, 0x1FC83F, 0xFFFFFF),
        "Chat": ("message.fill", 0x6AF58A, 0x1FC83F, 0xFFFFFF),
        "Camera": ("camera.fill", 0xF2F2F4, 0xB9B9BE, 0x2B2B30),
        "Photos": ("camera.macro", 0xFFFFFF, 0xF4F4F6, 0xF2545B),
        "Screenshots": ("camera.viewfinder", 0xFFFFFF, 0xF4F4F6, 0x4EA7F2),
        "Settings": ("gearshape.fill", 0xC7C7CC, 0x8E8E93, 0x48484D),
        "Wallet": ("wallet.pass.fill", 0x2A2A2E, 0x111111, 0xFFB800),
        "Safari": ("safari.fill", 0x1AC8FF, 0x1166EE, 0xFFFFFF),
        "Web": ("safari.fill", 0x1AC8FF, 0x1166EE, 0xFFFFFF),
        "App Store": ("app.badge.fill", 0x1EC4FF, 0x1A6DFF, 0xFFFFFF),
        "Health": ("heart.fill", 0xFFFFFF, 0xF4F4F6, 0xFF2D55),
        "ServicesPaymentAngel": ("square.dashed", 0xFAFAFA, 0xEDEDED, 0x9A9AA0),
        "User Authentication": ("square.dashed", 0xFAFAFA, 0xEDEDED, 0x9A9AA0),
        "WebSheet": ("square.dashed", 0xFAFAFA, 0xEDEDED, 0x9A9AA0),
    ]

    /// Quốc gia App Store: theo vùng của máy (nhiều app chỉ có ở một vài nước).
    static var country: String { (Locale.current.region?.identifier ?? "US").lowercased() }

    static func searchURL(_ name: String) -> URL? {
        var c = URLComponents(string: "https://itunes.apple.com/search")
        c?.queryItems = [
            URLQueryItem(name: "term", value: name), URLQueryItem(name: "entity", value: "software"),
            URLQueryItem(name: "country", value: country), URLQueryItem(name: "limit", value: "10"),
        ]
        return c?.url
    }

    static func lookupURL(bundle: String) -> URL? {
        var c = URLComponents(string: "https://itunes.apple.com/lookup")
        c?.queryItems = [URLQueryItem(name: "bundleId", value: bundle), URLQueryItem(name: "country", value: country)]
        return c?.url
    }
}
