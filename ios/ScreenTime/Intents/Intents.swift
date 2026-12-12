import AppIntents
import Foundation
import SwiftData

enum ScreenTimeIntentError: Error, CustomLocalizedStringResourceConvertible {
    case nothingParsed(String)
    case noRows

    var localizedStringResource: LocalizedStringResource {
        switch self {
        case .nothingParsed(let first):
            "Couldn't read any app times. First item received: \(first)"
        case .noRows:
            "No valid rows found. Expected columns: date,app,minutes."
        }
    }
}

/// Nhận thẳng kết quả của tác vụ Screen Time "Get App & Website Activity".
struct SaveActivityIntent: AppIntent {
    static let title: LocalizedStringResource = "Save to ScreenTime"
    static let description = IntentDescription("Saves how long you used each app on one day. Put it right after the Screen Time action “Get App & Website Activity”.")

    @Parameter(title: "Activity", description: "Items such as “Facebook (1h 40m)”.")
    var items: [String]

    @Parameter(title: "Date", description: "Leave empty to use yesterday.")
    var date: Date?

    static var parameterSummary: some ParameterSummary {
        Summary("Save \(\.$items) for \(\.$date)")
    }

    @MainActor
    func perform() async throws -> some IntentResult & ReturnsValue<Int> & ProvidesDialog {
        let day = date.map { Day.key($0) } ?? Day.yesterday
        let parsed = ActivityParser.items(items)
        guard !parsed.parsed.isEmpty else {
            throw ScreenTimeIntentError.nothingParsed(String(items.first?.prefix(80) ?? ""))
        }
        let rows = parsed.parsed.map { UsageRow(day: day, app: $0.app, minutes: ($0.minutes * 100).rounded() / 100) }
        let summary = try UsageWriter.save(rows, source: L("Shortcut"), context: Persistence.container.mainContext)
        return .result(value: summary.total, dialog: IntentDialog(stringLiteral: summary.message))
    }
}

/// Cho các shortcut cũ đã tạo CSV date,app,minutes.
struct ImportCSVIntent: AppIntent {
    static let title: LocalizedStringResource = "Import CSV into ScreenTime"
    static let description = IntentDescription("Imports text with the columns date,app,minutes.")

    @Parameter(title: "CSV text", inputOptions: String.IntentInputOptions(multiline: true))
    var csv: String

    static var parameterSummary: some ParameterSummary {
        Summary("Import \(\.$csv)")
    }

    @MainActor
    func perform() async throws -> some IntentResult & ReturnsValue<Int> & ProvidesDialog {
        let r = CSV.parse(csv)
        guard !r.rows.isEmpty else { throw ScreenTimeIntentError.noRows }
        let summary = try UsageWriter.save(r.rows, source: L("Shortcut (CSV)"), context: Persistence.container.mainContext)
        return .result(value: summary.total, dialog: IntentDialog(stringLiteral: summary.message))
    }
}

/// Tóm tắt ngày gần nhất có dữ liệu. Hữu ích với Siri, và giúp người duyệt app thấy app hoạt động.
struct LatestSummaryIntent: AppIntent {
    static let title: LocalizedStringResource = "Latest Screen Time summary"
    static let description = IntentDescription("Tells you your total screen time for the latest day with data, and your most used app.")

    @MainActor
    func perform() async throws -> some IntentResult & ReturnsValue<String> & ProvidesDialog {
        let context = Persistence.container.mainContext
        var latest = FetchDescriptor<UsageRecord>(sortBy: [SortDescriptor(\.day, order: .reverse)])
        latest.fetchLimit = 1
        guard let day = try context.fetch(latest).first?.day else {
            let text = L("No data yet. Set up the shortcut in ScreenTime first.")
            return .result(value: text, dialog: IntentDialog(stringLiteral: text))
        }
        let rows = try context.fetch(FetchDescriptor<UsageRecord>(predicate: #Predicate { $0.day == day }))
        let total = rows.reduce(0) { $0 + $1.minutes }
        let top = rows.max(by: { $0.minutes < $1.minutes })
        var text = L("\(Day.longLabel(day)): \(Fmt.duration(total)).")
        if let top {
            text += " " + L("Most used: \(top.app), \(Fmt.duration(top.minutes)).")
        }
        return .result(value: text, dialog: IntentDialog(stringLiteral: text))
    }
}

struct ScreenTimeShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(
            intent: LatestSummaryIntent(),
            phrases: [
                "How much screen time in \(.applicationName)",
                "\(.applicationName) summary",
            ],
            shortTitle: "Latest summary",
            systemImageName: "hourglass"
        )
        AppShortcut(
            intent: SaveActivityIntent(),
            phrases: ["Save Screen Time to \(.applicationName)"],
            shortTitle: "Save to ScreenTime",
            systemImageName: "square.and.arrow.down"
        )
    }

    static let shortcutTileColor: ShortcutTileColor = .blue
}
