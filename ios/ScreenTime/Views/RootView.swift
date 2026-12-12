import SwiftUI
import SwiftData

enum AppTab: Hashable { case overview, apps, data }

struct RootView: View {
    @Query(sort: \UsageRecord.day) private var records: [UsageRecord]
    @AppStorage("st.onboarded") private var onboarded = false
    @State private var tab: AppTab = .overview

    var body: some View {
        let real = Dataset(records.map(\.row))
        let isSample = real.isEmpty
        let data = isSample ? Dataset(Sample.rows()) : real

        TabView(selection: $tab) {
            Tab("Overview", systemImage: "chart.pie.fill", value: AppTab.overview) {
                OverviewScreen(data: data, isSample: isSample)
            }
            Tab("Apps", systemImage: "square.stack.3d.up.fill", value: AppTab.apps) {
                AppsScreen(data: data, isSample: isSample)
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
            case "data": tab = .data
            default: break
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
