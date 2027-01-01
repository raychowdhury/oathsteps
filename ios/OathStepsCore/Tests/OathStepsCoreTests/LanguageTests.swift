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
