import SwiftUI
import Charts

struct OverviewScreen: View {
    let data: Dataset
    let isSample: Bool
    var rules: [GoalRule] = []
    @State private var period: Period = .week
    @State private var anchor: String?
    @State private var showPicker = false
    @AppStorage("st.goal") private var goal: Double = 0

    var body: some View {
        let a = anchor ?? data.defaultAnchor
        let span = Span.of(period, anchor: a)
        let cur = data.stats(span)
        let prev = data.previous(period, anchor: a)
        let lastDay = max(data.latest ?? Day.today, Day.today)

        NavigationStack {
            ScrollView {
                VStack(spacing: 16) {
                    if isSample { SampleBanner() }

                    Picker("Time range", selection: $period) {
                        ForEach(Period.allCases) { Text($0.title).tag($0) }
                    }
                    .pickerStyle(.segmented)

                    DateNavigator(
                        label: span.label(period),
                        canBack: span.start > (data.first ?? span.start),
                        canForward: span.end < lastDay,
                        back: { anchor = Span.shift(period, anchor: a, by: -1) },
                        forward: { anchor = Span.shift(period, anchor: a, by: 1) },
                        pick: { showPicker = true }
                    )

                    if cur.dataDays == 0 {
                        Card {
                            ContentUnavailableView("No data yet", systemImage: "hourglass",
                                                   description: Text("There is nothing for this period. Try another date, or check the shortcut in the Data tab."))
                        }
                    } else {
                        HeroCard(period: period, cur: cur, prev: prev, goal: goal)
                        if period == .day {
                            DayRingCard(data: data, stats: cur)
                        } else {
                            StackedBarsCard(data: data, stats: cur, period: period, goal: goal)
                        }
                        if period == .month {
                            HeatCalendarCard(data: data, span: span) { day in
                                anchor = day
                                period = .day
                            }
                        }
                        if period != .day {
                            WeekdayCard(averages: data.weekdayAverages(span.days),
                                        subtitle: L("Average per weekday, counting only days with data"))
                        }
                        let insights = Insights.make(data, period: period, anchor: a, goal: goal, rules: rules)
                        if !insights.isEmpty { InsightsCard(items: insights) }
                        AppListCard(data: data, stats: cur, limit: 10)
                    }
                }
                .padding(.horizontal)
                .padding(.bottom, 24)
            }
            .background(AppBackground())
            .navigationTitle("Overview")
            .navigationDestination(for: String.self) { app in
                AppDetailView(data: data, app: app, goal: rules.first { $0.app == app })
            }
            .sheet(isPresented: $showPicker) {
                DayPickerSheet(selected: a, first: data.first ?? Day.today, last: lastDay) { anchor = $0 }
                    .presentationDetents([.medium, .large])
            }
        }
    }
}

struct DateNavigator: View {
    var label: String
    var canBack: Bool
    var canForward: Bool
    var back: () -> Void
    var forward: () -> Void
    var pick: () -> Void

    var body: some View {
        HStack(spacing: 10) {
            Button(action: back) { Image(systemName: "chevron.left").frame(width: 22, height: 22) }
                .buttonStyle(.glass)
                .disabled(!canBack)
                .accessibilityLabel("Previous period")
            Button(action: pick) {
                HStack(spacing: 6) {
                    Image(systemName: "calendar")
                    Text(label).font(.rounded(.subheadline, weight: .semibold)).lineLimit(1).minimumScaleFactor(0.8)
                }
                .frame(maxWidth: .infinity)
            }
            .buttonStyle(.glass)
            .accessibilityHint("Choose a date")
            Button(action: forward) { Image(systemName: "chevron.right").frame(width: 22, height: 22) }
                .buttonStyle(.glass)
                .disabled(!canForward)
                .accessibilityLabel("Next period")
        }
        .tint(.primary)
    }
}

struct DayPickerSheet: View {
    var selected: String
    var first: String
    var last: String
    var onPick: (String) -> Void
    @Environment(\.dismiss) private var dismiss
    @State private var date = Date()

