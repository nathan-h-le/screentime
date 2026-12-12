import SwiftUI
import SwiftData
import Charts

/// Mục tiêu theo app: app "xấu" có giới hạn (dùng ít là đạt), app "tốt" có mức tối thiểu (dùng đủ là đạt).
struct GoalsScreen: View {
    let data: Dataset
    let isSample: Bool
    let goals: [AppGoal]
    @State private var range: AppRange = .d28
    @State private var editing: GoalRule?
    @State private var creating = false

    var body: some View {
        let span = range.span(data)
        let rules = goals.map(\.rule)
        let reports = rules.map { GoalEngine.report($0, data: data, days: span.days) }
        NavigationStack {
            ScrollView {
                VStack(spacing: 16) {
                    if isSample { SampleBanner() }
                    if rules.isEmpty {
                        GoalsEmptyCard(suggestions: GoalEngine.suggestions(data, existing: []),
                                       add: { creating = true },
                                       pick: { editing = $0 })
                    } else {
                        Picker("Time range", selection: $range) {
                            ForEach([AppRange.d7, .d28, .d90]) { Text($0.title).tag($0) }
                        }
                        .pickerStyle(.segmented)

                        GoalSummaryCard(data: data, rules: rules, reports: reports, days: span.days)
                        if let latest = data.latest {
                            LatestDayGoalsCard(data: data, rules: rules, day: latest) { editing = $0 }
                        }
                        let limits = reports.filter { $0.rule.kind == .limit }
                        let targets = reports.filter { $0.rule.kind == .target }
                        if !limits.isEmpty {
                            SectionHeader(title: L("Limits"), subtitle: L("Apps to use less"), symbol: GoalKind.limit.symbol)
                            ForEach(limits) { r in
                                Button { editing = r.rule } label: { GoalCard(report: r, color: data.color(r.rule.app)) }
                                    .buttonStyle(.plain)
                            }
                        }
                        if !targets.isEmpty {
                            SectionHeader(title: L("Targets"), subtitle: L("Apps to use more"), symbol: GoalKind.target.symbol)
                            ForEach(targets) { r in
                                Button { editing = r.rule } label: { GoalCard(report: r, color: data.color(r.rule.app)) }
                                    .buttonStyle(.plain)
                            }
                        }
                    }
                }
                .padding(.horizontal)
                .padding(.bottom, 24)
            }
            .background(AppBackground())
            .navigationTitle("Goals")
            .toolbar {
                Button("Add goal", systemImage: "plus") { creating = true }
            }
            .sheet(isPresented: $creating) {
                GoalEditor(data: data, initial: GoalRule(app: "", kind: .limit, minutes: 60), isNew: true)
            }
            .sheet(item: $editing) { rule in
                GoalEditor(data: data, initial: rule, isNew: !goals.contains { $0.app == rule.app })
            }
        }
    }
}

struct SectionHeader: View {
    var title: String
    var subtitle: String
    var symbol: String

    var body: some View {
        HStack(spacing: 8) {
            Image(systemName: symbol).foregroundStyle(.secondary)
            Text(title).font(.rounded(.title3))
            Text(subtitle).font(.footnote).foregroundStyle(.secondary)
            Spacer()
        }
        .padding(.top, 4)
    }
}

struct GoalsEmptyCard: View {
    var suggestions: [GoalRule]
    var add: () -> Void
    var pick: (GoalRule) -> Void

    var body: some View {
        Card(title: L("Use your iPhone on purpose"), subtitle: L("Pick apps to use less and apps to use more, then set a daily time for each.")) {
            VStack(alignment: .leading, spacing: 10) {
                Label { Text(GoalKind.limit.explanation) } icon: { Image(systemName: GoalKind.limit.symbol).foregroundStyle(Palette.warn) }
                Label { Text(GoalKind.target.explanation) } icon: { Image(systemName: GoalKind.target.symbol).foregroundStyle(Palette.good) }
            }
            .font(.subheadline)
            Button(action: add) {
                Label("Add goal", systemImage: "plus").frame(maxWidth: .infinity)
            }
            .buttonStyle(.glassProminent)
            if !suggestions.isEmpty {
                Text("Suggestions from your most used apps").font(.footnote).foregroundStyle(.secondary)
                ForEach(suggestions) { s in
                    Button { pick(s) } label: {
                        HStack {
                            Image(systemName: s.kind.symbol)
                            Text(s.app).lineLimit(1)
                            Spacer()
                            Text("≤ \(Fmt.duration(s.minutes))").foregroundStyle(.secondary)
                        }
                        .font(.subheadline)
                    }
                    .buttonStyle(.glass)
                }
            }
        }
    }
}

struct GoalSummaryCard: View {
    let data: Dataset
    let rules: [GoalRule]
    let reports: [GoalReport]
    let days: [String]

