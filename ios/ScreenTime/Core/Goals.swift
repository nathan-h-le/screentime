import Foundation

/// Loại mục tiêu cho một app.
/// - limit: app "xấu", dùng ÍT HƠN hoặc bằng ngưỡng là đạt (vd. Facebook ≤ 1 giờ).
/// - target: app "tốt", dùng NHIỀU HƠN hoặc bằng ngưỡng là đạt (vd. Anki ≥ 30 phút).
nonisolated enum GoalKind: String, CaseIterable, Identifiable, Sendable, Codable {
    case limit, target
    var id: String { rawValue }

    var title: String {
        switch self {
        case .limit: L("Limit")
        case .target: L("Target")
        }
    }

    var explanation: String {
        switch self {
        case .limit: L("An app you want to use less. A day passes when you stay at or under the time.")
        case .target: L("An app you want to use more. A day passes when you reach the time.")
        }
    }

    var symbol: String {
        switch self {
        case .limit: "hourglass.bottomhalf.filled"
        case .target: "leaf.fill"
        }
    }
}

nonisolated struct GoalRule: Hashable, Sendable, Identifiable {
    var app: String
    var kind: GoalKind
    var minutes: Double
    var id: String { app }

    func passes(_ used: Double) -> Bool {
        switch kind {
        case .limit: used <= minutes
        case .target: used >= minutes
        }
    }

    /// Tiến độ 0…∞ so với ngưỡng (để vẽ thanh).
    func progress(_ used: Double) -> Double { minutes > 0 ? used / minutes : 0 }
}

nonisolated struct GoalDay: Hashable, Sendable, Identifiable {
    var day: String
    var used: Double
    var passed: Bool
    var id: String { day }
}

nonisolated struct GoalReport: Sendable, Identifiable {
    var rule: GoalRule
    /// Chỉ các ngày CÓ dữ liệu (ngày trống không tính đạt hay trượt).
    var days: [GoalDay]
    var passed: Int { days.filter(\.passed).count }
    var rate: Double { days.isEmpty ? 0 : Double(passed) / Double(days.count) }
    var average: Double { days.isEmpty ? 0 : days.reduce(0) { $0 + $1.used } / Double(days.count) }
    /// Chuỗi đạt liên tiếp tính đến ngày có dữ liệu mới nhất trong khoảng.
    var currentStreak: Int {
        var n = 0
        for d in days.reversed() { if d.passed { n += 1 } else { break } }
        return n
    }
    var bestStreak: Int {
        var best = 0, run = 0
        for d in days {
            run = d.passed ? run + 1 : 0
            best = max(best, run)
        }
        return best
    }
    var id: String { rule.id }
}

nonisolated struct GoalDayScore: Sendable, Identifiable {
    var day: String
    var met: Int
    var total: Int
    var ratio: Double { total > 0 ? Double(met) / Double(total) : 0 }
    var id: String { day }
}

nonisolated enum GoalEngine {
    static func report(_ rule: GoalRule, data: Dataset, days: [String]) -> GoalReport {
        let list = days.filter { data.byDay[$0] != nil }.map { d -> GoalDay in
            let used = data.minutes(rule.app, d)
            return GoalDay(day: d, used: used, passed: rule.passes(used))
        }
        return GoalReport(rule: rule, days: list)
    }

    /// Mỗi ngày có dữ liệu: đạt bao nhiêu trên tổng số mục tiêu.
    static func dailyScores(_ rules: [GoalRule], data: Dataset, days: [String]) -> [GoalDayScore] {
        guard !rules.isEmpty else { return [] }
        return days.filter { data.byDay[$0] != nil }.map { d in
            GoalDayScore(day: d, met: rules.filter { $0.passes(data.minutes($0.app, d)) }.count, total: rules.count)
        }
    }

    /// Số ngày liên tiếp (tính lùi từ ngày mới nhất có dữ liệu) đạt TẤT CẢ mục tiêu.
    static func perfectStreak(_ rules: [GoalRule], data: Dataset) -> Int {
        guard !rules.isEmpty else { return 0 }
        var n = 0
        for d in data.days.reversed() {
            if rules.allSatisfy({ $0.passes(data.minutes($0.app, d)) }) { n += 1 } else { break }
        }
        return n
    }

    /// Gợi ý khi chưa có mục tiêu: app hay dùng nhất làm "giới hạn" với ngưỡng ~80% mức trung bình hiện tại.
    static func suggestions(_ data: Dataset, existing: Set<String>, count: Int = 3) -> [GoalRule] {
        let end = data.latest ?? Day.today
        let stats = data.stats(Span(start: Day.add(end, -27), end: end, days: Day.range(Day.add(end, -27), end)))
        guard stats.dataDays > 0 else { return [] }
        return stats.apps.filter { !existing.contains($0.app) }.prefix(count).map { a in
            let avg = a.minutes / Double(stats.dataDays)
            let rounded = max(15, (avg * 0.8 / 15).rounded() * 15)
            return GoalRule(app: a.app, kind: .limit, minutes: rounded)
        }
    }
}
