import Foundation

nonisolated enum Period: String, CaseIterable, Identifiable, Sendable {
    case day, week, month
    var id: String { rawValue }
    var title: String {
        switch self {
        case .day: L("Day")
        case .week: L("Week")
        case .month: L("Month")
        }
    }
}

nonisolated struct AppTotal: Identifiable, Hashable, Sendable {
    var app: String
    var minutes: Double
    var share: Double
    var days: Int
    var id: String { app }
}

nonisolated struct Span: Hashable, Sendable {
    var start: String
    var end: String
    var days: [String]

    static func of(_ p: Period, anchor: String) -> Span {
        var start = anchor, end = anchor
        switch p {
        case .day: break
        case .week:
            start = Day.add(anchor, -Day.weekdayMon(anchor))
            end = Day.add(start, 6)
        case .month:
            if let x = Day.parts(anchor) {
                start = String(format: "%04d-%02d-01", x.y, x.m)
                let next = x.m == 12 ? String(format: "%04d-01-01", x.y + 1) : String(format: "%04d-%02d-01", x.y, x.m + 1)
                end = Day.add(next, -1)
            }
        }
        return Span(start: start, end: end, days: Day.range(start, end))
    }

    static func shift(_ p: Period, anchor: String, by dir: Int) -> String {
        switch p {
        case .day: return Day.add(anchor, dir)
        case .week: return Day.add(anchor, 7 * dir)
        case .month:
            guard let d = Day.date(anchor), let r = Day.cal.date(byAdding: .month, value: dir, to: d) else { return anchor }
            return Day.key(r)
        }
    }

    func label(_ p: Period) -> String {
        switch p {
        case .day: return Day.longLabel(start)
        case .week:
            return Day.shortLabel(start) + " – " + Day.shortLabel(end)
        case .month: return Day.monthLabel(start)
        }
    }
}

nonisolated struct SpanStats: Sendable {
    var span: Span
    var total: Double
    var dataDays: Int
    var daily: [String: Double]
    var apps: [AppTotal]
    /// Trung bình/ngày = tổng ÷ số ngày CÓ dữ liệu (giống bản web và script Python).
    var average: Double { dataDays > 0 ? total / Double(dataDays) : 0 }
}

/// Toàn bộ dữ liệu đã nạp vào bộ nhớ, sắp theo ngày.
nonisolated struct Dataset: Sendable {
    let byDay: [String: [String: Double]]
    let days: [String]
    /// 8 app dùng nhiều nhất từ trước tới nay giữ màu cố định; còn lại là "Khác".
    let colorRank: [String: Int]
    let allApps: [AppTotal]

    init(_ rows: [UsageRow]) {
        var map: [String: [String: Double]] = [:]
        var totals: [String: Double] = [:]
        var used: [String: Int] = [:]
        for r in rows where r.minutes > 0 {
            map[r.day, default: [:]][r.app, default: 0] += r.minutes
            totals[r.app, default: 0] += r.minutes
        }
        for (_, apps) in map { for a in apps.keys { used[a, default: 0] += 1 } }
        byDay = map
        days = map.keys.sorted()
        let sum = totals.values.reduce(0, +)
        let sorted = totals.sorted { $0.value != $1.value ? $0.value > $1.value : $0.key < $1.key }
        allApps = sorted.map { AppTotal(app: $0.key, minutes: $0.value, share: sum > 0 ? $0.value / sum : 0, days: used[$0.key] ?? 0) }
        var rank: [String: Int] = [:]
        for (i, a) in sorted.prefix(8).enumerated() { rank[a.key] = i }
        colorRank = rank
    }

    var isEmpty: Bool { days.isEmpty }

    var rows: [UsageRow] {
        byDay.flatMap { day, apps in apps.map { UsageRow(day: day, app: $0.key, minutes: $0.value) } }
    }
    var latest: String? { days.last }
    var first: String? { days.first }

    /// Ngày mặc định: ngày có dữ liệu mới nhất (thường là hôm qua).
    var defaultAnchor: String { latest ?? Day.today }

    func total(_ day: String) -> Double { byDay[day]?.values.reduce(0, +) ?? 0 }

    func minutes(_ app: String, _ day: String) -> Double { byDay[day]?[app] ?? 0 }

    func stats(_ span: Span) -> SpanStats {
        var daily: [String: Double] = [:]
        var apps: [String: Double] = [:]
        var used: [String: Int] = [:]
        var dataDays = 0
        for d in span.days {
            guard let m = byDay[d] else { continue }
            dataDays += 1
            var t = 0.0
            for (a, v) in m {
                apps[a, default: 0] += v
                used[a, default: 0] += 1
                t += v
            }
            daily[d] = t
        }
        let total = daily.values.reduce(0, +)
        let list = apps.sorted { $0.value != $1.value ? $0.value > $1.value : $0.key < $1.key }
            .map { AppTotal(app: $0.key, minutes: $0.value, share: total > 0 ? $0.value / total : 0, days: used[$0.key] ?? 0) }
        return SpanStats(span: span, total: total, dataDays: dataDays, daily: daily, apps: list)
    }

    /// Kỳ liền trước cùng độ dài.
    func previous(_ p: Period, anchor: String) -> SpanStats {
        stats(Span.of(p, anchor: Span.shift(p, anchor: anchor, by: -1)))
    }

    /// Trung bình theo thứ trong tuần (0 = T2), chỉ tính ngày có dữ liệu.
    func weekdayAverages(_ days: [String], app: String? = nil) -> [Double] {
        var sum = [Double](repeating: 0, count: 7), n = [Int](repeating: 0, count: 7)
        for d in days where byDay[d] != nil {
            let w = Day.weekdayMon(d)
            sum[w] += app.map { minutes($0, d) } ?? total(d)
            n[w] += 1
        }
        return (0..<7).map { n[$0] > 0 ? sum[$0] / Double(n[$0]) : 0 }
    }

    /// Số ngày liên tiếp (tính lùi từ ngày mới nhất có dữ liệu) có tổng ≤ mục tiêu.
    func goalStreak(_ goal: Double) -> Int {
        guard goal > 0 else { return 0 }
        var n = 0
        for d in days.reversed() {
            if total(d) <= goal { n += 1 } else { break }
        }
        return n
    }
}

