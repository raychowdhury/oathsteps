# Bangla support

The first Bangla milestone adds an opt-in preview to the web/PWA and native iPhone app. English remains the default. Since 2027-01-01 every screen in both apps has draft Bangla, including practice, mocks, interview and English task help, the journey, the preparation guide, readiness, settings, accounts, and iPhone notifications. Settings and Welcome disclose that the translations have not been reviewed by a bilingual expert and that some content remains in English.

## Try the preview

Choose **বাংলা · প্রিভিউ** on Welcome, in the first setup step, or in Settings under Help language. On Today, choose **Preview bilingual practice**. It uses up to five translated questions from the learner's existing test list. All 228 questions (100 from the 2008 test, 128 from the 2025 test) have draft question and answer translations; the first 20 date from 2026-12-02 and the other 208 from 2027-01-01. The 208 newer drafts were written by an AI model (Claude), and none of the 228 has been reviewed by a bilingual expert. Outside the starter session, the same controls appear on any practice card. The 65/20 path continues to filter to the designated questions, so its starter session may contain fewer than five.

Official English is always visible on a practice card. **Show Bangla meaning** reveals the translated question without revealing the answer. Answers in both languages appear only after Show answer. If a question has no matching translation (for example after the official list changes), the card says Bangla is unavailable. English reading, dictation, and speech practice keep their English targets; the existing Listen control is labeled as English when Bangla is selected.

Changing help language does not change the test bank, establish an English exception, reset progress, or enable a Bangla official-format mock.

## Sources and review

- `content/locales/bn-ui.json`: source English messages mapped to draft Bangla translations, including complete interpolation templates. Use whole messages rather than translated fragments.
- `content/locales/bn-civics.json`: question IDs mapped to draft Bangla prompts and corresponding answer variants. The order of answers matches the English pack. This is OathSteps study help, not official USCIS Bangla wording.
- `content/locales/bn-sources.json`: exact English pack hashes and a null review record. Both clients refuse the translations if their bank's source hash changes. Any content update requires rechecking the translations and updating the binding deliberately.
- `ios/OathSteps/Resources/Localizable.xcstrings`: generated from the UI catalog. Bangla strings have `needs_review` status. Regenerate with `node scripts/localization.mjs`; `--check` detects drift in CI and `pnpm verify`.

The original official content packs and their existing review records are unchanged. No bilingual or legal review is claimed. Do not change a review flag merely because machine validation passes.

Before calling Bangla fully supported, have a native Bangla editor check clarity and terminology and a qualified immigration reviewer check test and exception guidance. Review approvals must name the translation version and the English source hashes they cover.

### Notes for the bilingual reviewer

Wording choices in the 2027-01-01 drafts that need a human decision:

| English | Draft | Why it needs checking |
|---|---|---|
| state / U.S. territory | অঙ্গরাজ্য / টেরিটরি, explained in the question | No everyday Bangla word separates the two |
| branches: legislative, executive, judicial | আইন বিভাগ, নির্বাহী বিভাগ, বিচার বিভাগ | Familiar from Bangladesh civics; confirm they read correctly for the U.S. |
| House of Representatives | প্রতিনিধি পরিষদ | News usage; some learners know only "House" |
| Cabinet "Secretary of ..." | ...মন্ত্রী | "Secretary" is not সচিব here. Interior is not স্বরাষ্ট্র, so it is spelled out |
| 1800s / 1900s | ঊনবিংশ শতক / বিংশ শতক, with the English kept | A literal "১৮০০-এর দশক" can read as only 1800-1809 |
| Selective Service | English kept, with a short explanation | No Bangla equivalent |
| slaves | দাস | Follows the official English; confirm the register |
| American Indian tribe names | Transliterated, order matches the English | Pronunciations vary |
| derive citizenship | মা-বাবার সূত্রে নাগরিকত্ব পেয়ে | Legal term, simplified; needs the immigration reviewer |

Questions with changing answers (officeholders, state details) have neutral text only. The apps show no Bangla answer for them.

## What stays in English

- Official questions and answers, and the reading, writing, instruction, vocabulary and conversation sentences learners practice in English. Their explanations are in Bangla.
- Names of official sources (for example "USCIS: Test components (PDF)"), state names, and the typed confirmation word DELETE.
- The full text of the Privacy notice and the Terms. In Bangla those pages say that only the English text applies. Translating them needs the legal review first.
- Rare server or browser error messages that are not in the catalog.

## Keeping it complete

