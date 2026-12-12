import SwiftUI
import SwiftData

enum AppTab: Hashable { case overview, apps, goals, data }

struct RootView: View {
    @Query(sort: \UsageRecord.day) private var records: [UsageRecord]
    @Query(sort: \AppGoal.createdAt) private var goals: [AppGoal]
    @AppStorage("st.onboarded") private var onboarded = false
    @State private var tab: AppTab = .overview
    @Environment(\.modelContext) private var context

    var body: some View {
        let real = Dataset(records.map(\.row))
        let isSample = real.isEmpty
        let data = isSample ? Dataset(Sample.rows()) : real
        let rules = goals.map(\.rule)

        TabView(selection: $tab) {
            Tab("Overview", systemImage: "chart.pie.fill", value: AppTab.overview) {
                OverviewScreen(data: data, isSample: isSample, rules: rules)
            }
            Tab("Apps", systemImage: "square.stack.3d.up.fill", value: AppTab.apps) {
                AppsScreen(data: data, isSample: isSample, rules: rules)
            }
            Tab("Goals", systemImage: "target", value: AppTab.goals) {
                GoalsScreen(data: data, isSample: isSample, goals: goals)
            }
            Tab("Data", systemImage: "tray.full.fill", value: AppTab.data) {
                DataScreen(real: real, recordCount: records.count)
            }
        }
        .tint(Palette.accent)
        .onAppear {
            // Chỉ dùng khi chụp màn hình tự động: -stStartTab apps|data
            switch UserDefaults.standard.string(forKey: "stStartTab") {
            case "apps": tab = .apps
            case "goals": tab = .goals
            case "data": tab = .data
            default: break
            }
            // Chỉ dùng khi chụp màn hình tự động: -stDemoGoals YES tạo vài mục tiêu mẫu
            if UserDefaults.standard.bool(forKey: "stDemoGoals") && goals.isEmpty {
                context.insert(AppGoal(app: "YouTube", kind: .limit, minutes: 60))
                context.insert(AppGoal(app: "Instagram", kind: .limit, minutes: 45))
                context.insert(AppGoal(app: "Spotify", kind: .target, minutes: 15))
                context.insert(AppGoal(app: "Notes", kind: .target, minutes: 5))
                try? context.save()
            }
        }
        .sheet(isPresented: Binding(get: { !onboarded }, set: { if !$0 { onboarded = true } })) {
            OnboardingView(onSetup: {
                onboarded = true
                tab = .data
            }, onSkip: {
                onboarded = true
            })
            .interactiveDismissDisabled()
        }
    }
}