/// Câu nhận xét ngắn cho một khoảng thời gian.
nonisolated struct Insight: Identifiable, Hashable, Sendable {
    var id: String { symbol + text }
    var symbol: String
    var text: String
}

nonisolated enum Insights {
    static func make(_ data: Dataset, period: Period, anchor: String, goal: Double, rules: [GoalRule] = []) -> [Insight] {
        let cur = data.stats(Span.of(period, anchor: anchor))
        guard cur.dataDays > 0 else { return [] }
        let prev = data.previous(period, anchor: anchor)
        var out: [Insight] = []

        if period != .day, let peak = cur.daily.max(by: { $0.value < $1.value }) {
            out.append(Insight(symbol: "flame", text: L("Busiest day: \(Day.longLabel(peak.key)), \(Fmt.duration(peak.value)).")))
        }

        // App thay đổi nhiều nhất (theo phút/ngày) so với kỳ trước.
        if prev.dataDays > 0 {
            var best: (app: String, diff: Double)?
            let prevMap = Dictionary(uniqueKeysWithValues: prev.apps.map { ($0.app, $0.minutes / Double(prev.dataDays)) })
            for a in cur.apps.prefix(15) {
                let diff = a.minutes / Double(cur.dataDays) - (prevMap[a.app] ?? 0)
                if abs(diff) >= 5, abs(diff) > abs(best?.diff ?? 0) { best = (a.app, diff) }
            }
            if let b = best {
                let d = Fmt.duration(abs(b.diff))
                let text: String
                switch (period == .day, b.diff > 0) {
                case (true, true): text = L("\(b.app) up \(d) from the day before.")
                case (true, false): text = L("\(b.app) down \(d) from the day before.")
                case (false, true): text = L("\(b.app) up \(d) per day from the previous period.")
                case (false, false): text = L("\(b.app) down \(d) per day from the previous period.")
                }
                out.append(Insight(symbol: b.diff > 0 ? "arrow.up.right" : "arrow.down.right", text: text))
            }
        }

        if goal > 0 {
            if period == .day {
                let t = cur.total
                out.append(Insight(symbol: t <= goal ? "checkmark.seal" : "exclamationmark.circle",
                                   text: t <= goal ? L("Within your goal, \(Fmt.duration(goal - t)) to spare.") : L("Over your goal by \(Fmt.duration(t - goal)).")))
            } else {
                let ok = cur.daily.values.filter { $0 <= goal }.count
                out.append(Insight(symbol: "target", text: L("Goal met on \(Fmt.int(ok)) of \(Fmt.int(cur.dataDays)) days with data.")))
            }
            let streak = data.goalStreak(goal)
            if streak >= 2 { out.append(Insight(symbol: "leaf", text: L("\(Fmt.int(streak))-day streak within your goal."))) }
        }

        if !rules.isEmpty {
            let scores = GoalEngine.dailyScores(rules, data: data, days: cur.span.days)
            let met = scores.reduce(0) { $0 + $1.met }, total = scores.reduce(0) { $0 + $1.total }
            if total > 0 {
                let rate = Fmt.percent(Double(met) / Double(total))
                out.append(Insight(symbol: "target", text: period == .day
                    ? L("App goals met: \(Fmt.int(met)) of \(Fmt.int(total)).")
                    : L("App goals met \(rate) of the time (\(Fmt.int(met)) of \(Fmt.int(total)) checks).")))
            }
        }

        if period != .day, cur.dataDays < cur.span.days.count {
            let missing = cur.span.days.filter { $0 <= (data.latest ?? $0) && data.byDay[$0] == nil }.count
            if missing > 0 { out.append(Insight(symbol: "calendar.badge.exclamationmark", text: L("\(Fmt.int(missing)) days without data are left out of the average."))) }
        }
        return out
    }
}