    var body: some View {
        let scores = GoalEngine.dailyScores(rules, data: data, days: days)
        let met = reports.reduce(0) { $0 + $1.passed }
        let total = reports.reduce(0) { $0 + $1.days.count }
        let rate = total > 0 ? Double(met) / Double(total) : 0
        let perfectDays = scores.filter { $0.met == $0.total }.count
        let streak = GoalEngine.perfectStreak(rules, data: data)
        Card {
            HStack(spacing: 16) {
                ZStack {
                    Circle().stroke(Palette.cardInner, lineWidth: 12)
                    Circle().trim(from: 0, to: rate)
                        .stroke(Palette.good, style: StrokeStyle(lineWidth: 12, lineCap: .round))
                        .rotationEffect(.degrees(-90))
                    Text(Fmt.percent(rate)).font(.rounded(.title3, weight: .heavy)).monospacedDigit()
                }
                .frame(width: 92, height: 92)
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(L("Goals met \(Fmt.percent(rate)) of the time"))
                VStack(alignment: .leading, spacing: 6) {
                    Text("On track").font(.subheadline).foregroundStyle(.secondary)
                    Text("\(Fmt.int(met)) of \(Fmt.int(total)) goal-days met").font(.rounded(.headline))
                    Label("\(Fmt.int(perfectDays)) perfect days", systemImage: "star.fill").font(.footnote)
                    if streak >= 2 {
                        Label("\(Fmt.int(streak))-day perfect streak", systemImage: "flame.fill").font(.footnote)
                    }
                }
                Spacer(minLength: 0)
            }
            if scores.count > 1 {
                Chart(scores) { s in
                    BarMark(x: .value("Day", Day.date(s.day) ?? Date(), unit: .day), y: .value("Met", s.ratio))
                        .foregroundStyle(s.met == s.total ? Palette.good : Palette.good.opacity(0.4))
                        .cornerRadius(3)
                }
                .chartYScale(domain: 0...1)
                .chartYAxis(.hidden)
                .chartXAxis {
                    AxisMarks(values: .automatic(desiredCount: 5)) { v in
                        AxisValueLabel { if let d = v.as(Date.self) { Text(Day.shortLabel(Day.key(d))) } }
                    }
                }
                .frame(height: 70)
                .accessibilityLabel("Share of goals met per day")
            }
        }
    }
}

/// Ngày mới nhất có dữ liệu: từng mục tiêu đạt hay không, kèm thanh tiến độ.
struct LatestDayGoalsCard: View {
    let data: Dataset
    let rules: [GoalRule]
    let day: String
    var onTap: (GoalRule) -> Void

    var body: some View {
        let met = rules.filter { $0.passes(data.minutes($0.app, day)) }.count
        Card(title: Day.longLabel(day), subtitle: L("\(Fmt.int(met)) of \(Fmt.int(rules.count)) goals met")) {
            VStack(spacing: 14) {
                ForEach(rules) { r in
                    Button { onTap(r) } label: {
                        GoalProgressRow(rule: r, used: data.minutes(r.app, day), color: data.color(r.app))
                    }
                    .buttonStyle(.plain)
                }
            }
        }
    }
}

struct GoalProgressRow: View {
    var rule: GoalRule
    var used: Double
    var color: Color

    var body: some View {
        let ok = rule.passes(used)
        let p = rule.progress(used)
        let tint = ok ? Palette.good : Palette.warn
        HStack(spacing: 12) {
            AppBadge(app: rule.app, color: color)
            VStack(alignment: .leading, spacing: 5) {
                HStack {
                    Text(rule.app).font(.subheadline.weight(.semibold)).lineLimit(1)
                    Spacer(minLength: 6)
                    Text("\(Fmt.short(used)) / \(Fmt.short(rule.minutes))").font(.footnote).monospacedDigit().foregroundStyle(.secondary)
                }
                GeometryReader { g in
                    ZStack(alignment: .leading) {
                        Capsule().fill(Palette.cardInner)
                        Capsule().fill(tint).frame(width: max(4, g.size.width * min(p, 1)))
                    }
                }
                .frame(height: 6)
            }
            Image(systemName: ok ? "checkmark.circle.fill" : "xmark.circle.fill")
                .font(.title3)
                .foregroundStyle(tint)
        }
        .contentShape(.rect)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(rule.app): \(Fmt.duration(used)) / \(Fmt.duration(rule.minutes)), \(ok ? L("met") : L("not met"))")
    }
}

struct GoalCard: View {
    let report: GoalReport
    let color: Color
    var showsName = true

