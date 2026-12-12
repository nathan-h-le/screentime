import SwiftUI
import SwiftData
import UniformTypeIdentifiers

nonisolated struct CSVFile: Transferable {
    var rows: [UsageRow]

    static var transferRepresentation: some TransferRepresentation {
        FileRepresentation(exportedContentType: .commaSeparatedText) { file in
            let url = FileManager.default.temporaryDirectory.appendingPathComponent("ScreenTime_\(Day.today).csv")
            try Data(CSV.make(file.rows).utf8).write(to: url, options: .atomic)
            return SentTransferredFile(url)
        }
    }
}

struct DataScreen: View {
    let real: Dataset
    let recordCount: Int
    @Environment(\.modelContext) private var context
    @AppStorage("st.goal") private var goal: Double = 0
    @AppStorage(IconCache.enabledKey) private var iconsFromStore = true
    @AppStorage(ImportStatus.atKey) private var lastAt: Double = 0
    @AppStorage(ImportStatus.infoKey) private var lastInfo: String = ""
    @State private var importing = false
    @State private var message: String?
    @State private var confirmDelete = false

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    NavigationLink {
                        SetupGuideView()
                    } label: {
                        Label("Set up the shortcut", systemImage: "wand.and.stars")
                    }
                    LabeledContent("Last received") {
                        if lastAt > 0 {
                            Text(Date(timeIntervalSince1970: lastAt), format: .relative(presentation: .named))
                        } else {
                            Text("Never")
                        }
                    }
                    if !lastInfo.isEmpty {
                        Text(lastInfo).font(.footnote).foregroundStyle(.secondary)
                    }
                } header: {
                    Text("Shortcut")
                } footer: {
                    Text("A shortcut reads Screen Time on your iPhone and saves it here every day.")
                }

                Section("Your data") {
                    LabeledContent("Entries", value: Fmt.int(recordCount))
                    LabeledContent("Days", value: Fmt.int(real.days.count))
                    if let f = real.first, let l = real.latest {
                        LabeledContent("Range", value: Day.shortLabel(f) + " – " + Day.shortLabel(l))
                    }
                }

                Section {
                    ShareLink(item: CSVFile(rows: real.rows), preview: SharePreview("ScreenTime CSV")) {
                        Label("Export CSV", systemImage: "square.and.arrow.up")
                    }
                    .disabled(recordCount == 0)
                    Button {
                        importing = true
                    } label: {
                        Label("Import CSV file", systemImage: "doc.badge.plus")
                    }
                    PasteButton(payloadType: String.self) { texts in
                        importText(texts.joined(separator: "\n"), source: L("Paste"))
                    }
                } header: {
                    Text("Import and export")
                } footer: {
                    Text("CSV columns: date,app,minutes. Opens in Excel, Numbers and Python.")
                }

                Section {
                    Stepper(value: $goal, in: 0...720, step: 15) {
                        LabeledContent("Daily goal", value: goal > 0 ? Fmt.duration(goal) : L("Off"))
                    }
                } header: {
                    Text("Goal")
                } footer: {
                    Text("Shown as a ring and a line on the charts.")
                }

                Section {
                    Label {
                        Text("Your data stays on this iPhone. There is no account and no server of ours.")
                    } icon: {
                        Image(systemName: "lock.shield")
                    }
                    Toggle(isOn: $iconsFromStore) {
                        Label("App icons from the App Store", systemImage: "app.dashed")
                    }
                } header: {
                    Text("Privacy")
                } footer: {
                    Text("To show icons, app names (not usage times) are looked up in Apple's App Store. Turn this off to show letters instead.")
                }

                Section {
                    Button(role: .destructive) {
                        confirmDelete = true
                    } label: {
                        Label("Delete all data", systemImage: "trash")
                    }
                    .disabled(recordCount == 0)
                }
            }
            .scrollContentBackground(.hidden)
            .background(AppBackground())
            .navigationTitle("Data")
            .fileImporter(isPresented: $importing, allowedContentTypes: [.commaSeparatedText, .plainText, .text]) { result in
                switch result {
                case .success(let url):
                    let scoped = url.startAccessingSecurityScopedResource()
                    defer { if scoped { url.stopAccessingSecurityScopedResource() } }
                    if let text = try? String(contentsOf: url, encoding: .utf8) {
                        importText(text, source: url.lastPathComponent)
                    } else {
                        message = L("Couldn't read this file.")
                    }
                case .failure(let error):
                    message = error.localizedDescription
                }
            }
            .confirmationDialog("Delete all data?", isPresented: $confirmDelete, titleVisibility: .visible) {
                Button("Delete", role: .destructive) {
                    do {
                        try UsageWriter.deleteAll(context: context)
                        message = L("All data deleted.")
                    } catch {
                        message = error.localizedDescription
                    }
                }
            } message: {
                Text("This can't be undone. Export a CSV first if you want a copy.")
            }
            .alert("ScreenTime", isPresented: Binding(get: { message != nil }, set: { if !$0 { message = nil } })) {
                Button("OK") {}
            } message: {
                Text(message ?? "")
            }
        }
    }

    private func importText(_ text: String, source: String) {
        let r = CSV.parse(text)
        guard !r.rows.isEmpty else {
            message = L("No valid rows found. Expected columns: date,app,minutes.")
            return
        }
        do {
            let s = try UsageWriter.save(r.rows, source: source, context: context)
            var m = s.message
            if !r.errors.isEmpty {
                m += " " + L("\(Fmt.int(r.errors.count)) lines skipped (first: line \(Fmt.int(r.errors[0].line)), \(r.errors[0].reason)).")
            }
            message = m
        } catch {
            message = error.localizedDescription
        }
    }
}
