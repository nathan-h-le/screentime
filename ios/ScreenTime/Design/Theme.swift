import SwiftUI
import UIKit

extension UIColor {
    convenience init(hex: UInt32, alpha: CGFloat = 1) {
        self.init(red: CGFloat((hex >> 16) & 0xFF) / 255, green: CGFloat((hex >> 8) & 0xFF) / 255,
                  blue: CGFloat(hex & 0xFF) / 255, alpha: alpha)
    }
}

enum Palette {
    static func dynamic(_ light: UInt32, _ dark: UInt32) -> Color {
        Color(uiColor: UIColor { $0.userInterfaceStyle == .dark ? UIColor(hex: dark) : UIColor(hex: light) })
    }

    /// 8 màu phân loại, cùng bộ với bản web (đã kiểm tra phân biệt được với người mù màu, từng cặp liền kề).
    static let series: [Color] = [
        dynamic(0x257DE0, 0x338CED), // xanh dương
        dynamic(0xF47230, 0xE76624), // cam
        dynamic(0x00B894, 0x00A888), // xanh ngọc
        dynamic(0xF2A600, 0xD28E05), // vàng
        dynamic(0xEE7FAC, 0xE24D8B), // hồng
        dynamic(0x008A17, 0x0AAC23), // xanh lá
        dynamic(0x6A4CE2, 0x9887EF), // tím
        dynamic(0xEC4647, 0xEB6263), // đỏ
    ]
    static let other = dynamic(0xC3C7CF, 0x6B707B)

    static let accent = series[0]
    static let bgTop = dynamic(0xEEF4FF, 0x0F1524)
    static let bgBottom = dynamic(0xF8F9FC, 0x07090F)
    static let glow = dynamic(0xC9DBFF, 0x1D2F5C)
    static let card = dynamic(0xFFFFFF, 0x171C28)
    static let cardInner = dynamic(0xF2F5FA, 0x212737)
    static let good = dynamic(0x0F8A3C, 0x34C46A)
    static let warn = dynamic(0xC2410C, 0xF2994A)
}

extension Dataset {
    func color(_ app: String) -> Color {
        if let i = colorRank[app] { return Palette.series[i] }
        return Palette.other
    }
}

/// Phông tròn cho số và tiêu đề (gần tinh thần Baloo 2 của bản web, nhưng là phông hệ thống nên hỗ trợ Dynamic Type).
extension Font {
    static func rounded(_ style: Font.TextStyle, weight: Font.Weight = .bold) -> Font {
        .system(style, design: .rounded, weight: weight)
    }
}

struct AppBackground: View {
    var body: some View {
        ZStack {
            LinearGradient(colors: [Palette.bgTop, Palette.bgBottom], startPoint: .top, endPoint: .bottom)
            RadialGradient(colors: [Palette.glow.opacity(0.9), .clear], center: .topTrailing, startRadius: 10, endRadius: 420)
        }
        .ignoresSafeArea()
    }
}

struct Card<Content: View>: View {
    var title: String?
    var subtitle: String?
    @ViewBuilder var content: Content

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            if let title {
                VStack(alignment: .leading, spacing: 2) {
                    Text(title).font(.rounded(.headline))
                    if let subtitle { Text(subtitle).font(.footnote).foregroundStyle(.secondary) }
                }
            }
            content
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Palette.card, in: .rect(cornerRadius: 24, style: .continuous))
        .shadow(color: .black.opacity(0.05), radius: 12, y: 4)
    }
}

/// Vòng tròn chữ cái đầu, màu theo app (giống cách màn Screen Time hiện trang web).
struct AppBadge: View {
    var app: String
    var color: Color
    var size: CGFloat = 32

    var body: some View {
        Text(String(app.trimmingCharacters(in: .whitespaces).prefix(1)).uppercased())
            .font(.system(size: size * 0.45, weight: .bold, design: .rounded))
            .foregroundStyle(.white)
            .frame(width: size, height: size)
            .background(color.gradient, in: .rect(cornerRadius: size * 0.28, style: .continuous))
            .accessibilityHidden(true)
    }
}

struct DeltaChip: View {
    /// Tỉ lệ thay đổi, ví dụ 0.18 = +18%. Dùng ít hơn là tốt nên giảm hiện màu xanh.
    var ratio: Double
    var caption: String

    var body: some View {
        let up = ratio > 0.005
        let down = ratio < -0.005
        HStack(spacing: 4) {
            Image(systemName: up ? "arrow.up.right" : down ? "arrow.down.right" : "equal")
            Text(Fmt.delta(ratio)).monospacedDigit()
            Text(caption).foregroundStyle(.secondary)
        }
        .font(.footnote.weight(.semibold))
        .foregroundStyle(up ? Palette.warn : down ? Palette.good : Color.secondary)
        .padding(.horizontal, 10)
        .padding(.vertical, 5)
        .background(Palette.cardInner, in: .capsule)
        .accessibilityElement(children: .combine)
    }
}

struct SampleBanner: View {
    var body: some View {
        HStack(spacing: 10) {
            Image(systemName: "sparkles")
            Text("This is sample data. Connect the shortcut in the Data tab to see your own numbers.")
                .font(.footnote)
        }
        .padding(12)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Palette.accent.opacity(0.12), in: .rect(cornerRadius: 16, style: .continuous))
    }
}
