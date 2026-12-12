import SwiftUI
import UIKit

/// Tải và lưu đệm icon app từ App Store (iTunes Search API, không cần khoá).
/// Ảnh lưu ở thư mục Caches; link (hoặc "không thấy") lưu trong UserDefaults để mỗi tên chỉ tra một lần.
@MainActor
@Observable
final class IconCache {
    static let shared = IconCache()
    static let enabledKey = "st.iconsFromAppStore"
    private static let mapKey = "st.iconURLs"
    private static let retryMiss: TimeInterval = 7 * 24 * 3600

    private(set) var images: [String: UIImage] = [:]
    @ObservationIgnored private var queue: [String] = []
    @ObservationIgnored private var queued: Set<String> = []
    @ObservationIgnored private var running = false
    @ObservationIgnored private var map: [String: [String: Double]] // tên → ["u": 1 nếu có ảnh, "t": thời điểm]

    private init() {
        map = UserDefaults.standard.dictionary(forKey: Self.mapKey) as? [String: [String: Double]] ?? [:]
    }

    static var enabled: Bool { UserDefaults.standard.object(forKey: enabledKey) as? Bool ?? true }

    func image(for app: String) -> UIImage? { images[app] }

    func request(_ app: String) {
        guard images[app] == nil, !queued.contains(app) else { return }
        if let img = loadDisk(app) {
            images[app] = img
            return
        }
        guard Self.enabled, IconMatch.system[app] == nil, !IconMatch.isDomain(app) else { return }
        if let m = map[app], m["u"] == 0, Date().timeIntervalSince1970 - (m["t"] ?? 0) < Self.retryMiss { return }
        queued.insert(app)
        queue.append(app)
        if !running {
            running = true
            Task { await pump() }
        }
    }

    /// Apple giới hạn khoảng 20 lượt/phút: tra lần lượt, cách nhau một chút.
    private func pump() async {
        while !queue.isEmpty {
            let app = queue.removeFirst()
            await fetch(app)
            queued.remove(app)
            try? await Task.sleep(for: .milliseconds(400))
        }
        running = false
    }

    private struct Response: Decodable {
        struct Hit: Decodable {
            let trackName: String
            let artworkUrl100: String?
        }
        let results: [Hit]
    }

    private func fetch(_ app: String) async {
        do {
            // 1) Có trong danh sách sẵn: tra theo bundle ID (chính xác). 2) Không có hoặc mã sai: tìm theo tên.
            var art: String?
            if let bundle = AppCatalog.bundle(for: app), let url = IconMatch.lookupURL(bundle: bundle) {
                art = IconMatch.bigger(try await search(url).first?.artworkUrl100)
            }
            if art == nil, let url = IconMatch.searchURL(app) {
                art = IconMatch.pick(app, try await search(url).map { ($0.trackName, $0.artworkUrl100) })
            }
            guard let art, let artURL = URL(string: art) else {
                remember(app, found: false)
                return
            }
            let (imgData, _) = try await URLSession.shared.data(from: artURL)
            guard let img = UIImage(data: imgData) else { return }
            try? imgData.write(to: file(app), options: .atomic)
            images[app] = img
            remember(app, found: true)
        } catch {
            // Lỗi mạng: không ghi nhớ, lần sau thử lại.
        }
    }

    private func search(_ url: URL) async throws -> [Response.Hit] {
        let (data, _) = try await URLSession.shared.data(from: url)
        return try JSONDecoder().decode(Response.self, from: data).results
    }

    private func remember(_ app: String, found: Bool) {
        map[app] = ["u": found ? 1 : 0, "t": Date().timeIntervalSince1970]
        UserDefaults.standard.set(map, forKey: Self.mapKey)
    }

    private func file(_ app: String) -> URL {
        let dir = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0].appendingPathComponent("AppIcons", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let safe = Data(app.utf8).base64EncodedString().replacingOccurrences(of: "/", with: "_")
        return dir.appendingPathComponent(safe + ".img")
    }

    private func loadDisk(_ app: String) -> UIImage? {
        guard map[app]?["u"] == 1, let data = try? Data(contentsOf: file(app)) else { return nil }
        return UIImage(data: data)
    }
}

/// Icon cạnh tên app: icon thật nếu tìm được, nếu không thì ô màu có chữ cái đầu.
struct AppBadge: View {
    var app: String
    var color: Color
    var size: CGFloat = 32

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: size * 0.225, style: .continuous)
        Group {
            if let s = IconMatch.system[app] {
                Image(systemName: s.symbol)
                    .font(.system(size: size * 0.5, weight: .semibold))
                    .foregroundStyle(Color(uiColor: UIColor(hex: s.fg)))
                    .frame(width: size, height: size)
                    .background(LinearGradient(colors: [Color(uiColor: UIColor(hex: s.top)), Color(uiColor: UIColor(hex: s.bottom))],
                                               startPoint: .top, endPoint: .bottom), in: shape)
            } else if IconMatch.isDomain(app) {
                letter
                    .foregroundStyle(.white)
                    .frame(width: size, height: size)
                    .background(Color(uiColor: .systemGray2), in: .circle)
            } else if let img = IconCache.shared.image(for: app) {
                Image(uiImage: img)
                    .resizable()
                    .interpolation(.high)
                    .frame(width: size, height: size)
                    .clipShape(shape)
            } else {
                letter
                    .foregroundStyle(.white)
                    .frame(width: size, height: size)
                    .background(color.gradient, in: shape)
            }
        }
        .overlay(shape.strokeBorder(Color.primary.opacity(0.08), lineWidth: 0.5))
        .task(id: app) { IconCache.shared.request(app) }
        .accessibilityHidden(true)
    }

    private var letter: some View {
        Text(String(app.trimmingCharacters(in: .whitespaces).prefix(1)).uppercased())
            .font(.system(size: size * 0.45, weight: .bold, design: .rounded))
    }
}