English text in the code is the key, so a missing entry silently shows English. `src/i18n/coverage.test.ts` fails when a message in either app, the guide, the English task help, a topic, a milestone or a test version has no draft, and when web screen text bypasses `tr`. A browser test opens the web screens in Bangla at 320px, phone and desktop widths and reports visible English, overflow and accessibility problems. An iPhone test does the same check for English on its main screens.

Results are saved in English ("2 words different") so both clients and older records agree; `showSaved` (web) and `Words.saved` (Swift) translate them for display. Domain functions that build sentences take a `Words` value and default to English.

## Persistence and learning records

`StudyProfile.studyLanguage` is `en` or `bn`. Missing and unknown values safely load as English. The web uses the existing IndexedDB profile; native uses the existing Codable profile. Both travel through the existing profile sync and data export. Native decoding and web defaults remain compatible with older records.

Practice attempts optionally include `studyLanguage`, `translationShown`, and `translationVersion`. `translationShown` records a question meaning opened **before the English answer was revealed**. Such an attempt is saved as `self-hinted` with `prompted: true`. Both schedulers and readiness calculations also exclude records carrying `translationShown: true` from independent recall, even if the method or prompted fields are inconsistent. An English answer attempted with Bangla navigation alone can still count as independent recall.

The session queue and test routing do not depend on the interface language. Revealing a translation resets for each question, including questions requeued after a miss. English-only typed matching is unchanged; this milestone does not claim automatic Bangla answer checking or Bangla speech recognition.

## Rendering and offline use

Web text uses a bundled Bengali-capable Noto Sans Bengali font, additional line height, and no forced letter spacing. The document language follows the saved preference; English questions and answers carry `lang="en"`. Dates are formatted without changing the stored calendar day. Native uses its system Bengali shaping, String Catalogs, and the chosen locale; runtime String values select the Bangla resource bundle explicitly rather than relying on the device language.

The service worker uses `oathsteps-v4`. Offline download includes the Bangla starter route and follows CSS font dependencies, even when downloaded from an English screen. Older download metadata is treated as stale so the learner can download the updated assets. Native translations and question meanings are bundled and need no server.

## Validation on 2026-12-02

Full `pnpm verify` passes for the uncommitted working tree: catalog drift check, content validation, TypeScript, lint, 124 web unit tests, production build, 41 browser tests, 80 Swift core tests, and 7 iPhone UI tests. The App Store screenshot-only test is opt-in and was skipped. Browser tests cover phone and desktop layouts, accessibility, preserved data after language switching, assisted attempt metadata, old profiles, English fallback, and downloading in English then switching to Bangla while offline. The native flow covers Bangla onboarding and bilingual recall, restart persistence, and returning to English. Account migration, sync, and deletion also passed against a separate local test database.

Phone and desktop browser screenshots and iPhone 17 Pro simulator screenshots were inspected. Physical iPhone speech, VoiceOver, and largest text sizes remain untested for this preview. Evidence: `.harness/evidence/latest.json`, `test-results/`, and `ios/build/ui.xcresult`. No deployment or App Store submission was performed.

## Remaining phases

1. Have a bilingual reviewer check all 228 drafts and record corrections (start with the review notes above).
2. Have the same reviewer check the interface text in `bn-ui.json` (887 messages, 593 of them new on 2027-01-01 and written by an AI model), then translate the Privacy notice and Terms after their legal review.
3. Add a separately explained Bangla civics practice mode for learners preparing with an interpreter, with distinct evidence from English recall. Do not infer eligibility from the language selection.
4. Evaluate device Bangla voice availability. Keep on-device privacy requirements; use reviewed recordings if dependable offline Bangla playback is required. Do not add server audio processing without a separate privacy decision.
5. Complete native-speaker testing, real-iPhone accessibility and large-text checks, and reviewed App Store text and screenshots before a public language-support claim.

## Research references

- [USCIS N-400 instructions](https://www.uscis.gov/sites/default/files/document/forms/n-400instr.pdf): English exceptions and interpreters.
- [Apple String Catalogs](https://developer.apple.com/documentation/xcode/localizing-and-varying-text-with-a-string-catalog): native localization resources.
- [Apple speech locale support](https://developer.apple.com/documentation/speech/sfspeechrecognizer/supportedlocales%28%29): support must be checked at runtime.
- [W3C Bengali script resources](https://www.w3.org/TR/beng-lreq/): shaping, graphemes, and line layout.
- [Apple Bangla App Store localization announcement](https://developer.apple.com/news/?id=97t4mt64): Bangla metadata support.
