"use client";
import { BanglaPreviewNotice, useI18n } from "@/i18n/LanguageProvider";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { todayDateOnly } from "@/domain/dates";
import { emptyJourney, statusLabel } from "@/domain/journey";
import type { StudyProfile } from "@/domain/types";
import { useSession } from "@/lib/auth-client";
import { allPacks } from "@/lib/content";
import { loadDemoLearner } from "@/lib/demo";
import { guide } from "@/lib/guide";
import { clearOfflineCaches, downloadForOffline, OFFLINE_CACHE_VERSION } from "@/lib/offline";
import { destroyDb } from "@/lib/store/db";
import { exportAll, getMeta, listChecklist, listReports, outboxSummary, resetPractice, saveJourney, saveProfile, setChecklist, setMeta } from "@/lib/store/repo";
import { useData } from "@/lib/store/useData";
import { loadSnapshot } from "@/lib/today";
import { US_STATES } from "@/lib/us-states";
import { FilingSheet } from "@/components/FilingSheet";
import { Icon } from "@/components/icons";
import { MilestoneSheet } from "@/components/MilestoneSheet";
import { ErrorLine, Sheet, useToast } from "@/components/Overlay";
import { Screen } from "@/components/Screen";

const HOURS = Array.from({ length: 24 }, (_, h) => ({ v: h, l: `${h % 12 === 0 ? 12 : h % 12}:00 ${h < 12 ? "AM" : "PM"}` }));

