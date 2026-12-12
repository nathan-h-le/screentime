import Foundation
import SwiftData

/// Một dòng lưu trong SwiftData. Không dùng @Attribute(.unique) và mọi thuộc tính có giá trị mặc định,
/// để sau này bật đồng bộ iCloud (CloudKit) không phải đổi cấu trúc.
@Model
final class UsageRecord {
    #Index<UsageRecord>([\.day], [\.key])

    var key: String = ""
    var day: String = ""
    var app: String = ""
    var minutes: Double = 0
    var updatedAt: Date = Date()

    init(day: String, app: String, minutes: Double) {
        self.key = UsageRecord.makeKey(day, app)
        self.day = day
        self.app = app
        self.minutes = minutes
        self.updatedAt = Date()
    }

    static func makeKey(_ day: String, _ app: String) -> String { day + "|" + app }

    var row: UsageRow { UsageRow(day: day, app: app, minutes: minutes) }
}

/// Mục tiêu cho một app: giới hạn (app xấu) hoặc tối thiểu (app tốt). Mỗi app tối đa một mục tiêu.
@Model
final class AppGoal {
    var app: String = ""
    var kindRaw: String = GoalKind.limit.rawValue
    var minutes: Double = 60
    var createdAt: Date = Date()

    init(app: String, kind: GoalKind, minutes: Double) {
        self.app = app
        self.kindRaw = kind.rawValue
        self.minutes = minutes
        self.createdAt = Date()
    }

    var kind: GoalKind {
        get { GoalKind(rawValue: kindRaw) ?? .limit }
        set { kindRaw = newValue.rawValue }
    }

    var rule: GoalRule { GoalRule(app: app, kind: kind, minutes: minutes) }
}

enum Persistence {
    static let container: ModelContainer = {
        let schema = Schema([UsageRecord.self, AppGoal.self])
        let config = ModelConfiguration("ScreenTime", schema: schema)
        do {
            return try ModelContainer(for: schema, configurations: config)
        } catch {
            fatalError("Cannot open the data store: \(error)")
        }
    }()
}

struct SaveSummary {
    var added = 0
    var updated = 0
    var days: [String] = []
    var total: Int { added + updated }

    var message: String {
        let n = Fmt.int(total)
        if days.count == 1 { return L("Saved \(n) entries for \(Day.shortLabel(days[0])).") }
        return L("Saved \(n) entries for \(Fmt.int(days.count)) days.")
    }
}

@MainActor
enum UsageWriter {
    /// Ghi đè theo (ngày, app). Dòng 0 phút (app dùng dưới 30 giây) được bỏ qua.
    @discardableResult
    static func save(_ rows: [UsageRow], source: String, context: ModelContext) throws -> SaveSummary {
        let rows = rows.filter { $0.minutes > 0 && !$0.app.isEmpty }
        var summary = SaveSummary()
        guard !rows.isEmpty else { return summary }
        let days = Array(Set(rows.map(\.day))).sorted()
        let existing = try context.fetch(FetchDescriptor<UsageRecord>(predicate: #Predicate { days.contains($0.day) }))
        var byKey: [String: UsageRecord] = [:]
        for r in existing { byKey[r.key] = r }
        for r in rows {
            let k = UsageRecord.makeKey(r.day, r.app)
            if let old = byKey[k] {
                if old.minutes != r.minutes {
                    old.minutes = r.minutes
                    old.updatedAt = Date()
                }
                summary.updated += 1
            } else {
                let rec = UsageRecord(day: r.day, app: r.app, minutes: r.minutes)
                context.insert(rec)
                byKey[k] = rec
                summary.added += 1
            }
        }
        try context.save()
        summary.days = days
        ImportStatus.record(summary, source: source)
        return summary
    }

    static func all(context: ModelContext) throws -> [UsageRow] {
        try context.fetch(FetchDescriptor<UsageRecord>(sortBy: [SortDescriptor(\.day)])).map(\.row)
    }

    static func deleteAll(context: ModelContext) throws {
        try context.delete(model: UsageRecord.self)
        try context.save()
    }
}

/// Lần nhận dữ liệu gần nhất, để người dùng biết automation đã chạy chưa.
enum ImportStatus {
    static let atKey = "st.lastImportAt"
    static let infoKey = "st.lastImportInfo"

    static func record(_ s: SaveSummary, source: String) {
        UserDefaults.standard.set(Date().timeIntervalSince1970, forKey: atKey)
        UserDefaults.standard.set("\(source): \(s.message)", forKey: infoKey)
    }
}
