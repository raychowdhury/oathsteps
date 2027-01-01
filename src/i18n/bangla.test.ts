import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import ui from "../../content/locales/bn-ui.json";
import translations from "../../content/locales/bn-civics.json";
import sources from "../../content/locales/bn-sources.json";
import { banglaQuestion, studyLanguage, translate } from "./translate";
import { savedText, studyDate } from "./format";
import { allPacks, getQuestion } from "@/lib/content";
import { applyAttempt, newReviewState } from "@/domain/scheduler";
import { computeReadiness } from "@/domain/readiness";
import type { PracticeAttempt } from "@/domain/types";

describe("Bangla preview", () => {
  it("falls back safely for old profiles, unsupported locales, and untranslated copy", () => {
    expect(studyLanguage(undefined)).toBe("en");
    expect(studyLanguage("es")).toBe("en");
    expect(studyLanguage("bn")).toBe("bn");
    expect(translate("Today", "bn")).toBe("আজ");
    expect(translate("Official English remains available", "bn")).toBe("Official English remains available");
    expect(translate("Today", "en")).toBe("Today");
  });

  it("preserves interpolation variables and formats Bangla numbers without English plural suffixes", () => {
    for (const [source, target] of Object.entries(ui)) {
      expect([...target.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort(), source).toEqual([...source.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort());
    }
    expect(translate("Learn {count} new questions", "bn", { count: 5 })).toBe("নতুন ৫টি প্রশ্ন শিখুন");
    expect(translate("Question {current} of {total}", "en", { current: 1, total: 5 })).toBe("Question 1 of 5");
    expect(studyDate("2025-10-20", "en")).toBe("Oct 20, 2025");
    expect(studyDate("2025-10-20", "bn")).toContain("২০");
    expect(studyDate("2025-10-20", "bn")).toContain("অক্টোবর");
  });

  it("words stored English text and domain messages in Bangla", () => {
    expect(savedText("Matched the sentence", "bn")).toBe("বাক্যের সঙ্গে মিলেছে");
    expect(savedText("2 words different", "bn")).toBe("২টি শব্দ আলাদা");
    expect(savedText("Something a server said", "bn")).toBe("Something a server said");
    expect(savedText("2 words different", "en")).toBe("2 words different");
  });

  it("covers every question in both banks, bound to the exact English sources and every answer variant", () => {
    expect(translations.humanReviewed).toBe(false);
    expect(sources.review).toBeNull();
    expect(Object.keys(translations.questions).sort()).toEqual(allPacks().flatMap((p) => p.questions.map((q) => q.id)).sort());
    for (const pack of allPacks()) expect(sources.packHashes[pack.bank]).toBe(pack.contentHash);
    for (const [id, value] of Object.entries(translations.questions)) {
      const q = getQuestion(id)!;
      expect(q, id).toBeDefined();
      expect(value.prompt.trim()).not.toBe("");
      expect(value.answers.length).toBe(q.answers.length);
      expect(value.answers.every((a) => a.trim().length > 0)).toBe(true);
      expect(banglaQuestion(q)).toEqual(value);
    }
    const q = getQuestion("2025-011")!;
    expect(banglaQuestion({ ...q, id: "2025-999" })).toBeNull();
    expect(banglaQuestion({ ...q, answers: [...q.answers, { text: "changed" }] })).toBeNull();
  });

  it("keeps every number from the official English", () => {
    const numbers = (s: string) => (s.replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 0x09e6)).match(/\d+/g) ?? []).sort();
    for (const [id, value] of Object.entries(translations.questions)) {
      const q = getQuestion(id)!;
      // The draft names the centuries for "1800s"/"1900s"; those keep the English term in the text.
      expect(numbers(value.prompt), id).toEqual(numbers(q.prompt));
      value.answers.forEach((a, n) => expect(numbers(a), `${id} answer ${n + 1}`).toEqual(numbers(q.answers[n].text)));
    }
  });

  it("never names an officeholder: changing answers stay neutral", () => {
    for (const q of allPacks().flatMap((p) => p.questions).filter((q) => q.dynamic)) {
      for (const a of banglaQuestion(q)!.answers) expect(a === "উত্তর ভিন্ন ভিন্ন হবে।" || a.includes("uscis.gov/citizenship/testupdates"), q.id).toBe(true);
    }
  });

  it("keeps the native String Catalog synchronized with the shared messages", () => {
    execFileSync(process.execPath, ["scripts/localization.mjs", "--check"]);
  });

  it("never promotes translated hints to independent recall, including inconsistent imported attempts", () => {
    const start = newReviewState("2025-001", "2025", "2026-12-01");
    const attempt: PracticeAttempt = { id: "a1", questionId: "2025-001", bank: "2025", packVersion: "test", outcome: "correct", method: "self-unprompted", prompted: false, context: "practice", at: "2026-12-01T12:00:00Z", studyLanguage: "bn", translationShown: true };
    const result = applyAttempt(start, attempt, "UTC");
    expect(result.box).toBe(0);
    expect(result.unpromptedCorrectAt).toEqual([]);
    expect(result.dueOn).toBe("2026-12-02");
    const readiness = computeReadiness({ bankQuestionIds: [attempt.questionId], attempts: [attempt, { ...attempt, id: "a2", at: "2026-12-03T12:00:00Z" }], reviewStates: [result], mocks: [], englishTasks: [], unconfirmedDynamicIds: [] });
    expect(readiness.delayedRecall.denominator).toBe(0);
    // A Bangla interface alone is not assistance: English recall without revealing a meaning still counts.
    expect(applyAttempt(start, { ...attempt, translationShown: false }, "UTC").box).toBe(1);
  });
});
