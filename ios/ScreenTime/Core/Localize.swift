import Foundation

/// Chuỗi hiển thị. Khoá là tiếng Anh (ngôn ngữ gốc), bản dịch tiếng Việt và tiếng Đức nằm trong Localizable.xcstrings.
/// Quy ước: chỉ chèn String vào chuỗi (khoá dùng %@), số thì định dạng trước.
#if canImport(Darwin)
nonisolated func L(_ key: String.LocalizationValue) -> String { String(localized: key) }
#else
nonisolated func L(_ key: String) -> String { key }
#endif