export default function SettingsPage() {
  const { tr, showDate } = useI18n();
  const router = useRouter();
  const { toast } = useToast();
  const { data: session } = useSession();
  const { data: s } = useData(loadSnapshot);
  const { data: extra } = useData(async () => ({ reports: await listReports(), outbox: await outboxSummary(), checklist: await listChecklist(), demo: Boolean(await getMeta<boolean>("illustrative")) }));
  const [sheet, setSheet] = useState<"filing" | "interview" | "export" | "reset" | "delete" | null>(null);
  const [busy, setBusy] = useState(false);
  const [delText, setDelText] = useState("");
  const [delErr, setDelErr] = useState(false);
  // Controls reflect a change immediately; the store write follows.
  const [draft, setDraft] = useState<StudyProfile | null>(null);
  if (!s || !extra) return null;
  const p = draft ?? s.profile;
  const rem = p.reminders;
  const update = (patch: Partial<StudyProfile>) => {
    setDraft({ ...p, ...patch });
    void saveProfile(patch);
  };
  const setRem = (patch: Partial<StudyProfile["reminders"]>) => update({ reminders: { ...rem, ...patch } });
  const remCount = (rem.daily ? 1 : 0) + (rem.review ? 1 : 0) + extra.checklist.filter((c) => c.remind && !c.completedAt).length;
  const iv = s.journey.interview;

  const download = async () => {
    setBusy(true);
    const r = await downloadForOffline();
    setBusy(false);
    if (r.ok) {
      await setMeta("offlineDownload", { at: new Date().toISOString(), cached: r.cached, cacheVersion: OFFLINE_CACHE_VERSION });
      toast(tr("Saved {count} files for offline use. Listening uses the voices on this device.", { count: r.cached }));
    } else toast(r.error);
  };
  const removeDownload = async () => {
    await clearOfflineCaches();
    await setMeta("offlineDownload", null);
    toast("Download removed. Questions still work online; practice offline needs the download.");
  };
  const doExport = async () => {
    const payload = await exportAll();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `oathsteps-export-${payload.exportedAt.slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    setSheet(null);
    toast(tr("Exported {count} practice records, your journey and settings.", { count: payload.attempts.length }));
  };
  const doReset = async () => {
    await resetPractice();
    setSheet(null);
    toast("Practice progress reset.");
  };
  const doDelete = async () => {
    if (delText !== "DELETE") return setDelErr(true);
    setBusy(true);
    await destroyDb();
    await clearOfflineCaches();
    setBusy(false);
    setSheet(null);
    router.push("/");
    router.refresh();
  };
  const loadDemo = async () => {
    setBusy(true);
    await loadDemoLearner(todayDateOnly());
    setBusy(false);
    toast(tr("Loaded a returning learner with illustrative, fictional history."));
  };
  const clearDemo = async () => {
    await resetPractice();
    // The demo's interview date and checklist are fictional too.
    await saveJourney(emptyJourney());
    for (const c of extra.checklist) await setChecklist({ itemId: c.itemId, completedAt: null, remind: false });
    await saveProfile({ onboarded: false, filingDate: null, filingDateUnknown: false, specialConsideration: false, state: null });
    toast("Demo data cleared.");
    router.push("/");
  };

  return (
    <Screen title={tr("Settings")} tab="today" back="/" showSettings={false} demo={extra.demo}>
      <div className="o-page">
        <h1 className="o-h1">{tr("Settings")}</h1>
        <BanglaPreviewNotice />
        <div className="o-cols">
          <div className="o-stack">
            <section className="o-card">
              <h2 className="o-h2">{tr("Reading and listening")}</h2>
              <div>
                <label className="o-label" htmlFor="set-lang">
                  {tr("Help language")}</label>
                <select id="set-lang" className="o-input" value={p.studyLanguage} onChange={(e) => update({ studyLanguage: e.target.value === "bn" ? "bn" : "en" })}>
                  <option value="en">English</option><option value="bn">বাংলা · প্রিভিউ</option>
                </select>
                <div className="o-meta" style={{ marginTop: ".375em" }}>
                  English / বাংলা
                </div>
              </div>
              <fieldset style={{ border: 0, margin: 0, padding: 0 }}>
                <legend className="o-label">{tr("Appearance")}</legend>
                <div className="o-seg">
                  {(["system", "light", "dark"] as const).map((t) => (
                    <label key={t} className={p.theme === t ? "o-on" : ""}>
                      <input type="radio" name="theme" checked={p.theme === t} onChange={() => update({ theme: t })} />
                      <span>{t === "system" ? tr("System") : t === "light" ? tr("Light") : tr("Dark")}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <fieldset style={{ border: 0, margin: 0, padding: 0 }}>
                <legend className="o-label">{tr("Text size")}</legend>
                <div className="o-seg">
                  {([["normal", tr("Default")], ["large", tr("Large")], ["xlarge", tr("Larger")]] as const).map(([v, l]) => (
                    <label key={v} className={p.textSize === v ? "o-on" : ""}>
                      <input type="radio" name="ts" checked={p.textSize === v} onChange={() => update({ textSize: v })} />
                      <span>{tr(l)}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <fieldset style={{ border: 0, margin: 0, padding: 0 }}>
                <legend className="o-label">{tr("Audio speed")}</legend>
                <div className="o-seg">
                  {([[0.8, tr("Slower")], [1, tr("Normal")], [1.2, tr("Faster")]] as const).map(([v, l]) => (
                    <label key={v} className={p.audioRate === v ? "o-on" : ""}>
                      <input type="radio" name="sp" checked={p.audioRate === v} onChange={() => update({ audioRate: v })} />
                      <span>{tr(l)}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <label className="o-switch">
                <input type="checkbox" role="switch" checked={p.reduceMotion} onChange={() => update({ reduceMotion: !p.reduceMotion })} />
                <span className="o-switch-ui" />
                <span>{tr("Reduce motion")}</span>
              </label>
            </section>
            <section className="o-card">
              <h2 className="o-h2">{tr("Reminders")}</h2>
              <label className="o-switch">
                <input type="checkbox" role="switch" checked={rem.study} onChange={() => setRem({ study: !rem.study })} />
                <span className="o-switch-ui" />
                <span className="o-grow">
                  <span className="o-strong">{tr("Study reminders")}</span>
                </span>
              </label>
              {rem.study && (
                <div className="o-stack-xs" style={{ paddingLeft: ".25em" }}>
                  <label className="o-check">
                    <input type="checkbox" checked={rem.daily} onChange={() => setRem({ daily: !rem.daily })} />
                    <span>{tr("Daily practice")}</span>
                  </label>
                  <label className="o-check">
                    <input type="checkbox" checked={rem.review} onChange={() => setRem({ review: !rem.review })} />
                    <span>{tr("When reviews are due")}</span>
                  </label>
                  <div className="o-grid2">
                    <div>
                      <label className="o-label" htmlFor="q-from">
                        {tr("Quiet from")}</label>
                      <select id="q-from" className="o-input" value={rem.quietFrom} onChange={(e) => setRem({ quietFrom: Number(e.target.value) })}>
                        {HOURS.map((h) => (
                          <option key={h.v} value={h.v}>
                            {h.l}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="o-label" htmlFor="q-to">
                        {tr("Quiet until")}</label>
                      <select id="q-to" className="o-input" value={rem.quietTo} onChange={(e) => setRem({ quietTo: Number(e.target.value) })}>
                        {HOURS.map((h) => (
                          <option key={h.v} value={h.v}>
                            {h.l}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  {rem.quietFrom === rem.quietTo && <ErrorLine>{tr("Start and end can’t be the same time.")}</ErrorLine>}
                  <div className="o-meta">{tr("Study reminders on: {count}", { count: remCount })}</div>
                </div>
              )}
              <label className="o-switch" style={{ paddingTop: ".5em", borderTop: "1px solid var(--line)" }}>
                <input type="checkbox" role="switch" checked={rem.appointments} onChange={() => setRem({ appointments: !rem.appointments })} />
                <span className="o-switch-ui" />
                <span className="o-grow">
                  <span className="o-strong">{tr("Appointment reminders")}</span>
                  <br />
                  <span className="o-meta">{tr("7 days and 1 day before")}</span>
                </span>
              </label>
              <p className="o-meta">{tr("Reminders show inside the app and in your calendar export. No push notifications are sent.")}</p>
            </section>
          </div>
          <div className="o-stack">
            <section className="o-card">
              <h2 className="o-h2">{tr("Your study path")}</h2>
              <div className="o-li" style={{ paddingTop: 0 }}>
                <div className="o-grow">
                  <div className="o-meta">{tr("Civics test")}</div>
                  <div className="o-strong" data-testid="settings-path">
                    {tr(s.route.short)}
                  </div>
                  <div className="o-meta">{p.filingDate ? tr("Filed {date}", { date: showDate(p.filingDate) }) : tr("No filing date")}</div>
                </div>
                <button className="o-btn o-btn-g" type="button" onClick={() => setSheet("filing")}>
                  {tr("Change")}</button>
              </div>
              <div className="o-li">
                <div className="o-grow">
                  <div className="o-meta">{tr("Interview date (optional)")}</div>
                  <div className="o-strong">{iv.date ? `${showDate(iv.date)} · ${tr(statusLabel("interview", iv.status))}` : tr("Not added")}</div>
                </div>
                <button className="o-btn o-btn-g" type="button" onClick={() => setSheet("interview")}>
                  {tr("Change")}</button>
              </div>
              <div className="o-li">
                <div className="o-grow">
                  <div className="o-meta">{tr("State or territory (optional)")}</div>
                  <select className="o-input" value={p.state ?? ""} onChange={(e) => update({ state: e.target.value || null })} aria-label={tr("State or territory")}>
                    <option value="">{tr("Choose one (optional)")}</option>
                    {US_STATES.map((st) => (
                      <option key={st.code} value={st.code}>
                        {st.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </section>
            <section className="o-card">
              <h2 className="o-h2">{tr("Offline")}</h2>
              <div className="o-row">
                <span className={`o-tag ${s.downloaded ? "o-tag-ok" : "o-tag-n"}`}>{s.downloaded ? tr("Downloaded") : tr("Not downloaded")}</span>
                <span className="o-meta">{tr("App and all questions")}</span>
              </div>
              {!s.downloaded ? (
                <button className="o-btn o-btn-s" type="button" onClick={download} disabled={busy} style={{ alignSelf: "flex-start" }} data-testid="download-offline">
                  <Icon name="download" />
                  {tr("Download for offline use")}</button>
              ) : (
                <button className="o-btn o-btn-g" type="button" onClick={removeDownload} style={{ alignSelf: "flex-start" }}>
                  {tr("Remove download")}</button>
              )}
            </section>
            <section className="o-card">
              <h2 className="o-h2">{tr("Account and sync")}</h2>
              <p className="o-help">{session ? `${tr("Signed in as {email}.", { email: session.user.email })} ${tr("Changes waiting to sync: {pending}. Failed: {failed}.", { pending: extra.outbox.pending, failed: extra.outbox.failed })}` : tr("Optional. Keeps your progress across devices. Guest study is complete without one.")}</p>
              <Link href="/account" className="o-btn o-btn-n" style={{ justifyContent: "flex-start" }}>
                <Icon name="person" />
                {session ? tr("Manage account and sync") : tr("Create account or sign in")}
              </Link>
            </section>
            <section className="o-card">
              <h2 className="o-h2">{tr("Your data")}</h2>
              <p className="o-help">{tr("Stays on this device unless you sign in and choose to sync.")}</p>
              <button className="o-btn o-btn-n" type="button" onClick={() => setSheet("export")} style={{ justifyContent: "flex-start" }} data-testid="export-json">
                <Icon name="upload" />
                {tr("Export my study data")}</button>
              <button className="o-btn o-btn-n" type="button" onClick={() => setSheet("reset")} style={{ justifyContent: "flex-start" }} data-testid="reset-practice">
                <Icon name="again" />
                {tr("Reset practice progress")}</button>
              <button className="o-btn o-btn-d" type="button" onClick={() => setSheet("delete")} style={{ justifyContent: "flex-start" }} data-testid="delete-all">
                <Icon name="trash" />
                {tr("Delete all data")}</button>
              {extra.reports.length > 0 && <p className="o-meta">{tr("Saved answer reports included in the export: {count}.", { count: extra.reports.length })}</p>}
            </section>
            <section className="o-proto">
              <div className="o-meta">{tr("Demo data")}</div>
              <p className="o-help">{tr("Load a fictional returning learner to explore the app. Replaces practice progress; labeled Demo until cleared.")}</p>
              <div className="o-actions-2">
                <button className="o-btn o-btn-n" type="button" onClick={clearDemo} disabled={busy || !extra.demo}>
                  {tr("Clear demo")}</button>
                <button className="o-btn o-btn-n" type="button" onClick={loadDemo} disabled={busy} data-testid="load-demo">
                  {tr("Returning learner")}</button>
              </div>
              <p className="o-meta">{tr("Fictional data.")}</p>
            </section>
            <section className="o-card" style={{ gap: ".375em" }}>
              <h2 className="o-h2">{tr("Content and review")}</h2>
              {allPacks().map((pk) => (
                <p key={pk.packId} className="o-meta">
                  {tr("{title}: pack {version}, retrieved {date}.", { title: tr(pk.title), version: pk.version, date: showDate(pk.source.retrievedAt.slice(0, 10)) })} {pk.review.humanReviewed ? tr("Reviewed {date} by {reviewer}.", { date: showDate(pk.review.reviewedAt), reviewer: pk.review.reviewerCredential ?? "" }) : tr("Machine-checked, not yet expert-reviewed.")}
                </p>
              ))}
              <p className="o-meta">{tr("Guide {version}.", { version: guide.version })} {guide.review.humanReviewed ? tr("Reviewed {date} by {reviewer}.", { date: showDate(guide.review.humanReviewedAt), reviewer: guide.review.reviewerCredential ?? "" }) : tr("Draft, not expert-reviewed.")}</p>
              <p className="o-meta">{tr("OathSteps is a private study tool. Not affiliated with USCIS. Not legal advice.")}</p>
              <p className="o-meta">
                <Link href="/privacy">{tr("Privacy notice")}</Link> · <Link href="/terms">{tr("Terms of use")}</Link>
              </p>
            </section>
          </div>
        </div>
      </div>

      {sheet === "filing" && <FilingSheet profile={p} onClose={() => setSheet(null)} />}
      {sheet === "interview" && <MilestoneSheet slotKey="interview" journey={s.journey} filing={p.filingDate} today={s.today} initialStatus={iv.status === "none" ? "scheduled" : iv.status} onClose={() => setSheet(null)} />}
      {sheet === "export" && (
        <Sheet title={tr("Export my study data")} onClose={() => setSheet(null)}>
          <p>{tr("Settings, practice, journey dates and checklist. No audio.")}</p>
          <p className="o-meta">{tr("A JSON file is saved to your downloads.")}</p>
          <button className="o-btn o-btn-p o-btn-block" type="button" onClick={doExport} data-testid="confirm-export">
            {tr("Export file")}
          </button>
        </Sheet>
      )}
      {sheet === "reset" && (
        <Sheet title="Reset practice progress?" onClose={() => setSheet(null)}>
          <p>{tr("Clears practice and mocks. Journey and settings stay.")}</p>
          <div className="o-actions-2">
            <button className="o-btn o-btn-n" type="button" onClick={() => setSheet(null)}>
              {tr("Cancel")}</button>
            <button className="o-btn o-btn-d" type="button" onClick={doReset} data-testid="confirm-reset">
              {tr("Reset progress")}
            </button>
          </div>
        </Sheet>
      )}
      {sheet === "delete" && (
        <Sheet title="Delete all data?" onClose={() => setSheet(null)}>
          <p>{tr("Deletes everything on this device. Can’t be undone.")}{session ? ` ${tr("Your account keeps what was synced; delete it from the Account page too.")}` : ""}</p>
          <div>
            <label className="o-label" htmlFor="del-in">
              {tr("Type DELETE to confirm")}
            </label>
            <input
              id="del-in"
              className="o-input"
              value={delText}
              onChange={(e) => {
                setDelText(e.target.value);
                setDelErr(false);
              }}
              autoComplete="off"
              aria-invalid={delErr ? "true" : "false"}
              aria-describedby="del-err"
            />
            {delErr && <ErrorLine id="del-err">{tr("Type DELETE in capital letters to continue.")}</ErrorLine>}
          </div>
          <div className="o-actions-2">
            <button className="o-btn o-btn-n" type="button" onClick={() => setSheet(null)}>
              {tr("Cancel")}</button>
            <button className="o-btn o-btn-d" type="button" onClick={doDelete} disabled={busy} data-testid="confirm-delete">
              {tr("Delete everything")}
            </button>
          </div>
        </Sheet>
      )}
    </Screen>
  );
}
