import OathStepsCore
import SwiftUI

/// Source files are shared with the web app. Draft translations never replace official English.
struct BanglaCivics: Decodable {
    struct Entry: Decodable { let prompt: String; let answers: [String] }
    struct Sources: Decodable { let packHashes: [String: String] }
    let version: String
    let humanReviewed: Bool
    let questions: [String: Entry]

    static let bundled: BanglaCivics? = load("bn-civics")
    static let sources: Sources? = load("bn-sources")

    private static func load<T: Decodable>(_ name: String) -> T? {
        guard let url = Bundle.main.url(forResource: name, withExtension: "json"), let data = try? Data(contentsOf: url) else { return nil }
        return try? JSONDecoder().decode(T.self, from: data)
    }

    static func entry(_ question: Question, content: ContentLibrary) -> Entry? {
        guard sources?.packHashes[question.bank.rawValue] == content.pack(question.bank).contentHash,
              let entry = bundled?.questions[question.id], entry.answers.count == question.answers.count else { return nil }
        return entry
    }
}

struct StudyLanguagePicker: View {
    @Environment(AppModel.self) private var model
    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(model.tr("Study language")).font(.subheadline.weight(.semibold)).foregroundStyle(OS.ink)
            HStack(spacing: 12) {
                ForEach(StudyLanguage.allCases, id: \.self) { language in
                    Button {
                        model.setLanguage(language)
                    } label: {
                        Text(verbatim: language == .en ? "English" : "বাংলা · প্রিভিউ")
                            .frame(maxWidth: .infinity)
                    }
                    .buttonStyle(.secondary)
                    .accessibilityAddTraits(model.data.profile.studyLanguage == language ? .isSelected : [])
                    .accessibilityIdentifier("language-\(language.rawValue)")
                }
            }
            BanglaPreviewNotice()
        }
    }
}

struct BanglaPreviewNotice: View {
    @Environment(AppModel.self) private var model
    var body: some View {
        if model.data.profile.studyLanguage == .bn {
            VStack(alignment: .leading, spacing: 6) {
                Text(model.tr("Bangla is a preview. Translations have not been reviewed by a bilingual expert. Some content is still in English."))
                Text(model.tr("Choosing Bangla does not change your test version or establish an English exception."))
            }
            .font(.footnote)
            .foregroundStyle(OS.muted)
            .accessibilityIdentifier("bangla-preview")
        }
    }
}
