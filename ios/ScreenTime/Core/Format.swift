import Foundation

nonisolated enum Fmt {
    private static func units(_ minutes: Double, _ width: Duration.UnitsFormatStyle.UnitWidth, max: Int = 2) -> String {
        let m = Int(minutes.rounded())
        return Duration.seconds(Int64(m) * 60).formatted(
            .units(allowed: [.hours, .minutes], width: width, maximumUnitCount: max))
    }

    /// "4 hr, 12 min" · "4 giờ, 12 phút" · "4 Std., 12 Min."
    static func duration(_ minutes: Double) -> String {
        if minutes > 0 && minutes < 0.5 { return L("under 1 min") }
        return units(minutes, .abbreviated)
    }

    /// "4h 12m"
    static func short(_ minutes: Double) -> String {
        if minutes > 0 && minutes < 0.5 { return "<1m" }
        return units(minutes, .narrow)
    }

    /// Nhãn trục: "2h", "1h 30m".
    static func axis(_ minutes: Double) -> String { units(minutes, .narrow) }

    static func percent(_ x: Double) -> String {
        if x > 0 && x < 0.005 { return "<" + 0.01.formatted(.percent.precision(.fractionLength(0))) }
        return x.formatted(.percent.precision(.fractionLength(0)))
    }

    /// "+18%" / "-7%"
    static func delta(_ ratio: Double) -> String {
        ratio.formatted(.percent.precision(.fractionLength(0)).sign(strategy: .always()))
    }

    static func int(_ n: Int) -> String { n.formatted() }

    /// Bước chia trục phút tròn giờ: 15p, 30p, 1g, 2g, 3g… để nhãn không ra kiểu "3h 20m".
    static func axisStep(forMax m: Double) -> Double {
        switch m {
        case ..<60: return 15
        case ..<150: return 30
        case ..<360: return 60
        case ..<720: return 120
        default: return 180
        }
    }
}
