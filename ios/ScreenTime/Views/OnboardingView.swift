import SwiftUI

struct OnboardingView: View {
    var onSetup: () -> Void
    var onSkip: () -> Void
    @State private var page = 0

    private var pages: [(String, String, String)] {
        [
            ("hourglass", L("Keep your Screen Time history"),
             L("iPhone keeps only about four weeks of Screen Time. ScreenTime keeps it as long as you like, with charts and CSV export.")),
            ("square.on.square.badge.person.crop", L("Connected through Shortcuts"),
             L("A small shortcut reads Screen Time each day and passes it here. Setup takes about a minute.")),
            ("lock.shield", L("Private by design"),
             L("No account and no server. Your data stays on this iPhone.")),
        ]
    }

    var body: some View {
        VStack(spacing: 24) {
            TabView(selection: $page) {
                ForEach(pages.indices, id: \.self) { i in
                    let p = pages[i]
                    VStack(spacing: 18) {
                        Image(systemName: p.0)
                            .font(.system(size: 64, weight: .semibold))
                            .foregroundStyle(Palette.series[[0, 6, 2][i]].gradient)
                            .frame(height: 90)
                        Text(p.1).font(.rounded(.title, weight: .heavy)).multilineTextAlignment(.center)
                        Text(p.2).font(.body).foregroundStyle(.secondary).multilineTextAlignment(.center)
                    }
                    .padding(.horizontal, 32)
                    .tag(i)
                }
            }
            .tabViewStyle(.page(indexDisplayMode: .always))
            .indexViewStyle(.page(backgroundDisplayMode: .always))

            VStack(spacing: 10) {
                Button {
                    if page < pages.count - 1 { withAnimation { page += 1 } } else { onSetup() }
                } label: {
                    Text(page < pages.count - 1 ? L("Continue") : L("Set up the shortcut"))
                        .font(.headline)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 6)
                }
                .buttonStyle(.glassProminent)
                Button("Look around with sample data", action: onSkip)
                    .font(.subheadline)
            }
            .padding(.horizontal, 24)
            .padding(.bottom, 16)
        }
        .padding(.top, 40)
        .background(AppBackground())
    }
}