    var body: some View {
        NavigationStack {
            DatePicker("Date", selection: $date, in: (Day.date(first) ?? .distantPast)...(Day.date(last) ?? Date()), displayedComponents: .date)
                .datePickerStyle(.graphical)
                .padding()
                .navigationTitle("Choose a date")
                .navigationBarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .confirmationAction) {
                        Button("Done") {
                            onPick(Day.key(date))
                            dismiss()
                        }
                    }
                }
        }
        .onAppear { date = Day.date(selected) ?? Date() }
    }
}

struct HeroCard: View {
    var period: Period
    var cur: SpanStats
    var prev: SpanStats
    var goal: Double

    var body: some View {
        let value = period == .day ? cur.total : cur.average
        let before = period == .day ? prev.total : prev.average
        Card {
            HStack(alignment: .center, spacing: 16) {
                VStack(alignment: .leading, spacing: 6) {
                    Text(period == .day ? L("Total screen time") : L("Daily average"))
                        .font(.subheadline).foregroundStyle(.secondary)
                    Text(Fmt.duration(value))
                        .font(.rounded(.largeTitle, weight: .heavy))
                        .contentTransition(.numericText())
                        .minimumScaleFactor(0.6)
                        .lineLimit(1)
                    if period != .day {
                        Text("Total \(Fmt.duration(cur.total)) · \(Fmt.int(cur.dataDays)) days with data")
                            .font(.footnote).foregroundStyle(.secondary)
                    }
                    if before > 0 {
                        DeltaChip(ratio: value / before - 1, caption: period == .day ? L("vs. day before") : L("vs. previous period"))
                    }
                }
                Spacer(minLength: 0)
                if goal > 0 {
                    GoalRing(progress: value / goal, goal: goal)
                }
            }
        }
        .animation(.smooth, value: value)
    }
}

struct GoalRing: View {
    var progress: Double
    var goal: Double

    var body: some View {
        let over = progress > 1
        ZStack {
            Circle().stroke(Palette.cardInner, lineWidth: 10)
            Circle()
                .trim(from: 0, to: min(progress, 1))
                .stroke(over ? Palette.warn : Palette.accent, style: StrokeStyle(lineWidth: 10, lineCap: .round))
                .rotationEffect(.degrees(-90))
            VStack(spacing: 0) {
                Text(Fmt.percent(progress)).font(.rounded(.callout, weight: .bold)).monospacedDigit()
                Text("of goal").font(.caption2).foregroundStyle(.secondary)
            }
        }
        .frame(width: 76, height: 76)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(Fmt.percent(progress)) of your \(Fmt.duration(goal)) goal used")
    }
}

// MARK: - Vòng ngày

struct Slice: Identifiable {
    var app: String
    var minutes: Double
    var color: Color
    var id: String { app }
}

func slices(_ data: Dataset, _ stats: SpanStats, top: Int) -> [Slice] {
    var out = stats.apps.prefix(top).map { Slice(app: $0.app, minutes: $0.minutes, color: data.color($0.app)) }
    let rest = stats.apps.dropFirst(top).reduce(0) { $0 + $1.minutes }
    if rest > 0 { out.append(Slice(app: L("Other"), minutes: rest, color: Palette.other)) }
    return out
}

struct DayRingCard: View {
    let data: Dataset
    let stats: SpanStats
    @State private var selectedAngle: Double?

    var body: some View {
        let parts = slices(data, stats, top: 6)
        let picked = pick(parts)
        Card(title: L("Day ring"), subtitle: L("Each slice is one app's share of the day")) {
            Chart(parts) { s in
                SectorMark(angle: .value("Minutes", s.minutes), innerRadius: .ratio(0.64), angularInset: 1.5)
                    .cornerRadius(5)
                    .foregroundStyle(s.color)
                    .opacity(picked == nil || picked?.app == s.app ? 1 : 0.35)
            }
            .chartAngleSelection(value: $selectedAngle)
            .chartBackground { proxy in
                GeometryReader { geo in
                    if let anchor = proxy.plotFrame {
                        let r = geo[anchor]
                        VStack(spacing: 2) {
                            Text(picked?.app ?? L("\(Fmt.int(stats.apps.count)) apps"))
                                .font(.footnote).foregroundStyle(.secondary).lineLimit(1)
                            Text(Fmt.short(picked?.minutes ?? stats.total))
                                .font(.rounded(.title, weight: .heavy))
                            if let p = picked, stats.total > 0 {
                                Text(Fmt.percent(p.minutes / stats.total)).font(.footnote.weight(.semibold)).foregroundStyle(.secondary)
                            }
                        }
                        .frame(width: r.width * 0.55)
                        .position(x: r.midX, y: r.midY)
                    }
                }
            }
            .frame(height: 240)

            LegendGrid(items: parts.map { ($0.app, $0.color, Fmt.percent(stats.total > 0 ? $0.minutes / stats.total : 0)) })
        }
    }

