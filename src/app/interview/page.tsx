"use client";
import { useI18n } from "@/i18n/LanguageProvider";
import Link from "next/link";
import tasksJson from "../../../content/english/tasks.json";
import { useData } from "@/lib/store/useData";
import { lastEnglish, loadSnapshot } from "@/lib/today";
import { Icon, type IconName } from "@/components/icons";
import { ExtLink, Screen } from "@/components/Screen";

const tasks = tasksJson as { instructions: unknown[]; vocabulary: unknown[]; conversation: unknown[] };

export default function InterviewPage() {
  const { tr, showDay } = useI18n();
  const { data: s } = useData(loadSnapshot);
  if (!s) return null;
  const rd = lastEnglish(s, "reading");
  const wr = lastEnglish(s, "writing");
  const rows: { title: string; sub: string; meta: string; icon: IconName; href: string }[] = [
    { title: "Civics out loud", sub: "Voice optional", meta: tr("5 questions from your list"), icon: "mic", href: "/interview/voice" },
    { title: "Reading", sub: "Read one sentence aloud", meta: rd ? tr("Last practiced {date}", { date: showDay(rd.at) }) : tr("Not practiced yet"), icon: "guide", href: "/interview/reading" },
    { title: "Writing", sub: "Write one sentence you hear", meta: wr ? tr("Last practiced {date}", { date: showDay(wr.at) }) : tr("Not practiced yet"), icon: "pencil", href: "/interview/writing" },
    { title: "Interview instructions", sub: "What the officer may say", meta: tr("{count} common phrases", { count: tasks.instructions.length }), icon: "interview", href: "/interview/instructions" },
    { title: "N-400 words and conversation", sub: "Key words, truthful answers", meta: tr("{words} words · {prompts} prompts", { words: tasks.vocabulary.length, prompts: tasks.conversation.length }), icon: "doc", href: "/interview/n400" },
  ];
  return (
    <Screen title="OathSteps" tab="interview" demo={s.demo}>
      <div className="o-page">
        <div className="o-stack-s">
          <h1 className="o-h1">{tr("Interview practice")}</h1>
          <p className="o-help">{tr("Civics, reading, writing and listening.")}</p>
        </div>
        <div className="o-cols">
          <div className="o-stack">
            <section className="o-card" style={{ gap: 0 }}>
              {rows.map((r) => (
                <Link key={r.href} href={r.href as never} className="o-libtn">
                  <span className="o-ic-tile">
                    <Icon name={r.icon} />
                  </span>
                  <span className="o-grow">
                    <span className="o-strong" style={{ display: "block" }}>
                      {tr(r.title)}
                    </span>
                    <span className="o-help" style={{ display: "block" }}>
                      {tr(r.sub)}
                    </span>
                    <span className="o-meta">{r.meta}</span>
                  </span>
                  <Icon name="chevronRight" />
                </Link>
              ))}
            </section>
          </div>
          <div className="o-stack">
            <div className="o-card o-card-guide">
              <div className="o-row o-strong">
                <Icon name="info" />
                {tr("Always answer truthfully")}
              </div>
              <div>{tr("Use your own true answers. We never suggest them.")}</div>
            </div>
            <section className="o-card">
              <h2 className="o-h2">{tr("English at the interview")}</h2>
              <ul className="o-stack-s">
                <li>
                  <span className="o-strong">{tr("Reading:")}</span> {tr("1 of up to 3 sentences")}
                </li>
                <li>
                  <span className="o-strong">{tr("Writing:")}</span> {tr("1 of up to 3 sentences")}
                </li>
                <li>
                  <span className="o-strong">{tr("Speaking:")}</span> {tr("throughout the interview")}
                </li>
              </ul>
              <ExtLink href="https://www.uscis.gov/sites/default/files/document/guides/test_components.pdf"><span lang="en">USCIS: Test components (PDF)</span></ExtLink>
            </section>
            {s.sessions > 0 && (
              <div className="o-card o-card-plain">
                <div className="o-sec-h">
                  <div className="o-strong">{tr("Coach pass")}</div>
                  <span className="o-meta">{tr("Proposed · optional")}</span>
                </div>
                <div className="o-help">{tr("Guided mocks and voice feedback, 90 days.")}</div>
                <Link href="/interview/coach" className="o-btn o-btn-g" style={{ alignSelf: "flex-start" }}>
                  {tr("Learn more")}
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </Screen>
  );
}
