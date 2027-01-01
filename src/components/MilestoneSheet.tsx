"use client";
import { useI18n } from "@/i18n/LanguageProvider";
import { useState } from "react";
import { MILESTONES, PENDING_STATES, needsDate, validateMilestone, type Journey, type MilestoneKey } from "@/domain/journey";
import { routeFor } from "@/lib/path";
import { getProfile, saveJourney, saveProfile, setJourneySlot } from "@/lib/store/repo";
import { ErrorLine, Sheet, useToast } from "./Overlay";

export function MilestoneSheet({ slotKey, journey, filing, today, initialStatus, onClose, onSaved }: { slotKey: MilestoneKey; journey: Journey; filing: string | null; today: string; initialStatus?: string; onClose: () => void; onSaved?: () => void }) {
  const { tr, words } = useI18n();
  const { toast } = useToast();
  const def = MILESTONES.find((m) => m.key === slotKey)!;
  const current = slotKey === "filed" ? { status: filing ? "done" : "none", date: filing ?? "" } : journey[slotKey];
  const [status, setStatus] = useState(initialStatus ?? current.status);
  const [date, setDate] = useState(current.date);
  const [err, setErr] = useState("");
  const dateLabel = PENDING_STATES.has(status) ? "Appointment date" : status === "reused" ? "Date of notice (optional)" : "Date";
  const help = slotKey === "filed" ? "This can change your test." : slotKey === "decision" ? "The oath is a separate step." : "Use your notice.";

  const save = async () => {
    const e = validateMilestone({ key: slotKey, status, date }, filing, today, words);
    if (e) return setErr(e);
    if (slotKey === "filed") {
      const p = await getProfile();
      const prev = { filingDate: p.filingDate, filingDateUnknown: p.filingDateUnknown };
      const next = { filingDate: status === "done" ? date : null, filingDateUnknown: status !== "done" };
      await saveProfile(next);
      toast(tr("Saved. Study path: {test}.", { test: tr(routeFor({ ...next, specialConsideration: p.specialConsideration }).short) }), () => saveProfile(prev));
    } else {
      const prevJ = journey;
      await setJourneySlot(slotKey, { status, date: status === "none" ? "" : date || "" });
      toast(tr("{title} saved.", { title: tr(def.title) }), () => saveJourney(prevJ));
    }
    onSaved?.();
    onClose();
  };

  return (
    <Sheet title={tr("Edit: {title}", { title: tr(def.title) })} onClose={onClose}>
      <p className="o-help">{tr(help)}</p>
      <div>
        <label className="o-label" htmlFor="ms-status">
          {tr("Status")}
        </label>
        <select
          id="ms-status"
          className="o-input"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setErr("");
          }}
        >
          {def.opts.map((o) => (
            <option key={o[0]} value={o[0]}>
              {tr(o[1])}
            </option>
          ))}
        </select>
      </div>
      {status !== "none" && (
        <div>
          <label className="o-label" htmlFor="ms-date">
            {tr(dateLabel)}
          </label>
          <input
            id="ms-date"
            className="o-input"
            type="date"
            value={date}
            aria-invalid={err ? "true" : "false"}
            aria-describedby="ms-err"
            onChange={(e) => {
              setDate(e.target.value);
              setErr("");
            }}
          />
          {err && <ErrorLine id="ms-err">{err}</ErrorLine>}
          {!needsDate(slotKey, status) && <div className="o-meta" style={{ marginTop: ".375em" }}>{tr("Optional for a reuse notice.")}</div>}
        </div>
      )}
      <div className="o-meta">{tr("Saved as manually entered.")}</div>
      <div className="o-actions-2">
        <button className="o-btn o-btn-n" type="button" onClick={onClose}>
          {tr("Cancel")}
        </button>
        <button className="o-btn o-btn-p" type="button" onClick={save} data-testid="save-milestone">
          {tr("Save")}
        </button>
      </div>
    </Sheet>
  );
}