    private func pick(_ parts: [Slice]) -> Slice? {
        guard let a = selectedAngle else { return nil }
        var acc = 0.0
        for p in parts {
            acc += p.minutes
            if a <= acc { return p }
        }
        return parts.last
    }
}

struct LegendGrid: View {
    var items: [(String, Color, String)]

    var body: some View {
        LazyVGrid(columns: [GridItem(.flexible(), alignment: .leading), GridItem(.flexible(), alignment: .leading)], spacing: 8) {
            ForEach(items, id: \.0) { item in
                HStack(spacing: 6) {
                    RoundedRectangle(cornerRadius: 3).fill(item.1).frame(width: 10, height: 10)
                    Text(item.0).font(.footnote).lineLimit(1)
                    Spacer(minLength: 2)
                    Text(item.2).font(.footnote).foregroundStyle(.secondary).monospacedDigit()
                }
            }
        }
    }
}

// MARK: - Cột chồng theo ngày

struct BarSegment: Identifiable {
    var day: String
    var date: Date
    var group: String
    var minutes: Double
    var color: Color
    var order: Int
    var id: String { day + group }
}

struct StackedBarsCard: View {
    let data: Dataset
    let stats: SpanStats
    let period: Period
    let goal: Double
    @State private var selected: Date?

    var body: some View {
        let segs = segments()
        let groups = legend(segs)
        let selDay = selected.map { Day.key($0) }
        Card(title: L("By day"), subtitle: L("Touch and drag across the chart to see each day")) {
            Chart {
                ForEach(segs) { s in
                    BarMark(x: .value("Day", s.date, unit: .day), y: .value("Minutes", s.minutes), width: .ratio(period == .week ? 0.55 : 0.7))
                        .foregroundStyle(s.color)
                        .opacity(selDay == nil || selDay == s.day ? 1 : 0.35)
                }
                if stats.average > 0 {
                    RuleMark(y: .value("Average", stats.average))
                        .lineStyle(StrokeStyle(lineWidth: 1, dash: [4, 4]))
                        .foregroundStyle(.secondary)
                        .annotation(position: .top, alignment: .leading) {
                            Text("Avg \(Fmt.short(stats.average))").font(.caption2).foregroundStyle(.secondary)
                        }
                }
                if goal > 0 {
                    RuleMark(y: .value("Goal", goal))
                        .lineStyle(StrokeStyle(lineWidth: 1.5))
                        .foregroundStyle(Palette.good.opacity(0.7))
                        .annotation(position: .top, alignment: .trailing) {
                            Text("Goal").font(.caption2).foregroundStyle(.secondary)
                        }
                }
                if let d = selDay, let date = Day.date(d) {
                    RuleMark(x: .value("Selected", date, unit: .day))
                        .foregroundStyle(.clear)
                        .annotation(position: .top, spacing: 0, overflowResolution: .init(x: .fit(to: .chart), y: .disabled)) {
                            DayTooltip(data: data, day: d)
                        }
                }
            }
            .chartXSelection(value: $selected)
            .chartYAxis {
                AxisMarks(position: .leading, values: .stride(by: Fmt.axisStep(forMax: max(goal, stats.span.days.map { data.total($0) }.max() ?? 0)))) { v in
                    AxisGridLine(stroke: StrokeStyle(lineWidth: 0.5)).foregroundStyle(.quaternary)
                    AxisValueLabel { if let m = v.as(Double.self) { Text(Fmt.axis(m)) } }
                }
            }
            .chartXAxis {
                AxisMarks(values: .stride(by: .day, count: period == .week ? 1 : 7)) { v in
                    AxisValueLabel {
                        if let d = v.as(Date.self) {
                            Text(period == .week ? Day.weekdayShort[Day.weekdayMon(Day.key(d))] : Day.shortLabel(Day.key(d)))
                        }
                    }
                }
            }
            .chartXScale(domain: xDomain)
            .frame(height: 230)
            .padding(.top, 36)

            LegendGrid(items: groups.map { ($0.0, $0.1, Fmt.short($0.2)) })
        }
    }

