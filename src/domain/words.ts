import { fmtDate } from "./validation";

/** How a sentence that carries a date or a count is worded. The app passes the learner's language; the default is English. */
export interface Words {
  tr(text: string, values?: Record<string, string | number>): string;
  date(value: string): string;
}

export const ENGLISH: Words = {
  tr: (text, values = {}) => text.replace(/\{(\w+)\}/g, (token, key: string) => String(values[key] ?? token)),
  date: fmtDate,
};
