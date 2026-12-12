import SwiftUI
import Charts

enum AppRange: Int, CaseIterable, Identifiable {
    case d7 = 7, d28 = 28, d90 = 90, all = 0
    var id: Int { rawValue }
    var title: String {
        switch self {
        case .d7: L("7 days")
        case .d28: L("28 days")
        case .d90: L("90 days")
        case .all: L("All")
        }
    }

    func span(_ data: Dataset) -> Span {
        let end = data.latest ?? Day.today
        let start = self == .all ? (data.first ?? end) : Day.add(end, -(rawValue - 1))
        return Span(start: start, end: end, days: Day.range(start, end))
    }
}

struct AppsScreen: View {
    let data: Dataset
    let isSample: Bool
    var rules: [GoalRule] = []
    @State private var range: AppRange = .d28
    @State private var query = ""

    var body: some View {
        let span = range.span(data)
        let stats = data.stats(span)
        let list = stats.apps.filter { query.isEmpty || $0.app.localizedCaseInsensitiveContains(query) }
        NavigationStack {
            ScrollView {
                LazyVStack(spacing: 12) {
                    if isSample { SampleBanner() }
                    Picker("Time range", selection: $range) {
                        ForEach(AppRange.allCases) { Text($0.title).tag($0) }
                    }
                    .pickerStyle(.segmented)

                    if list.isEmpty {
                        ContentUnavailableView.search(text: query)
                    }
                    ForEach(list) { a in
                        NavigationLink(value: a.app) {
                            AppSummaryRow(data: data, app: a, days: span.days, dataDays: stats.dataDays)
                        }
                        .buttonStyle(.plain)
                    }
                }
                .padding(.horizontal)
                .padding(.bottom, 24)
            }
            .background(AppBackground())
            .navigationTitle("Apps")
            .searchable(text: $query, prompt: Text("Search apps and websites"))
            .navigationDestination(for: String.self) { app in
                AppDetailView(data: data, app: app, goal: rules.first { $0.app == app })
            }
        }
    }
}

struct DayValue: Identifiable {
    var day: String
    var date: Date
    var minutes: Double
    var id: String { day }
}

struct AppSummaryRow: View {
    let data: Dataset
    let app: AppTotal
    let days: [String]
    let dataDays: Int

    var body: some View {
        let recent = days.suffix(28).compactMap { d in Day.date(d).map { DayValue(day: d, date: $0, minutes: data.minutes(app.app, d)) } }
        let color = data.color(app.app)
        HStack(spacing: 12) {
            AppBadge(app: app.app, color: color, size: 40)
            VStack(alignment: .leading, spacing: 3) {
                Text(app.app).font(.subheadline.weight(.semibold)).lineLimit(2)
                Text("\(Fmt.duration(dataDays > 0 ? app.minutes / Double(dataDays) : 0)) per day")
                    .font(.footnote).foregroundStyle(.secondary)
            }
            Spacer(minLength: 8)
            Chart(recent) { v in
                AreaMark(x: .value("Day", v.date), y: .value("Minutes", v.minutes))
                    .interpolationMethod(.catmullRom)
                    .foregroundStyle(color.opacity(0.18).gradient)
                LineMark(x: .value("Day", v.date), y: .value("Minutes", v.minutes))
                    .interpolationMethod(.catmullRom)
                    .lineStyle(StrokeStyle(lineWidth: 2, lineCap: .round))
                    .foregroundStyle(color)
            }
            .chartXAxis(.hidden)
            .chartYAxis(.hidden)
            .frame(width: 84, height: 34)
            .accessibilityHidden(true)
        }
        .padding(14)
        .background(Palette.card, in: .rect(cornerRadius: 20, style: .continuous))
        .contentShape(.rect)
        .accessibilityElement(children: .combine)
    }
}

struct AppDetailView: View {
    let data: Dataset
    let app: String
    var goal: GoalRule?
    @State private var range: AppRange = .d28
    @State private var selected: Date?
    @State private var showEditor = false