    private var xDomain: ClosedRange<Date> {
        let s = Day.date(stats.span.start) ?? Date()
        let e = Day.date(Day.add(stats.span.end, 1)) ?? Date()
        return Day.cal.startOfDay(for: s)...Day.cal.startOfDay(for: e)
    }

    /// 8 app có màu riêng giữ màu cố định; app khác gộp vào "Khác" (nằm trên cùng).
    private func segments() -> [BarSegment] {
        var out: [BarSegment] = []
        for d in stats.span.days {
            guard let apps = data.byDay[d], let date = Day.date(d) else { continue }
            var other = 0.0
            var own: [(String, Double, Int)] = []
            for (a, m) in apps {
                if let r = data.colorRank[a] { own.append((a, m, r)) } else { other += m }
            }
            for (a, m, r) in own.sorted(by: { $0.2 < $1.2 }) {
                out.append(BarSegment(day: d, date: date, group: a, minutes: m, color: Palette.series[r], order: r))
            }
            if other > 0 { out.append(BarSegment(day: d, date: date, group: L("Other"), minutes: other, color: Palette.other, order: 99)) }
        }
        return out
    }

    private func legend(_ segs: [BarSegment]) -> [(String, Color, Double)] {
        var sums: [String: (Color, Double, Int)] = [:]
        for s in segs {
            let old = sums[s.group] ?? (s.color, 0, s.order)
            sums[s.group] = (s.color, old.1 + s.minutes, s.order)
        }
        return sums.sorted { $0.value.2 < $1.value.2 }.map { ($0.key, $0.value.0, $0.value.1) }
    }
}

struct DayTooltip: View {
    let data: Dataset
    let day: String

    var body: some View {
        let apps = (data.byDay[day] ?? [:]).sorted { $0.value > $1.value }.prefix(3)
        VStack(alignment: .leading, spacing: 3) {
            Text(Day.longLabel(day)).font(.caption.weight(.semibold))
            Text(Fmt.duration(data.total(day))).font(.rounded(.subheadline, weight: .heavy))
            ForEach(Array(apps), id: \.key) { a in
                HStack(spacing: 4) {
                    Circle().fill(data.color(a.key)).frame(width: 6, height: 6)
                    Text("\(a.key) · \(Fmt.short(a.value))").font(.caption2).lineLimit(1)
                }
            }
        }
        .padding(8)
        .background(Palette.card, in: .rect(cornerRadius: 12, style: .continuous))
        .shadow(color: .black.opacity(0.12), radius: 8, y: 2)
    }
}

// MARK: - Lịch nhiệt

struct HeatCalendarCard: View {
    let data: Dataset
    let span: Span
    var onSelect: (String) -> Void

    var body: some View {
        let lead = Day.weekdayMon(span.start)
        let maxV = span.days.map { data.total($0) }.max() ?? 0
        let cols = Array(repeating: GridItem(.flexible(), spacing: 6), count: 7)
        Card(title: L("Month calendar"), subtitle: L("Darker means more screen time. Tap a day for details.")) {
            LazyVGrid(columns: cols, spacing: 6) {
                ForEach(Day.weekdayShort, id: \.self) { Text($0).font(.caption2.weight(.semibold)).foregroundStyle(.secondary) }
                ForEach(0..<lead, id: \.self) { _ in Color.clear.frame(height: 38) }
                ForEach(span.days, id: \.self) { d in
                    let v = data.total(d)
                    let has = data.byDay[d] != nil
                    let t = maxV > 0 ? v / maxV : 0
                    Button { if has { onSelect(d) } } label: {
                        VStack(spacing: 0) {
                            Text("\(Day.parts(d)?.d ?? 0)").font(.caption.weight(.semibold))
                            if has { Text(Fmt.axis(v)).font(.system(size: 9, weight: .medium, design: .rounded)) }
                        }
                        .foregroundStyle(has && t > 0.55 ? Color.white : Color.primary)
                        .frame(maxWidth: .infinity, minHeight: 38)
                        .background(has ? Palette.accent.opacity(0.12 + 0.88 * t) : Palette.cardInner,
                                    in: .rect(cornerRadius: 9, style: .continuous))
                    }
                    .buttonStyle(.plain)
                    .disabled(!has)
                    .accessibilityLabel(Day.longLabel(d) + ": " + (has ? Fmt.duration(v) : L("no data")))
                }
            }
        }
    }
}