    var body: some View {
        let r = report.rule
        let sign = r.kind == .limit ? "≤" : "≥"
        let recent = Array(report.days.suffix(14))
        Card {
            HStack(spacing: 12) {
                if showsName { AppBadge(app: r.app, color: color, size: 40) }
                VStack(alignment: .leading, spacing: 2) {
                    Text(showsName ? r.app : r.kind.title).font(.rounded(.headline)).lineLimit(1)
                    Label("\(r.kind.title) \(sign) \(Fmt.duration(r.minutes))", systemImage: r.kind.symbol)
                        .font(.footnote).foregroundStyle(.secondary)
                }
                Spacer()
                VStack(alignment: .trailing, spacing: 0) {
                    Text(Fmt.percent(report.rate)).font(.rounded(.title2, weight: .heavy)).monospacedDigit()
                    Text("\(Fmt.int(report.passed))/\(Fmt.int(report.days.count)) days").font(.caption).foregroundStyle(.secondary)
                }
            }
            HStack(spacing: 4) {
                ForEach(recent) { d in
                    Image(systemName: d.passed ? "checkmark.circle.fill" : "xmark.circle.fill")
                        .font(.system(size: 15))
                        .foregroundStyle(d.passed ? Palette.good : Palette.warn.opacity(0.85))
                        .frame(maxWidth: .infinity)
                        .accessibilityLabel("\(Day.longLabel(d.day)): \(d.passed ? L("met") : L("not met"))")
                }
            }
            HStack {
                Metric(title: L("Current streak"), value: L("\(Fmt.int(report.currentStreak)) days"))
                Metric(title: L("Best streak"), value: L("\(Fmt.int(report.bestStreak)) days"))
                Metric(title: L("Average"), value: Fmt.duration(report.average))
            }
        }
    }
}

struct GoalEditor: View {
    let data: Dataset
    let initial: GoalRule
    let isNew: Bool
    var lockApp = false
    @Environment(\.dismiss) private var dismiss
    @Environment(\.modelContext) private var context
    @Query private var goals: [AppGoal]
    @State private var app = ""
    @State private var kind: GoalKind = .limit
    @State private var minutes: Double = 60
    @State private var confirmDelete = false

    var body: some View {
        let name = app.trimmingCharacters(in: .whitespaces)
        let matches = data.allApps.map(\.app).filter { name.isEmpty || $0.localizedCaseInsensitiveContains(name) }.prefix(8)
        let end = data.latest ?? Day.today
        let days = Day.range(Day.add(end, -27), end)
        let preview = name.isEmpty ? nil : GoalEngine.report(GoalRule(app: name, kind: kind, minutes: minutes), data: data, days: days)
        NavigationStack {
            Form {
                Section("App or website") {
                    if lockApp || !isNew {
                        Text(name).font(.headline)
                    } else {
                        TextField("Name, e.g. Facebook", text: $app)
                            .textInputAutocapitalization(.never)
                            .autocorrectionDisabled()
                        ForEach(Array(matches), id: \.self) { a in
                            if a != name {
                                Button {
                                    app = a
                                } label: {
                                    HStack {
                                        AppBadge(app: a, color: data.color(a), size: 24)
                                        Text(a).foregroundStyle(.primary)
                                    }
                                }
                            }
                        }
                    }
                }

                Section {
                    Picker("Type", selection: $kind) {
                        ForEach(GoalKind.allCases) { Label($0.title, systemImage: $0.symbol).tag($0) }
                    }
                    .pickerStyle(.segmented)
                } footer: {
                    Text(kind.explanation)
                }

                Section("Daily time") {
                    Stepper(value: $minutes, in: 5...720, step: 5) {
                        Text(Fmt.duration(minutes)).font(.rounded(.title3)).monospacedDigit()
                    }
                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack {
                            ForEach([15.0, 30, 60, 90, 120, 180, 300], id: \.self) { m in
                                Button(Fmt.short(m)) { minutes = m }
                                    .buttonStyle(.glass)
                                    .tint(minutes == m ? Palette.accent : nil)
                            }
                        }
                    }
                }

                if let preview, !preview.days.isEmpty {
                    Section("Last 28 days") {
                        LabeledContent("Average use", value: Fmt.duration(preview.average))
                        LabeledContent("Days you would have met it", value: "\(Fmt.int(preview.passed))/\(Fmt.int(preview.days.count))")
                    }
                }

                if !isNew {
                    Section {
                        Button("Delete goal", role: .destructive) { confirmDelete = true }
                    }
                }
            }
            .navigationTitle(isNew ? L("New goal") : L("Edit goal"))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Save") { save(name) }.disabled(name.isEmpty)
                }
            }
            .confirmationDialog("Delete this goal?", isPresented: $confirmDelete, titleVisibility: .visible) {
                Button("Delete", role: .destructive) { delete() }
            }
        }
        .onAppear {
            app = initial.app
            kind = initial.kind
            minutes = initial.minutes
        }
    }

    private func save(_ name: String) {
        if let g = goals.first(where: { $0.app == name }) {
            g.kind = kind
            g.minutes = minutes
        } else {
            context.insert(AppGoal(app: name, kind: kind, minutes: minutes))
        }
        try? context.save()
        dismiss()
    }

    private func delete() {
        for g in goals where g.app == initial.app { context.delete(g) }
        try? context.save()
        dismiss()
    }
}
