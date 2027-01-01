"use client";
import { BanglaPreviewNotice, useI18n } from "@/i18n/LanguageProvider";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FilingSheet } from "@/components/FilingSheet";
import { MilestoneSheet } from "@/components/MilestoneSheet";
import { Icon } from "@/components/icons";
import { InstallTip } from "@/components/InstallTip";
import { Screen } from "@/components/Screen";
import { Welcome } from "@/components/Welcome";
import { countdown, greeting, journeyNext, lastEnglish, loadSnapshot, planTasks, readinessTeaser, suggestWriting, uncertainIds } from "@/lib/today";
import { useData } from "@/lib/store/useData";

export default function TodayPage() {
  const { language, tr, num, showDay, showSaved } = useI18n();
  const router = useRouter();
  const { data: s, loading, error } = useData(loadSnapshot);
  const [sheet, setSheet] = useState<"filing" | "interview" | null>(null);
  if (loading) return null;
  if (error || !s)
    return (
      <div className="o-page">
        <BanglaPreviewNotice />
        <div className="o-card o-card-amber">
          <div className="o-strong">{tr("Local storage is unavailable")}</div>
          <div>{tr("OathSteps keeps your progress on this device, but the browser blocked storage. Try a normal (non-private) window.")} {tr("Details: {error}", { error: error ?? "" })}</div>
        </div>
      </div>
    );
  if (!s.profile.onboarded) return <Welcome />;

  const tasks = planTasks(s);
  const minutes = tasks.reduce((a, t) => a + (t.done ? 0 : t.mins), 0);
  const studyDone = tasks.filter((t) => t.key !== "english").every((t) => t.done);
  const planDone = tasks.every((t) => t.done);
  const writing = suggestWriting(s);
  const startLabel = planDone ? tr("Practice more") : studyDone ? (writing ? tr("Start writing practice") : tr("Start reading practice")) : tr("Start today’s practice");
  const startHref = !studyDone || planDone ? "/practice/session?kind=daily" : writing ? "/interview/writing" : "/interview/reading";
  const cd = countdown(s);
  const unc = uncertainIds(s);
  const lastWr = lastEnglish(s, "writing");
  const saved = s.bookmarks.filter((b) => s.questions.some((q) => q.id === b));
  const jn = journeyNext(s);
  const pathTagCls = s.route.key === "none" ? "o-tag-warn" : "o-tag-t";

  const improve: { title: string; sub: string; icon: "flag" | "pencil" | "save"; amber?: boolean; href: string }[] = [];
  if (unc.length) improve.push({ title: language === "bn" ? tr("Review {count} answers to try again", { count: unc.length }) : `Review ${unc.length} answer${unc.length === 1 ? "" : "s"} to try again`, sub: tr("Not sure or missed"), icon: "flag", amber: true, href: "/practice/session?kind=weak" });
  if (lastWr && lastWr.outcome !== "correct") improve.push({ title: tr("Writing: try one more sentence"), sub: tr("Last try {date}: {result}", { date: showDay(lastWr.at), result: showSaved(lastWr.text) }), icon: "pencil", href: "/interview/writing" });
  if (saved.length) improve.push({ title: language === "bn" ? tr("{count} saved questions", { count: saved.length }) : `${saved.length} saved question${saved.length === 1 ? "" : "s"}`, sub: tr("Saved by you"), icon: "save", href: "/practice/session?kind=saved" });

  const startButton = (
    <Link href={startHref as never} className="o-btn o-btn-p o-btn-lg o-btn-block" data-testid="start-today">
      {tr(startLabel)}
    </Link>
  );

  return (
    <Screen title="OathSteps" tab="today" demo={s.demo} actions={<div className="o-phone">{startButton}</div>}>
      <div className="o-page">
        <BanglaPreviewNotice />
        <div className="o-stack-s">
          <h1 className="o-h1">{tr(greeting())}</h1>
          <div className="o-row-wrap">
            <button className={`o-tag ${pathTagCls}`} type="button" onClick={() => setSheet("filing")} data-testid="path-tag">
              {tr(s.route.short)}
            </button>
            <span className="o-meta">{tr("Saved on this device")}</span>
          </div>
        </div>
        <InstallTip />
        {language === "bn" && <section className="o-card o-card-guide"><h2 className="o-h2">{tr("Preview bilingual practice")}</h2><p>{tr("Try translated questions from your test list. This is study practice, not an official-format mock.")}</p><Link href="/practice/session?kind=bangla" className="o-btn o-btn-s" data-testid="start-bangla">{tr("Start practicing")}</Link></section>}
        {s.route.key === "none" && (
          <div className="o-card o-card-amber" data-testid="no-version">
            <div className="o-row o-strong" style={{ color: "var(--am)" }}>
              <Icon name="flag" />
              {tr("Your test version isn’t set")}</div>
            <div>{tr("Add your filing date to get the right test. Until then, practice uses the 2025 list.")}</div>
            <button className="o-btn o-btn-s" type="button" onClick={() => setSheet("filing")} style={{ alignSelf: "flex-start" }}>
              {tr("Add filing date")}</button>
          </div>
        )}
        <div className="o-cols">
          <div className="o-stack">
            {cd && (
              <div className="o-card o-card-guide" style={{ flexDirection: "row", alignItems: "center", gap: ".875em" }} data-testid="countdown">
                <span className="o-ic-tile" style={{ background: "var(--sf)" }}>
                  <Icon name="calendar" />
                </span>
                <div className="o-grow">
                  <div className="o-h2">{cd.text}</div>
                  <div className="o-meta">{cd.sub}</div>
                </div>
                <button className="o-btn o-btn-g" type="button" onClick={() => setSheet("interview")} aria-label={tr("Edit interview date")}>
                  {tr("Edit")}</button>
              </div>
            )}
            <section className="o-card" aria-labelledby="plan-h">
              <div className="o-sec-h">
                <h2 id="plan-h" className="o-h2">
                  {tr("Today’s practice")}</h2>
                <span className="o-meta">{tr("About {count} min", { count: minutes })}</span>
              </div>
              <ol className="o-stack">
                {tasks.map((t, i) => (
                  <li key={t.key} className="o-row" style={{ alignItems: "flex-start", gap: ".75em" }} data-testid={`plan-${t.key}`}>
                    {t.done ? (
                      <span className="o-node o-node-done">
                        <Icon name="check" />
                        <span className="o-sr">{tr("Done:")}</span>
                      </span>
                    ) : (
                      <span className="o-node" style={{ fontWeight: 700, color: "var(--ink)" }}>
                        {num(i + 1)}
                      </span>
                    )}
                    <div className="o-grow">
                      <div className="o-strong">{t.title}</div>
                      <div className="o-help">{t.why}</div>
                      <div className="o-meta">{t.time}</div>
                    </div>
                  </li>
                ))}
              </ol>
              {planDone && (
                <div className="o-card o-card-ok" style={{ padding: ".75em 1em" }}>
                  <div className="o-row o-strong" style={{ color: "var(--fo)" }}>
                    <Icon name="check" />
                    {tr("Today’s plan is done")}</div>
                  <div>{tr("Come back tomorrow for new reviews.")}</div>
                </div>
              )}
              <div className="o-desk" style={{ flexDirection: "column" }}>
                {startButton}
              </div>
            </section>
          </div>
          <div className="o-stack">
            <section className="o-card" aria-labelledby="imp-h">
              <h2 id="imp-h" className="o-h2">
                {tr("What to improve")}</h2>
              {improve.length === 0 && <p className="o-help">{tr("Nothing yet.")}</p>}
              <div className="o-list">
                {improve.map((it) => (
                  <Link key={it.title} href={it.href as never} className="o-libtn">
                    <span className={`o-ic-tile ${it.amber ? "o-ic-amber" : ""}`}>
                      <Icon name={it.icon} />
                    </span>
                    <span className="o-grow">
                      <span className="o-strong" style={{ display: "block" }}>
                        {it.title}
                      </span>
                      <span className="o-meta">{it.sub}</span>
                    </span>
                    <Icon name="chevronRight" />
                  </Link>
                ))}
              </div>
              {s.demo && <p className="o-meta">{tr("Demo history, not real results.")}</p>}
            </section>
            <div className="o-card" style={{ gap: 0 }}>
              <Link href="/readiness" className="o-libtn">
                <span className="o-ic-tile">
                  <Icon name="bars" />
                </span>
                <span className="o-grow">
                  <span className="o-strong" style={{ display: "block" }}>
                    {tr("Readiness details")}</span>
                  <span className="o-meta">{readinessTeaser(s)}</span>
                </span>
                <Icon name="chevronRight" />
              </Link>
              <Link href={jn.href as never} className="o-libtn">
                <span className="o-ic-tile">
                  <Icon name="journey" />
                </span>
                <span className="o-grow">
                  <span className="o-strong" style={{ display: "block" }}>
                    {tr(jn.title)}
                  </span>
                  <span className="o-meta">{tr(jn.sub)}</span>
                </span>
                <Icon name="chevronRight" />
              </Link>
            </div>
            {s.sessions > 0 && (
              <div className="o-card o-card-plain">
                <div className="o-sec-h">
                  <div className="o-strong">{tr("Want guided mock interviews?")}</div>
                  <span className="o-meta">{tr("Optional")}</span>
                </div>
                <div className="o-help">{tr("Proposed 90-day pass. Core practice stays free.")}</div>
                <Link href="/interview/coach" className="o-btn o-btn-g" style={{ alignSelf: "flex-start" }}>
                  {tr("See what’s included")}
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
      {sheet === "filing" && <FilingSheet profile={s.profile} onClose={() => setSheet(null)} />}
      {sheet === "interview" && <MilestoneSheet slotKey="interview" journey={s.journey} filing={s.profile.filingDate} today={s.today} initialStatus={s.journey.interview.status === "none" ? "scheduled" : s.journey.interview.status} onClose={() => setSheet(null)} onSaved={() => router.refresh()} />}
    </Screen>
  );
}