// MARK: - Nhịp tuần

struct WeekdayValue: Identifiable {
    var index: Int
    var minutes: Double
    var id: Int { index }
}

struct WeekdayCard: View {
    var averages: [Double]
    var subtitle: String
    var color: Color = Palette.accent

    var body: some View {
        let peak = averages.indices.max(by: { averages[$0] < averages[$1] })
        Card(title: L("Weekly rhythm"), subtitle: subtitle) {
            Chart(averages.indices.map { WeekdayValue(index: $0, minutes: averages[$0]) }) { w in
                BarMark(x: .value("Weekday", Day.weekdayShort[w.index]), y: .value("Minutes", w.minutes), width: .ratio(0.55))
                    .foregroundStyle(color.opacity(w.index == peak ? 1 : 0.45))
                    .cornerRadius(4)
                    .annotation(position: .top) {
                        if w.index == peak, w.minutes > 0 { Text(Fmt.short(w.minutes)).font(.caption2.weight(.semibold)) }
                    }
            }
            .chartYAxis(.hidden)
            .frame(height: 150)
        }
    }
}

// MARK: - Nhận xét

struct InsightsCard: View {
    var items: [Insight]

    var body: some View {
        Card(title: L("Highlights")) {
            VStack(alignment: .leading, spacing: 10) {
                ForEach(items) { it in
                    HStack(alignment: .firstTextBaseline, spacing: 10) {
                        Image(systemName: it.symbol).foregroundStyle(Palette.accent).frame(width: 20)
                        Text(it.text).font(.subheadline)
                    }
                }
            }
        }
    }
}

// MARK: - Danh sách app

struct AppListCard: View {
    let data: Dataset
    let stats: SpanStats
    var limit: Int

    var body: some View {
        let top = stats.apps.first?.minutes ?? 1
        Card(title: L("Apps and websites"), subtitle: L("\(Fmt.int(stats.apps.count)) items in this period")) {
            VStack(spacing: 12) {
                ForEach(stats.apps.prefix(limit)) { a in
                    NavigationLink(value: a.app) {
                        AppRow(app: a.app, color: data.color(a.app), minutes: a.minutes, share: a.share, ratio: a.minutes / top)
                    }
                    .buttonStyle(.plain)
                }
            }
        }
    }
}

struct AppRow: View {
    var app: String
    var color: Color
    var minutes: Double
    var share: Double
    var ratio: Double

    var body: some View {
        HStack(spacing: 12) {
            AppBadge(app: app, color: color)
            VStack(alignment: .leading, spacing: 5) {
                HStack {
                    Text(app).font(.subheadline.weight(.semibold)).lineLimit(2)
                    Spacer(minLength: 6)
                    Text(Fmt.duration(minutes)).font(.subheadline).monospacedDigit()
                }
                HStack(spacing: 8) {
                    GeometryReader { g in
                        Capsule().fill(Palette.cardInner)
                            .overlay(alignment: .leading) {
                                Capsule().fill(color).frame(width: max(4, g.size.width * ratio))
                            }
                    }
                    .frame(height: 6)
                    Text(Fmt.percent(share)).font(.caption).foregroundStyle(.secondary).monospacedDigit().frame(width: 36, alignment: .trailing)
                }
            }
            Image(systemName: "chevron.right").font(.caption.weight(.semibold)).foregroundStyle(.tertiary)
        }
        .contentShape(.rect)
        .accessibilityElement(children: .combine)
    }
}
