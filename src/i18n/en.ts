/**
 * English message catalogue. Keys are stable identifiers; values are the source language.
 * A new language is added as another file with the same shape and listed in `index.ts` only
 * after a qualified bilingual review is recorded there. Explicitly labeled previews may be
 * selected separately; they must never claim a completed review.
 */
export const en = {
  app: { name: "OathSteps", tagline: "Practice. Prepare. Track your journey." },
  nav: { today: "Today", practice: "Practice", interview: "Interview", journey: "Journey", settings: "Settings", skip: "Skip to content" },
  common: { loading: "Loading", back: "Back", save: "Save", cancel: "Cancel", next: "Next" },
  disclaimer: "OathSteps is a private study tool, not a government service and not legal advice.",
} as const;

type MessageShape<T> = { [K in keyof T]: T[K] extends string ? string : MessageShape<T[K]> };
export type Messages = MessageShape<typeof en>;