    var body: some View {
        let span = range.span(data)
        let stats = data.stats(span)
        let values = span.days.compactMap { d in Day.date(d).map { DayValue(day: d, date: $0, minutes: data.minutes(app, d)) } }
        let total = values.reduce(0) { $0 + $1.minutes }
        let usedDays = values.filter { $0.minutes > 0 }.count
        let avg = stats.dataDays > 0 ? total / Double(stats.dataDays) : 0
        let peak = values.max(by: { $0.minutes < $1.minutes })
        let share = stats.total > 0 ? total / stats.total : 0
        let color = data.color(app)
        let selDay = selected.map { Day.key($0) }

        ScrollView {
            VStack(spacing: 16) {
                HStack(spacing: 14) {
                    AppBadge(app: app, color: color, size: 56)
                    VStack(alignment: .leading, spacing: 2) {
                        Text(app).font(.rounded(.title2, weight: .heavy)).lineLimit(2)
                        Text("\(Fmt.percent(share)) of your screen time").font(.subheadline).foregroundStyle(.secondary)
                    }
                    Spacer()
                }

                Picker("Time range", selection: $range) {
                    ForEach(AppRange.allCases) { Text($0.title).tag($0) }
                }
                .pickerStyle(.segmented)

                Card {
                    HStack(alignment: .top) {
                        Metric(title: L("Daily average"), value: Fmt.duration(avg))
                        Metric(title: L("Total"), value: Fmt.duration(total))
                        Metric(title: L("Days used"), value: Fmt.int(usedDays))
                    }
                }

                Card(title: L("Trend"), subtitle: L("Touch and drag across the chart to see each day")) {
                    Chart {
                        ForEach(values) { v in
                            AreaMark(x: .value("Day", v.date, unit: .day), y: .value("Minutes", v.minutes))
                                .interpolationMethod(.catmullRom)
                                .foregroundStyle(LinearGradient(colors: [color.opacity(0.35), color.opacity(0.02)], startPoint: .top, endPoint: .bottom))
                            LineMark(x: .value("Day", v.date, unit: .day), y: .value("Minutes", v.minutes))
                                .interpolationMethod(.catmullRom)
                                .lineStyle(StrokeStyle(lineWidth: 2, lineCap: .round))
                                .foregroundStyle(color)
                        }
                        if avg > 0 {
                            RuleMark(y: .value("Average", avg))
                                .lineStyle(StrokeStyle(lineWidth: 1, dash: [4, 4]))
                                .foregroundStyle(.secondary)
                        }
                        if let goal {
                            RuleMark(y: .value("Goal", goal.minutes))
                                .lineStyle(StrokeStyle(lineWidth: 1.5))
                                .foregroundStyle(goal.kind == .limit ? Palette.warn : Palette.good)
                                .annotation(position: .top, alignment: .trailing) {
                                    Text(goal.kind == .limit ? L("Limit") : L("Target")).font(.caption2).foregroundStyle(.secondary)
                                }
                        }
                        if let d = selDay, let v = values.first(where: { $0.day == d }) {
                            RuleMark(x: .value("Selected", v.date, unit: .day))
                                .foregroundStyle(Color.secondary.opacity(0.4))
                                .annotation(position: .top, spacing: 4, overflowResolution: .init(x: .fit(to: .chart), y: .disabled)) {
                                    VStack(spacing: 2) {
                                        Text(Day.longLabel(v.day)).font(.caption2)
                                        Text(Fmt.duration(v.minutes)).font(.rounded(.caption, weight: .heavy))
                                    }
                                    .padding(6)
                                    .background(Palette.card, in: .rect(cornerRadius: 10, style: .continuous))
                                    .shadow(color: .black.opacity(0.12), radius: 6, y: 2)
                                }
                            PointMark(x: .value("Selected", v.date, unit: .day), y: .value("Minutes", v.minutes))
                                .symbolSize(70)
                                .foregroundStyle(color)
                        }
                    }
                    .chartXSelection(value: $selected)
                    .chartYAxis {
                        AxisMarks(position: .leading, values: .stride(by: Fmt.axisStep(forMax: max(goal?.minutes ?? 0, peak?.minutes ?? 0)))) { v in
                            AxisGridLine(stroke: StrokeStyle(lineWidth: 0.5)).foregroundStyle(.quaternary)
                            AxisValueLabel { if let m = v.as(Double.self) { Text(Fmt.axis(m)) } }
                        }
                    }
                    .chartXAxis {
                        AxisMarks(values: .automatic(desiredCount: 5)) { v in
                            AxisValueLabel { if let d = v.as(Date.self) { Text(Day.shortLabel(Day.key(d))) } }
                        }
                    }
                    .frame(height: 220)
                    .padding(.top, 30)
                }

                if let goal {
                    GoalCard(report: GoalEngine.report(goal, data: data, days: span.days), color: color, showsName: false)
                } else {
                    Card {
                        Button {
                            showEditor = true
                        } label: {
                            Label("Set a goal for this app", systemImage: "target")
                        }
                    }
                }

                WeekdayCard(averages: data.weekdayAverages(span.days, app: app),
                            subtitle: L("Average per weekday, counting only days with data"),
                            color: color)

                if let peak, peak.minutes > 0 {
                    Card {
                        HStack(spacing: 12) {
                            Image(systemName: "trophy.fill").font(.title2).foregroundStyle(color)
                            VStack(alignment: .leading, spacing: 2) {
                                Text("Most in one day").font(.footnote).foregroundStyle(.secondary)
                                Text(Fmt.duration(peak.minutes)).font(.rounded(.headline))
                                Text(Day.longLabel(peak.day)).font(.footnote).foregroundStyle(.secondary)
                            }
                        }
                    }
                }
            }
            .padding(.horizontal)
            .padding(.bottom, 24)
        }
        .background(AppBackground())
        .navigationTitle(app)
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            if goal != nil {
                Button("Edit goal", systemImage: "target") { showEditor = true }
            }
        }
        .sheet(isPresented: $showEditor) {
            GoalEditor(data: data, initial: goal ?? GoalRule(app: app, kind: .limit, minutes: 60), isNew: goal == nil, lockApp: true)
        }
    }
}

struct Metric: View {
    var title: String
    var value: String

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(title).font(.caption).foregroundStyle(.secondary)
            Text(value).font(.rounded(.headline)).minimumScaleFactor(0.7).lineLimit(1)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .combine)
    }
}
