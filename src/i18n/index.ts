import { translate } from "./translate";
import { en, type Messages } from "./en";

export interface LocaleEntry {
  code: string;
  label: string;
  messages: Messages;
  /** Unreviewed previews require an explicit opt-in and visible disclosure. */
  preview?: boolean;
  /** Who reviewed the translation and when. Null previews must be offered explicitly. */
  review: { reviewedBy: string; reviewedAt: string } | null;
}

function translatedMessages(value: unknown): unknown {
  if (typeof value === "string") return translate(value, "bn");
  return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([key, text]) => [key, translatedMessages(text)]));
}

/** Reviewed locales are offered by default; callers must explicitly include labeled previews. */
export const LOCALES: LocaleEntry[] = [{ code: "en", label: "English", messages: en, review: { reviewedBy: "source language", reviewedAt: "2026-10-05" } }, { code: "bn", label: "বাংলা · প্রিভিউ", messages: translatedMessages(en) as Messages, review: null, preview: true }];

export const DEFAULT_LOCALE = "en";

export function offeredLocales({ includePreviews = false }: { includePreviews?: boolean } = {}): LocaleEntry[] {
  return LOCALES.filter((l) => l.review !== null || (includePreviews && l.preview));
}

/** True when there is a genuine choice to make. The UI shows no selector otherwise. */
export function hasLanguageChoice(options: { includePreviews?: boolean } = {}): boolean {
  return offeredLocales(options).length > 1;
}

export function messages(code: string = DEFAULT_LOCALE): Messages {
  return offeredLocales().find((l) => l.code === code)?.messages ?? en;
}

/** Dot-path lookup: t("nav.today"). Falls back to the key so missing strings are visible, never blank. */
export function t(path: string, code: string = DEFAULT_LOCALE): string {
  const value = path.split(".").reduce<unknown>((acc, k) => (acc && typeof acc === "object" ? (acc as Record<string, unknown>)[k] : undefined), messages(code));
  return typeof value === "string" ? value : path;
}
