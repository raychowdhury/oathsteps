"use client";
import { useI18n } from "@/i18n/LanguageProvider";
import Link from "next/link";
import { useData } from "@/lib/store/useData";
import { delayedRecalled, encountered, lastEnglish, loadSnapshot, uncertainIds } from "@/lib/today";
import { Icon } from "@/components/icons";
import { Screen } from "@/components/Screen";

export default function ReadinessPage() {
  const { tr, num, showDay, showSaved } = useI18n();
  const { data: s } = useData(loadSnapshot);
  if (!s) return null;
  const den = s.questions.length;
  const enc = encountered(s);
  const del = delayedRecalled(s);
  const unc = uncertainIds(s);
  const mocks = s.mocks
    .filter((m) => m.status === "finished" && m.result && m.finishedAt)
    .sort((a, b) => b.finishedAt!.localeCompare(a.finishedAt!))
    .slice(0, 3);
  const rd = lastEnglish(s, "reading");
  const wr = lastEnglish(s, "writing");
  const bankNote = s.route.key === "none" ? tr("Practicing the 2025 list ({count} questions) until you add your filing date.", { count: den }) : tr(den === 1 ? "Full list for your path: {count} question." : "Full list for your path: {count} questions.", { count: den });
  return (
    <Screen title="Today" tab="today" back="/" showSettings={false} demo={s.demo}>
      <div className="o-page" data-testid="readiness">
        <div className="o-stack-s">
          <h1 className="o-h1">{tr("Readiness details")}</h1>
          <p className="o-help">{tr("What you’ve practiced. Not a prediction.")}</p>
        </div>
        {s.demo && (
          <span className="o-tag o-tag-warn" style={{ alignSelf: "flex-start" }}>
            <Icon name="info" />
            {tr("Includes illustrative demo history")}
          </span>
        )}
        <div className="o-cols">
          <div className="o-stack">
            <section className="o-card">
              <div className="o-count">
                <div className="o-count-n" data-testid="rd-seen">
                  {num(enc)} <span>{tr("of {total}", { total: den })}</span>
                </div>
                <h2 className="o-h2">{tr("Questions you’ve seen")}</h2>
              </div>
              <p className="o-help">{tr("Practiced at least once.")}</p>
              <p className="o-meta">{bankNote}</p>
              {enc === 0 && (
                <Link href="/practice/session?kind=daily" className="o-btn o-btn-s" style={{ alignSelf: "flex-start" }}>
                  {tr("Start practicing")}
                </Link>
              )}
            </section>
            <section className="o-card">
              <div className="o-count">
                <div className="o-count-n" data-testid="rd-delayed">
                  {num(del)} <span>{tr("of {total}", { total: den })}</span>
                </div>
                <h2 className="o-h2">{tr("Recalled after a gap")}</h2>
              </div>
              <p className="o-help">{tr("From memory, no hints, a day or more later.")}</p>
              <p className="o-meta">{tr("Checked by you or a matched answer.")}</p>
            </section>
            <section className="o-card">
              <div className="o-count">
                <div className="o-count-n" data-testid="rd-unsure">
                  {num(unc.length)}
                </div>
                <h2 className="o-h2">{tr("Answers to try again")}</h2>
              </div>
              <p className="o-help">{tr("Marked not sure or review again.")}</p>
              {unc.length > 0 && (
                <Link href="/practice/session?kind=weak" className="o-btn o-btn-s" style={{ alignSelf: "flex-start" }}>
                  {tr("Review these now")}
                </Link>
              )}
            </section>
          </div>
          <div className="o-stack">
            <section className="o-card">
              <h2 className="o-h2">{tr("Recent practice mocks")}</h2>
              <p className="o-help">{tr("Last three. Practice only.")}</p>
              {mocks.length === 0 && (
                <>
                  <p className="o-meta">{tr("No mocks yet.")}</p>
                  <Link href="/practice/mock?kind=walkthrough" className="o-btn o-btn-s" style={{ alignSelf: "flex-start" }}>
                    {tr("Try the sample walkthrough")}
                  </Link>
                </>
              )}
              <div className="o-list">
                {mocks.map((m) => (
                  <div key={m.config.id} className="o-li">
                    <div className="o-grow">
                      <div className="o-strong">{tr(m.config.kind === "walkthrough" ? "Sample walkthrough" : m.config.special ? "Full-format mock · 65/20" : "Full-format mock")}</div>
                      <div className="o-meta">{showDay(m.finishedAt)}</div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div className="o-strong">
                        {tr("{correct} of {total} correct", { correct: m.result!.correct, total: m.result!.attempted })}
                      </div>
                      <div className="o-meta">
                        {tr("{incorrect} incorrect · {unsure} not sure", { incorrect: m.result!.incorrect, unsure: m.result!.uncertain })}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
            <section className="o-card">
              <h2 className="o-h2">{tr("English tasks")}</h2>
              <p className="o-help">{tr("Your own checks, not official scores.")}</p>
              <div className="o-list">
                <div className="o-li">
                  <span className="o-ic-tile">
                    <Icon name="guide" />
                  </span>
                  <div className="o-grow">
                    <div className="o-strong">{tr("Reading")}</div>
                    <div className="o-meta" data-testid="rd-reading">
                      {rd ? tr("Last: {date} · {result}", { date: showDay(rd.at), result: showSaved(rd.text) }) : tr("Not practiced yet")}
                    </div>
                  </div>
                </div>
                <div className="o-li">
                  <span className="o-ic-tile">
                    <Icon name="pencil" />
                  </span>
                  <div className="o-grow">
                    <div className="o-strong">{tr("Writing")}</div>
                    <div className="o-meta" data-testid="rd-writing">
                      {wr ? tr("Last: {date} · {result}", { date: showDay(wr.at), result: showSaved(wr.text) }) : tr("Not practiced yet")}
                    </div>
                  </div>
                </div>
              </div>
              <Link href="/interview" className="o-btn o-btn-g" style={{ alignSelf: "flex-start" }}>
                {tr("Practice English tasks")}
              </Link>
            </section>
          </div>
        </div>
      </div>
    </Screen>
  );
}
