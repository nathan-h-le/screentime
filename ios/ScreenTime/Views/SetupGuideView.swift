import SwiftUI
import UIKit

struct SetupGuideView: View {
    @Environment(\.openURL) private var openURL
    @State private var copied: String?
    private let saveActionName = L("Save to ScreenTime")

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Text("Apple only lets the Shortcuts app read Screen Time. A small shortcut reads it and passes the numbers to ScreenTime. You set it up once.")
                    .font(.subheadline)
                    .foregroundStyle(.secondary)

                StepCard(number: 1, title: L("Add the daily shortcut")) {
                    if let url = AppConfig.dailyShortcutURL {
                        Text("Tap the button, then tap Add Shortcut.")
                        Button {
                            openURL(url)
                        } label: {
                            Label("Add “\(AppConfig.dailyShortcutName)”", systemImage: "plus.circle.fill")
                        }
                        .buttonStyle(.glassProminent)
                    } else {
                        Text("Copy this request, open Shortcuts, tap + and paste it into the box at the top.")
                        PromptBox(id: "daily", text: AppConfig.dailyShortcutPrompt, copied: $copied)
                        OpenShortcutsButton()
                    }
                    DisclosureGroup("Build it by hand") {
                        VStack(alignment: .leading, spacing: 8) {
                            Bullet(L("In Shortcuts, tap + to create a new shortcut."))
                            Bullet(L("Add the Screen Time action “Get App & Website Activity” and set it to Yesterday."))
                            Bullet(L("Add the action “\(saveActionName)”. It takes the activity as input. Leave Date empty to use yesterday."))
                            Bullet(L("Name the shortcut “\(AppConfig.dailyShortcutName)”."))
                        }
                        .padding(.top, 6)
                    }
                    .font(.subheadline)
                }

                StepCard(number: 2, title: L("Run it once")) {
                    Text("When iOS asks whether the shortcut may use Screen Time data, choose Always Allow. Otherwise the daily run stops to ask.")
                    if let url = AppConfig.runShortcutURL(AppConfig.dailyShortcutName) {
                        Button {
                            openURL(url)
                        } label: {
                            Label("Run now", systemImage: "play.fill")
                        }
                        .buttonStyle(.glass)
                    }
                }

                StepCard(number: 3, title: L("Run it every day")) {
                    Text("Open Shortcuts, go to Automation and tap +. Paste this request into the box, then tap Done.")
                    PromptBox(id: "automation", text: AppConfig.automationPrompt, copied: $copied)
                    OpenShortcutsButton()
                    DisclosureGroup("Set it up by hand") {
                        VStack(alignment: .leading, spacing: 8) {
                            Bullet(L("Automation → + → Time of Day → 9:00, Daily."))
                            Bullet(L("Choose Run Immediately and turn off Notify When Run."))
                            Bullet(L("Pick the shortcut “\(AppConfig.dailyShortcutName)”."))
                        }
                        .padding(.top, 6)
                    }
                    .font(.subheadline)
                }

                StepCard(number: 4, title: L("Optional: bring in the last 28 days")) {
                    Text("iPhone keeps about four weeks of Screen Time. Import it once so your history starts today.")
                    if let url = AppConfig.historyShortcutURL {
                        Button {
                            openURL(url)
                        } label: {
                            Label("Add “\(AppConfig.historyShortcutName)”", systemImage: "clock.arrow.circlepath")
                        }
                        .buttonStyle(.glass)
                    } else {
                        PromptBox(id: "history", text: AppConfig.historyShortcutPrompt, copied: $copied)
                    }
                }

                Text("The request box in Shortcuts needs Apple Intelligence. Without it, use the steps by hand. ScreenTime shows when data last arrived in the Data tab, so you can check that the automation runs.")
                    .font(.footnote)
                    .foregroundStyle(.secondary)
            }
            .padding()
        }
        .background(AppBackground())
        .navigationTitle("Set up the shortcut")
        .navigationBarTitleDisplayMode(.inline)
    }
}

struct StepCard<Content: View>: View {
    var number: Int
    var title: String
    @ViewBuilder var content: Content

    var body: some View {
        Card {
            HStack(spacing: 10) {
                Text(Fmt.int(number))
                    .font(.rounded(.headline, weight: .heavy))
                    .foregroundStyle(.white)
                    .frame(width: 30, height: 30)
                    .background(Palette.accent.gradient, in: .circle)
                Text(title).font(.rounded(.headline))
            }
            VStack(alignment: .leading, spacing: 12) { content }
                .font(.subheadline)
        }
    }
}

struct PromptBox: View {
    var id: String
    var text: String
    @Binding var copied: String?

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(text)
                .font(.footnote.monospaced())
                .textSelection(.enabled)
                .padding(10)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(Palette.cardInner, in: .rect(cornerRadius: 12, style: .continuous))
            Button {
                UIPasteboard.general.string = text
                withAnimation { copied = id }
            } label: {
                Label(copied == id ? L("Copied") : L("Copy request"), systemImage: copied == id ? "checkmark" : "doc.on.doc")
            }
            .buttonStyle(.glassProminent)
            .sensoryFeedback(.success, trigger: copied == id)
        }
    }
}

struct OpenShortcutsButton: View {
    @Environment(\.openURL) private var openURL

    var body: some View {
        Button {
            openURL(AppConfig.shortcutsAppURL)
        } label: {
            Label("Open Shortcuts", systemImage: "arrow.up.forward.app")
        }
        .buttonStyle(.glass)
    }
}

struct Bullet: View {
    var text: String
    init(_ text: String) { self.text = text }

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: 8) {
            Text("•")
            Text(text)
        }
    }
}
