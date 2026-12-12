import Foundation

/// Một dòng dữ liệu: ngày, tên app (hoặc trang web), số phút.
nonisolated struct UsageRow: Hashable, Sendable {
    var day: String
    var app: String
    var minutes: Double
}

/// Đọc kết quả của tác vụ Screen Time trong Phím tắt.
/// Mỗi mục thường có dạng "Facebook (1h 40m)"; máy tiếng Đức có thể là "Facebook (1 Std., 40 Min.)".
nonisolated enum ActivityParser {
    /// Ký tự vô hình iOS hay chèn quanh số liệu (bidi isolate, zero-width, BOM).
    static func stripInvisible(_ s: String) -> String {
        String(String.UnicodeScalarView(s.unicodeScalars.filter { u in
            let v = u.value
            return !((0x200B...0x200F).contains(v) || (0x202A...0x202E).contains(v) || (0x2060...0x2069).contains(v) || v == 0xFEFF)
        }))
    }

    static func collapseSpaces(_ s: String) -> String {
        s.replacingOccurrences(of: "\u{00A0}", with: " ")
            .replacingOccurrences(of: "\u{202F}", with: " ")
            .split(whereSeparator: { $0 == " " || $0 == "\t" })
            .joined(separator: " ")
    }

    /// Đơn vị → số phút của 1 đơn vị.
    static func unitFactor(_ raw: String) -> Double? {
        let u = raw.lowercased().trimmingCharacters(in: CharacterSet(charactersIn: ". "))
        switch u {
        case "h", "hr", "hrs", "hour", "hours", "std", "stunde", "stunden", "giờ", "g", "t", "tim", "timer", "uur", "heure", "heures", "ore", "ora", "horas", "hora":
            return 60
        case "m", "min", "mins", "minute", "minutes", "minuten", "phút", "p", "minuti", "minutos", "minuto":
            return 1
        case "s", "sec", "secs", "second", "seconds", "sek", "sekunde", "sekunden", "giây", "seg", "secondes", "secondi", "segundos":
            return 1.0 / 60
        default:
            return nil
        }
    }

    /// Số phút từ chuỗi thời lượng: "1h 40m", "1 Std., 40 Min.", "1 giờ 5 phút", "45 Sek.", "1:40", "100", "100,5".
    static func duration(_ input: String) -> Double? {
        let s = collapseSpaces(stripInvisible(input)).trimmingCharacters(in: .whitespaces)
        if s.isEmpty { return nil }

        // h:mm hoặc h:mm:ss
        let colon = s.split(separator: ":").map(String.init)
        if colon.count >= 2, colon.count <= 3, colon.allSatisfy({ !$0.isEmpty && $0.allSatisfy(\.isNumber) }) {
            let n = colon.compactMap { Double($0) }
            return n.count == 2 ? n[0] * 60 + n[1] : n[0] * 60 + n[1] + n[2] / 60
        }

        // Chỉ là số: coi là phút. Chấp nhận dấu phẩy thập phân.
        if let n = Double(s.replacingOccurrences(of: ",", with: ".")), s.first?.isNumber == true {
            return n
        }

        // Chuỗi các cặp số + đơn vị, cách nhau bởi dấu cách, dấu phẩy hoặc "và/and/und".
        var total = 0.0
        var found = false
        var i = s.startIndex
        func skipSeparators() {
            while i < s.endIndex {
                let c = s[i]
                if c == " " || c == "," || c == ";" {
                    i = s.index(after: i)
                    continue
                }
                let rest = s[i...].lowercased()
                var matched = false
                for w in ["và ", "and ", "und ", "et ", "e ", "y "] where rest.hasPrefix(w) && found {
                    i = s.index(i, offsetBy: w.count)
                    matched = true
                    break
                }
                if !matched { return }
            }
        }
        skipSeparators()
        while i < s.endIndex {
            // số
            var numEnd = i
            while numEnd < s.endIndex, s[numEnd].isNumber || ((s[numEnd] == "." || s[numEnd] == ",") && s.index(after: numEnd) < s.endIndex && s[s.index(after: numEnd)].isNumber) {
                numEnd = s.index(after: numEnd)
            }
            guard numEnd > i, let value = Double(s[i..<numEnd].replacingOccurrences(of: ",", with: ".")) else { return nil }
            i = numEnd
            while i < s.endIndex, s[i] == " " { i = s.index(after: i) }
            // đơn vị: chữ cái và dấu chấm
            var unitEnd = i
            while unitEnd < s.endIndex, s[unitEnd].isLetter || s[unitEnd] == "." { unitEnd = s.index(after: unitEnd) }
            guard unitEnd > i, let f = unitFactor(String(s[i..<unitEnd])) else { return nil }
            total += value * f
            found = true
            i = unitEnd
            skipSeparators()
        }
        return found ? total : nil
    }

    /// Bỏ phần thời lượng trong ngoặc ở cuối tên: "Facebook (1h 40m)" → "Facebook".
    static func cleanApp(_ name: String) -> String {
        var s = collapseSpaces(stripInvisible(name)).trimmingCharacters(in: .whitespaces)
        if s.hasSuffix(")"), let open = s.lastIndex(of: "(") {
            let inner = String(s[s.index(after: open)..<s.index(before: s.endIndex)])
            if duration(inner) != nil {
                s = String(s[..<open]).trimmingCharacters(in: .whitespaces)
            }
        }
        return s
    }

    /// Một mục: "Facebook (1h 40m)", "Facebook: 1h 40m", "Facebook\t100", "Facebook – 1h".
    static func item(_ raw: String) -> (app: String, minutes: Double)? {
        let s = collapseSpaces(stripInvisible(raw)).trimmingCharacters(in: .whitespaces)
        if s.isEmpty { return nil }
        if s.hasSuffix(")"), let open = s.lastIndex(of: "(") {
            let inner = String(s[s.index(after: open)..<s.index(before: s.endIndex)])
            let name = String(s[..<open]).trimmingCharacters(in: .whitespaces)
            if let m = duration(inner), !name.isEmpty { return (name, m) }
        }
        for sep in ["\t", ": ", " – ", " — ", " - ", ", "] {
            if let r = s.range(of: sep, options: .backwards) {
                let name = String(s[..<r.lowerBound]).trimmingCharacters(in: .whitespaces)
                let dur = String(s[r.upperBound...])
                if !name.isEmpty, let m = duration(dur) { return (name, m) }
            }
        }
        return nil
    }

    /// Nhiều mục, có thể là danh sách hoặc một khối chữ nhiều dòng.
    static func items(_ list: [String]) -> (parsed: [(app: String, minutes: Double)], failed: [String]) {
        var parsed: [(app: String, minutes: Double)] = []
        var failed: [String] = []
        let lines = list.flatMap { $0.split(whereSeparator: \.isNewline).map(String.init) }
        var index: [String: Int] = [:]
        for line in lines where !line.trimmingCharacters(in: .whitespaces).isEmpty {
            guard let it = item(line) else {
                failed.append(line)
                continue
            }
            if let k = index[it.app] {
                parsed[k].minutes += it.minutes // cùng app xuất hiện 2 lần thì cộng dồn
            } else {
                index[it.app] = parsed.count
                parsed.append(it)
            }
        }
        return (parsed, failed)
    }
}
