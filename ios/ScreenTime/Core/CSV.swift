import Foundation

nonisolated struct CSVError: Hashable, Sendable {
    var line: Int
    var reason: String
    var text: String
}

nonisolated struct CSVResult: Sendable {
    var rows: [UsageRow]
    var errors: [CSVError]
    var duplicates: Int
}

/// CSV `date,app,minutes`, giống bản web: có hoặc không có tiêu đề, dấu , ; hoặc tab.
nonisolated enum CSV {
    static func splitRows(_ text: String, _ delim: Character) -> [(cells: [String], line: Int)] {
        var rows: [(cells: [String], line: Int)] = []
        var row: [String] = []
        var field = ""
        var quoted = false
        var line = 1
        var rowLine = 1
        let chars = Array(text)
        var i = 0
        while i < chars.count {
            let c = chars[i]
            if quoted {
                if c == "\"" {
                    if i + 1 < chars.count && chars[i + 1] == "\"" {
                        field.append("\"")
                        i += 1
                    } else {
                        quoted = false
                    }
                } else {
                    if c == "\n" || c == "\r\n" { line += 1 }
                    field.append(c)
                }
            } else if c == "\"" && field.trimmingCharacters(in: .whitespaces).isEmpty {
                field = ""
                quoted = true
            } else if c == delim {
                row.append(field)
                field = ""
            } else if c == "\n" || c == "\r" || c == "\r\n" {
                row.append(field)
                rows.append((row, rowLine))
                row = []
                field = ""
                line += 1
                rowLine = line
            } else {
                field.append(c)
            }
            i += 1
        }
        if !field.isEmpty || !row.isEmpty {
            row.append(field)
            rows.append((row, rowLine))
        }
        return rows
    }

    static let headers: [String: [String]] = [
        "date": ["date", "ngày", "ngay", "day", "datum"],
        "app": ["app", "ứng dụng", "ung dung", "application", "name", "tên"],
        "minutes": ["minutes", "phút", "phut", "mins", "min", "duration", "minuten"],
    ]

    static func parse(_ input: String) -> CSVResult {
        var text = input
        if text.hasPrefix("\u{FEFF}") { text.removeFirst() }
        let first = text.split(whereSeparator: \.isNewline).first(where: { !$0.trimmingCharacters(in: .whitespaces).isEmpty }).map(String.init) ?? ""
        let delim: Character = !first.contains(",") && first.contains(";") ? ";" : (!first.contains(",") && first.contains("\t") ? "\t" : ",")
        let raw = splitRows(text, delim).filter { $0.cells.contains { !$0.trimmingCharacters(in: .whitespaces).isEmpty } }

        var col = ["date": 0, "app": 1, "minutes": 2]
        var start = 0
        if let head = raw.first {
            let h = head.cells.map { $0.trimmingCharacters(in: .whitespaces).lowercased() }
            var found: [String: Int] = [:]
            for (k, names) in headers {
                if let i = h.firstIndex(where: { names.contains($0) }) { found[k] = i }
            }
            if found.count == 3 {
                col = found
                start = 1
            } else if Day.normalize(head.cells.first ?? "") == nil && h.count >= 3 {
                start = 1
            }
        }

        var map: [String: UsageRow] = [:]
        var order: [String] = []
        var errors: [CSVError] = []
        var dup = 0
        let need = (col.values.max() ?? 2) + 1
        for r in raw.dropFirst(start) {
            let joined = r.cells.joined(separator: String(delim))
            guard r.cells.count >= need else {
                errors.append(CSVError(line: r.line, reason: L("missing column"), text: joined))
                continue
            }
            let day = Day.normalize(r.cells[col["date"]!])
            let app = ActivityParser.cleanApp(r.cells[col["app"]!])
            var minText = r.cells[col["minutes"]!]
            if delim == ";" { minText = minText.replacingOccurrences(of: ",", with: ".") }
            let minutes = ActivityParser.duration(minText)
            guard let day else {
                errors.append(CSVError(line: r.line, reason: L("invalid date"), text: joined))
                continue
            }
            guard !app.isEmpty else {
                errors.append(CSVError(line: r.line, reason: L("missing app name"), text: joined))
                continue
            }
            guard let minutes, minutes.isFinite, minutes >= 0 else {
                errors.append(CSVError(line: r.line, reason: L("invalid minutes"), text: joined))
                continue
            }
            let key = day + "\u{0}" + app
            if map[key] != nil { dup += 1 } else { order.append(key) }
            map[key] = UsageRow(day: day, app: app, minutes: (minutes * 100).rounded() / 100)
        }
        return CSVResult(rows: order.compactMap { map[$0] }, errors: errors, duplicates: dup)
    }

    static func quote(_ s: String) -> String {
        s.contains(where: { $0 == "," || $0 == "\"" || $0 == "\n" || $0 == "\r" })
            ? "\"" + s.replacingOccurrences(of: "\"", with: "\"\"") + "\""
            : s
    }

    static func number(_ x: Double) -> String {
        x == x.rounded() ? String(Int(x)) : String(format: "%.2f", x)
    }

    static func make(_ rows: [UsageRow]) -> String {
        let sorted = rows.sorted {
            $0.day != $1.day ? $0.day < $1.day : ($0.minutes != $1.minutes ? $0.minutes > $1.minutes : $0.app < $1.app)
        }
        var out = "date,app,minutes\n"
        for r in sorted { out += "\(r.day),\(quote(r.app)),\(number(r.minutes))\n" }
        return out
    }
}
