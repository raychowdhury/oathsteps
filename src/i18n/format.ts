import { instantToDateOnly } from "@/domain/dates";
import { fmtDate, validateInterviewDate } from "@/domain/validation";
import { studyLanguage, translate, type StudyLanguage } from "./translate";

/** Format date-only values at UTC noon; changing language must never change the calendar day. */
export function studyDate(value: string | null | undefined, language: StudyLanguage): string {
  if (!value) return "";
  if (language === "en") return fmtDate(value);
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("bn-BD", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(year, month - 1, day, 12)));
}
/** The learner's local calendar day for a stored instant, in the chosen language. */
export function studyDay(at: string | null | undefined, language: StudyLanguage): string {
  return at ? studyDate(instantToDateOnly(at), language) : "";
}
/** Text saved in English with a record, or sent by the server, e.g. "2 words different". Unknown text stays as it is. */
export function savedText(text: string, language: StudyLanguage): string {
  const exact = translate(text, language);
  if (exact !== text) return exact;
  const number = text.match(/\d+/)?.[0];
  const template = number ? text.replace(number, "{count}") : text;
  return translate(template, language) === template ? text : translate(template, language, { count: Number(number) });
}
export function interviewError(date: string, filing: string | null, language: StudyLanguage): string {
  const error = validateInterviewDate(date, filing);
  if (error && filing && date < filing) return translate("Your interview can’t be before your filing date ({date}).", studyLanguage(language), { date: studyDate(filing, language) });
  return translate(error, language);
}
