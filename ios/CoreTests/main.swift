import Foundation
var fails = 0
func check(_ c: Bool, _ msg: String) { if !c { fails += 1; print("FAIL:", msg) } else { print("ok  ", msg) } }
func near(_ a: Double?, _ b: Double) -> Bool { a.map { abs($0 - b) < 0.01 } ?? false }

check(near(ActivityParser.duration("1h 40m"), 100), "1h 40m")
check(near(ActivityParser.duration("1h40m"), 100), "1h40m")
check(near(ActivityParser.duration("1 Std., 40 Min."), 100), "1 Std., 40 Min.")
check(near(ActivityParser.duration("2 Std."), 120), "2 Std.")
check(near(ActivityParser.duration("45 Sek."), 0.75), "45 Sek.")
check(near(ActivityParser.duration("1 giờ 5 phút"), 65), "1 giờ 5 phút")
check(near(ActivityParser.duration("1 hr, 5 min"), 65), "1 hr, 5 min")
check(near(ActivityParser.duration("1 hour and 5 minutes"), 65), "1 hour and 5 minutes")
check(near(ActivityParser.duration("1:05"), 65), "1:05")
check(near(ActivityParser.duration("100,045"), 100.045), "100,045")
check(near(ActivityParser.duration("100,045 min"), 100.045), "100,045 min")
check(near(ActivityParser.duration("30s"), 0.5), "30s")
check(ActivityParser.duration("Facebook") == nil, "not a duration")
check(ActivityParser.duration("3 apps") == nil, "3 apps")

let f = ActivityParser.item("\u{2068}Facebook\u{2069} (1h 40m)")
check(f?.app == "Facebook" && near(f?.minutes, 100), "item Facebook (1h 40m) with bidi")
let g = ActivityParser.item("claude.ai (1 Std., 2 Min.)")
check(g?.app == "claude.ai" && near(g?.minutes, 62), "item de")
let h = ActivityParser.item("Google Maps: 12 min")
check(h?.app == "Google Maps" && near(h?.minutes, 12), "colon")
let k = ActivityParser.item("App (Beta) (5m)")
check(k?.app == "App (Beta)" && near(k?.minutes, 5), "paren in name")
check(ActivityParser.item("Facebook") == nil, "no duration")
let many = ActivityParser.items(["YouTube (2h)\nSafari (3m)", "YouTube (10m)", "Junk"])
check(many.parsed.count == 2 && near(many.parsed[0].minutes, 130) && many.failed == ["Junk"], "items merge + fail")
check(ActivityParser.cleanApp("Instagram (1h 55m)") == "Instagram", "cleanApp")
check(ActivityParser.cleanApp("Ghi chú (iCloud)") == "Ghi chú (iCloud)", "cleanApp keep")

let csv = CSV.parse("date,app,minutes\n2026-12-10,Facebook (1h 55m),115\n2026-12-10,\"A, B\",3\n2026-1-5,Mail,1:05\nbad,row,1\n2026-12-10,Facebook,116\n")
check(csv.rows.count == 3 && csv.errors.count == 1 && csv.duplicates == 1, "csv parse \(csv.rows.count) \(csv.errors.count) \(csv.duplicates)")
check(csv.rows.first(where: { $0.app == "Facebook" })?.minutes == 116, "csv dup keeps last")
check(csv.rows.contains(UsageRow(day: "2026-01-05", app: "Mail", minutes: 65)), "csv date norm")
let semi = CSV.parse("Ngày;Ứng dụng;Phút\n2026-12-10;Zalo;12,5\n")
check(semi.rows.first?.minutes == 12.5, "semicolon decimal")
let out = CSV.make(csv.rows)
check(out.hasPrefix("date,app,minutes\n2026-01-05,Mail,65\n") && out.contains("\"A, B\""), "csv make")
check(CSV.parse(out).rows.count == 3, "roundtrip")

check(Day.weekdayMon("2026-12-14") == 0, "monday")
check(Day.weekdayMon("2026-12-13") == 6, "sunday")
let w = Span.of(.week, anchor: "2026-12-12")
check(w.start == "2026-12-07" && w.end == "2026-12-13" && w.days.count == 7, "week span")
let m = Span.of(.month, anchor: "2026-12-12")
check(m.start == "2026-12-01" && m.end == "2026-12-31", "month span")
check(Span.of(.month, anchor: "2028-02-10").end == "2028-02-29", "leap")
check(Span.shift(.month, anchor: "2026-03-31", by: -1) == "2026-02-28", "month shift clamp")
check(Day.normalize("2026-02-30") == nil, "invalid date")

