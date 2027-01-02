import Foundation
import Testing
@testable import OathStepsCore

@Suite("study language compatibility") struct LanguageTests {
    @Test func oldProfilesDefaultToEnglishAndUnknownLanguagesAreSafe() throws {
        let decoder = JSONDecoder()
        #expect(try decoder.decode(StudyProfile.self, from: Data("{}".utf8)).studyLanguage == .en)
        #expect(try decoder.decode(StudyProfile.self, from: Data("{\"studyLanguage\":\"future-language\"}".utf8)).studyLanguage == .en)
        var profile = StudyProfile.fresh()
        profile.studyLanguage = .bn
        profile.filingDate = "2025-10-20"
        let restored = try decoder.decode(StudyProfile.self, from: JSONEncoder().encode(profile))
        #expect(restored.studyLanguage == .bn && restored.filingDate == "2025-10-20")
    }

    @Test func translatedAttemptsSurviveExportAndCannotBecomeIndependentRecall() throws {
        var a = PracticeAttempt(questionId: "2025-001", bank: .v2025, packVersion: "test", outcome: .correct, method: .selfUnprompted, prompted: false, context: .practice, at: "2026-12-01T12:00:00Z", studyLanguage: .bn, translationShown: true, translationVersion: "2026-12-02.1")
        let restored = try JSONDecoder().decode(PracticeAttempt.self, from: JSONEncoder().encode(a))
        #expect(restored == a)
        let start = newReviewState(a.questionId, bank: a.bank, today: "2026-12-01")
        let hinted = applyAttempt(start, a, timeZone: UTC)
        #expect(hinted.box == 0 && hinted.unpromptedCorrectAt.isEmpty)
        #expect(hinted.dueOn == "2026-12-02")
        a.translationShown = false
        #expect(applyAttempt(start, a, timeZone: UTC).box == 1)
    }

    @Test func oldAttemptsDecodeWithoutTranslationMetadata() throws {
        let raw = #"{"id":"old","questionId":"2025-001","bank":"2025","packVersion":"test","outcome":"correct","method":"self-unprompted","prompted":false,"context":"practice","at":"2026-12-01T12:00:00Z"}"#
        let a = try JSONDecoder().decode(PracticeAttempt.self, from: Data(raw.utf8))
        #expect(a.studyLanguage == nil && a.translationShown == nil && a.translationVersion == nil)
    }
}

@Suite("translated wording") struct WordsTests {
    private let bangla = Words(
        translate: { ["{title} today": "আজ: {title}", "Interview": "সাক্ষাৎকার", "{count} words different": "{count}টি শব্দ আলাদা", "Matched the sentence": "মিলেছে"][$0] ?? $0 },
        date: { "<\($0)>" }, number: { "#\($0)" }
    )

    @Test func remindersUseTheLearnersLanguageAndKeepEnglishByDefault() {
        var journey = Journey()
        journey.interview = Slot(status: "scheduled", date: "2026-05-01")
        #expect(appointmentReminders(journey, today: "2026-05-01", words: bangla).map(\.title) == ["আজ: সাক্ষাৎকার"])
        #expect(appointmentReminders(journey, today: "2026-05-01").map(\.title) == ["Interview today"])
        #expect(upNext(journey, filing: "2026-01-01", today: "2026-04-01", words: bangla).contains { $0.contains("<2026-05-01>") })
    }

    @Test func storedEnglishResultsAreShownTranslated() {
        #expect(bangla.saved("2 words different") == "#2টি শব্দ আলাদা")
        #expect(bangla.saved("Matched the sentence") == "মিলেছে")
        #expect(bangla.saved("Unknown 5 thing") == "Unknown 5 thing")
        #expect(Words.english.saved("2 words different") == "2 words different")
    }
}
