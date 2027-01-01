import { fmtDate, validateInterviewDate } from "@/domain/validation";
import { studyLanguage, translate, type StudyLanguage } from "./translate";

/** Format date-only values at UTC noon; changing language must never change the calendar day. */
export function studyDate(value: string | null | undefined, language: StudyLanguage): string {
  if (!value) return "";
  if (language === "en") return fmtDate(value);
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("bn-BD", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(year, month - 1, day, 12)));
}
export function interviewError(date: string, filing: string | null, language: StudyLanguage): string {
  const error = validateInterviewDate(date, filing);
  if (error && filing && date < filing) return translate("Your interview can’t be before your filing date ({date}).", studyLanguage(language), { date: studyDate(filing, language) });
  return translate(error, language);
}
