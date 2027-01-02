"use client";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { Words } from "@/domain/words";
import { savedText, studyDate, studyDay } from "./format";
import { BANGLA_PREVIEW_NOTICE, LANGUAGE_EXCEPTION_NOTICE, studyLanguage, translate, type StudyLanguage, type Values } from "./translate";

const LanguageContext = createContext<StudyLanguage>("en");
export function LanguageProvider({ language, children }: { language: unknown; children: ReactNode }) {
  return <LanguageContext.Provider value={studyLanguage(language)}>{children}</LanguageContext.Provider>;
}
export function useI18n() {
  const language = useContext(LanguageContext);
  return useMemo(() => {
    const tr = (text: string, values?: Values) => translate(text, language, values);
    const showDate = (value: string | null | undefined) => studyDate(value, language);
    return {
      language,
      tr,
      /** A count shown on its own. */
      num: (value: number) => tr("{count}", { count: value }),
      showDate,
      showDay: (at: string | null | undefined) => studyDay(at, language),
      showSaved: (text: string) => savedText(text, language),
      words: { tr, date: showDate } satisfies Words,
    };
  }, [language]);
}
export function BanglaPreviewNotice() {
  const { language, tr } = useI18n();
  if (language !== "bn") return null;
  return <aside className="o-language-note" lang="bn" data-testid="bangla-preview"><p>{tr(BANGLA_PREVIEW_NOTICE)}</p><p>{tr(LANGUAGE_EXCEPTION_NOTICE)}</p></aside>;
}