let ds = Dataset([UsageRow(day: "2026-12-10", app: "A", minutes: 60), UsageRow(day: "2026-12-10", app: "B", minutes: 30), UsageRow(day: "2026-12-12", app: "A", minutes: 30)])
let st = ds.stats(Span.of(.week, anchor: "2026-12-10"))
check(st.total == 120 && st.dataDays == 2 && st.average == 60, "avg over data days")
check(ds.colorRank["A"] == 0 && ds.colorRank["B"] == 1, "color rank")
check(ds.goalStreak(60) == 1, "streak")
let sample = Dataset(Sample.rows(endingAt: "2026-12-11"))
check(sample.days.count == 42 && sample.latest == "2026-12-11", "sample")
print(Insights.make(sample, period: .week, anchor: "2026-12-11", goal: 240).map(\.text))
print(Insights.make(sample, period: .day, anchor: "2026-12-11", goal: 240).map(\.text))
print(Fmt.duration(252), "/", Fmt.short(45), "/", Fmt.axis(90), "/", Fmt.delta(0.18), "/", Fmt.percent(0.004), "/", Day.longLabel("2026-12-11"), "/", Day.weekdayShort)
print(fails == 0 ? "ALL PASSED" : "\(fails) FAILED")

// Mục tiêu theo app
do {
    let ds = Dataset([
        UsageRow(day: "2026-12-01", app: "Facebook", minutes: 90), UsageRow(day: "2026-12-01", app: "Anki", minutes: 40),
        UsageRow(day: "2026-12-02", app: "Facebook", minutes: 30),
        UsageRow(day: "2026-12-04", app: "Facebook", minutes: 60), UsageRow(day: "2026-12-04", app: "Anki", minutes: 30),
    ])
    let days = Day.range("2026-12-01", "2026-12-04")
    let fb = GoalEngine.report(GoalRule(app: "Facebook", kind: .limit, minutes: 60), data: ds, days: days)
    check(fb.days.count == 3 && fb.passed == 2 && fb.currentStreak == 2 && fb.bestStreak == 2, "limit: ngày trống không tính, = ngưỡng là đạt")
    let anki = GoalEngine.report(GoalRule(app: "Anki", kind: .target, minutes: 30), data: ds, days: days)
    check(anki.passed == 2 && !anki.days[1].passed && anki.currentStreak == 1 && anki.bestStreak == 1, "target: không mở app là trượt")
    let rules = [GoalRule(app: "Facebook", kind: .limit, minutes: 60), GoalRule(app: "Anki", kind: .target, minutes: 30)]
    let sc = GoalEngine.dailyScores(rules, data: ds, days: days)
    check(sc.map(\.met) == [1, 1, 2], "điểm ngày")
    check(GoalEngine.perfectStreak(rules, data: ds) == 1, "chuỗi đạt hết")
    let sug = GoalEngine.suggestions(ds, existing: ["Facebook"])
    check(sug.first?.app == "Anki" && sug.first?.kind == .limit, "gợi ý")
    print(fails == 0 ? "GOALS PASSED" : "\(fails) FAILED")
}

// Icon
do {
    check(IconMatch.isDomain("claude.ai") && IconMatch.isDomain("nathan-h-le.github.io") && !IconMatch.isDomain("Google Maps") && !IconMatch.isDomain("Mein dm"), "domain")
    check(IconMatch.norm("Zalo – Nhắn tin") == "zalo nhan tin", "norm \(IconMatch.norm("Zalo – Nhắn tin"))")
    let res: [(name: String, artwork: String?)] = [("Facebook Lite", "a/100x100bb.jpg"), ("Facebook", "b/100x100bb.jpg")]
    check(IconMatch.pick("Facebook", res) == "b/256x256bb.jpg", "exact first")
    check(IconMatch.pick("Chrome", [("Google Chrome", "c/100x100bb.png")]) == "c/256x256bb.png", "word match")
    check(IconMatch.pick("Anki", [("AnkiMobile Flashcards", "x")]) == nil, "no partial word")
    check(IconMatch.searchURL("Mein dm")?.absoluteString.contains("term=Mein%20dm") == true, "url")
    print(fails == 0 ? "ICONS PASSED" : "\(fails) FAILED")
}

do {
    check(AppCatalog.bundle(for: "Zalo") == "vn.com.vng.zingalo" && AppCatalog.bundle(for: "whatsapp") == "net.whatsapp.WhatsApp", "catalog")
    check(AppCatalog.bundle(for: "Notes") == "com.apple.mobilenotes" && AppCatalog.bundle(for: "Cốc Cốc") == "com.coccoc.browser", "catalog apple + dấu")
    check(AppCatalog.bundles.count > 400, "catalog size \(AppCatalog.bundles.count)")
    print(fails == 0 ? "CATALOG PASSED" : "\(fails) FAILED")
}
