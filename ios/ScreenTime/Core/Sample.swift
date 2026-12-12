import Foundation

/// Dữ liệu mẫu cố định (không lưu), chỉ để xem giao diện khi chưa có dữ liệu.
nonisolated enum Sample {
    static func rows(endingAt end: String = Day.yesterday, days: Int = 42) -> [UsageRow] {
        let apps: [(String, Double)] = [
            ("YouTube", 58), ("Instagram", 46), ("Safari", 38), ("WhatsApp", 30), ("Messages", 24),
            ("Spotify", 18), ("Mail", 12), ("Maps", 9), ("claude.ai", 14), ("Notes", 6), ("Facebook", 20),
        ]
        var seed: UInt64 = 7
        func rnd() -> Double {
            seed = (seed &* 16807) % 2147483647
            return Double(seed) / 2147483647
        }
        var out: [UsageRow] = []
        for i in stride(from: days - 1, through: 0, by: -1) {
            let d = Day.add(end, -i)
            let weekend = Day.weekdayMon(d) >= 5 ? 1.3 : 1
            let drift = 1 + Double(days - i) / Double(days) * 0.15
            for (a, m) in apps where rnd() > 0.05 {
                out.append(UsageRow(day: d, app: a, minutes: max(1, (m * weekend * drift * (0.55 + rnd() * 0.9)).rounded())))
            }
        }
        return out
    }
}
