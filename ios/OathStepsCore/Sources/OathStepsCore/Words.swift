import Foundation

/// How a sentence that carries a date or a count is worded. The app passes the learner's language; the default is English.
public struct Words: Sendable {
    private let translate: @Sendable (String) -> String
    private let showDate: @Sendable (DateOnly) -> String
    private let showNumber: @Sendable (Int) -> String

    public init(translate: @escaping @Sendable (String) -> String, date: @escaping @Sendable (DateOnly) -> String, number: @escaping @Sendable (Int) -> String) {
        self.translate = translate
        showDate = date
        showNumber = number
    }

    public static let english = Words(translate: { $0 }, date: { fmtDate($0) }, number: { String($0) })

    public func tr(_ source: String, _ values: [String: String] = [:]) -> String {
        var result = translate(source)
        for (key, value) in values { result = result.replacingOccurrences(of: "{\(key)}", with: value) }
        return result
    }

    public func date(_ value: DateOnly) -> String { showDate(value) }
    public func number(_ value: Int) -> String { showNumber(value) }

    /// Text saved in English with a record, or sent by the server, e.g. "2 words different". Unknown text stays as it is.
    public func saved(_ text: String) -> String {
        let exact = translate(text)
        guard exact == text, let match = text.firstMatch(of: #/\d+/#), let n = Int(match.0) else { return exact }
        let template = text.replacingCharacters(in: match.range, with: "{count}")
        return translate(template) == template ? text : tr(template, ["count": number(n)])
    }
}
