import pack2008 from "../../content/packs/civics-2008.json";
import pack2025 from "../../content/packs/civics-2025.json";
import sources from "../../content/locales/bn-sources.json";
import bangla from "../../content/locales/bn-ui.json";
import civics from "../../content/locales/bn-civics.json";
import type { Question } from "@/lib/content";

export type StudyLanguage = "en" | "bn";
export type Values = Record<string, string | number>;
const catalogue: Readonly<Record<string, string>> = bangla;
export const BANGLA_PREVIEW_NOTICE = "Bangla is a preview. Translations have not been reviewed by a bilingual expert. Some content is still in English.";
export const LANGUAGE_EXCEPTION_NOTICE = "Choosing Bangla does not change your test version or establish an English exception.";

export function studyLanguage(value: unknown): StudyLanguage {
  return value === "bn" ? "bn" : "en";
}

/** Complete messages, not fragments: each language controls word order and number placement. */
export function translate(source: string, locale: StudyLanguage, values: Values = {}): string {
  const text = locale === "bn" ? catalogue[source] ?? source : source;
  return text.replace(/\{(\w+)\}/g, (token, key: string) => {
    const value = values[key];
    if (value === undefined) return token;
    return typeof value === "number" ? new Intl.NumberFormat(locale === "bn" ? "bn-BD" : "en-US", { useGrouping: false }).format(value) : value;
  });
}

export interface BanglaQuestion {
  prompt: string;
  answers: string[];
}
export const banglaCivicsVersion = civics.version;
const questions: Readonly<Record<string, BanglaQuestion>> = civics.questions;

/** A stale or mismatched translation must never be attached to a changed English source. */
export function banglaQuestion(q: Question): BanglaQuestion | null {
  const translated = questions[q.id];
  const source = translationSources[q.bank];
  if (!translated || source !== packHashes[q.bank] || translated.answers.length !== q.answers.length) return null;
  return translated;
}

// Source binding is checked against the original pack hashes, independently of review status.
const translationSources = sources.packHashes;
const packHashes = { "2008": pack2008.contentHash, "2025": pack2025.contentHash };
