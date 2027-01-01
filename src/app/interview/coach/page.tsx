"use client";
import { useI18n } from "@/i18n/LanguageProvider";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { Screen } from "@/components/Screen";

/** Coach pass: shown exactly as the design proposes it. No checkout exists because no payment provider is configured. */
export default function CoachPage() {
  const { tr } = useI18n();
  return (
    <Screen
      title="Interview"
      tab="interview"
      back="/interview"
      showSettings={false}
      actions={
        <>
          <button className="o-btn o-btn-p o-btn-lg o-btn-block" type="button" disabled aria-disabled="true">
            {tr("Not available yet")}
          </button>
          <Link href="/interview" className="o-btn o-btn-g o-btn-block">
            {tr("Not now")}
          </Link>
        </>
      }
    >
      <div className="o-page o-narrow">
        <span className="o-tag o-tag-warn" style={{ alignSelf: "flex-start" }}>
          {tr("Pricing experiment · not a live offer")}
        </span>
        <div className="o-stack-s">
          <h1 className="o-h1">{tr("Coach pass")}</h1>
          <p className="o-h2">{tr("$19.99 for 90 days, one-time")}</p>
          <p className="o-help">{tr("No renewal. Ends after 90 days.")}</p>
        </div>
        <section className="o-card">
          <h2 className="o-h2">{tr("Included")}</h2>
          <ul className="o-stack-s">
            {["6 guided mock interviews", "Voice feedback on up to 300 answers", "Study plan and downloadable summary", "Free extension if rescheduled"].map((t) => (
              <li key={t} className="o-row" style={{ alignItems: "flex-start" }}>
                <Icon name="check" />
                <span>{tr(t)}</span>
              </li>
            ))}
          </ul>
          <p className="o-meta">{tr("Proposed limits. A practice aid, not an official assessment.")}</p>
        </section>
        <section className="o-card o-card-guide">
          <h2 className="o-h2">{tr("Always free")}</h2>
          <p>{tr("All practice, mocks, English tasks, journey and checklist.")}</p>
        </section>
        <div className="o-card o-card-amber" style={{ gap: ".25em" }}>
          <div className="o-strong">{tr("Nothing can be bought here")}</div>
          <div>{tr("This page shows a proposal. No payment is collected and nothing is unlocked.")}</div>
        </div>
      </div>
    </Screen>
  );
}
