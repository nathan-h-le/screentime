import Foundation

/// Ngày dạng chuỗi "yyyy-MM-dd" theo giờ địa phương. Tuần bắt đầu thứ hai.
nonisolated enum Day {
    static let cal: Calendar = {
        var c = Calendar(identifier: .gregorian)
        c.firstWeekday = 2
        c.timeZone = .current
        return c
    }()

    static func key(_ date: Date) -> String {
        let c = cal.dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", c.year ?? 0, c.month ?? 0, c.day ?? 0)
    }

    static func parts(_ key: String) -> (y: Int, m: Int, d: Int)? {
        let p = key.split(separator: "-").compactMap { Int($0) }
        guard p.count == 3 else { return nil }
        return (p[0], p[1], p[2])
    }

    static func date(_ key: String) -> Date? {
        guard let p = parts(key) else { return nil }
        return cal.date(from: DateComponents(year: p.y, month: p.m, day: p.d, hour: 12))
    }

    static func add(_ key: String, _ n: Int) -> String {
        guard let d = date(key), let r = cal.date(byAdding: .day, value: n, to: d) else { return key }
        return Day.key(r)
    }

    static var today: String { key(Date()) }
    static var yesterday: String { add(today, -1) }

    /// 0 = thứ hai … 6 = chủ nhật
    static func weekdayMon(_ key: String) -> Int {
        guard let d = date(key) else { return 0 }
        return (cal.component(.weekday, from: d) + 5) % 7
    }

    static func range(_ from: String, _ to: String) -> [String] {
        var out: [String] = []
        var d = from
        while d <= to && out.count < 4000 {
            out.append(d)
            d = add(d, 1)
        }
        return out
    }

    /// Chuẩn hoá "2026-1-5", "2026/01/05", "2026.01.05" → "2026-01-05"; sai thì nil.
    static func normalize(_ s: String) -> String? {
        let t = s.trimmingCharacters(in: .whitespaces)
        let p = t.split(whereSeparator: { $0 == "-" || $0 == "/" || $0 == "." }).map(String.init)
        guard p.count == 3, p[0].count == 4, let y = Int(p[0]), let m = Int(p[1]), let d = Int(p[2]) else { return nil }
        guard let dt = cal.date(from: DateComponents(year: y, month: m, day: d, hour: 12)) else { return nil }
        let k = key(dt)
        return k == String(format: "%04d-%02d-%02d", y, m, d) ? k : nil
    }

    /// Tên thứ ngắn theo ngôn ngữ máy, bắt đầu từ thứ hai: Mon…Sun / Th 2…CN / Mo…So.
    static var weekdayShort: [String] {
        var c = cal
        c.locale = .current
        let s = c.shortStandaloneWeekdaySymbols // Chủ nhật đứng đầu
        return Array(s[1...]) + [s[0]]
    }

    /// "Thursday, 12/11" · "Thứ Năm, 11/12" · "Donnerstag, 11.12."
    static func longLabel(_ key: String) -> String {
        guard let d = date(key) else { return key }
        return d.formatted(.dateTime.weekday(.wide).day().month(.defaultDigits))
    }

    /// "12/11" · "11/12" · "11.12."
    static func shortLabel(_ key: String) -> String {
        guard let d = date(key) else { return key }
        return d.formatted(.dateTime.day().month(.defaultDigits))
    }

    /// "December 2026"
    static func monthLabel(_ key: String) -> String {
        guard let d = date(key) else { return key }
        return d.formatted(.dateTime.month(.wide).year())
    }
}
