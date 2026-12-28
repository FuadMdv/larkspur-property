"use client";

import { CalendarCheck, Check, ClipboardCheck, Play } from "lucide-react";
import { useState } from "react";
import { clockTime, dayOf } from "@/lib/clock";
import { dollars } from "@/lib/money";
import type { CostLine } from "@/lib/types";
import type { VendorJob } from "@/lib/views/vendor";
import { CostForm } from "./CostForm";
import { Tile } from "./ui";
import { useSend } from "./use-send";

const NEW_ESTIMATE: CostLine[] = [
  { code: "service-call", label: "Service call", kind: "labor", quantity: 1, unitCents: 0 },
  { code: "labor", label: "Labor", kind: "labor", quantity: 1, unitCents: 0 },
];

/** The vendor sees one step at a time: visit, estimate, start, finish, invoice. */
export function VendorStep({ token, job }: { token: string; job: VendorJob }) {
  const { send, isSending, error } = useSend(`/api/job/${token}`);
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const { estimate } = job;

  const step = () => {
    if (job.invoice) return <><h3>Invoice {job.invoice.number} is in</h3><p>{dollars(job.invoice.totalCents)}. Larkspur checks it against the estimate.</p></>;
    if (job.finishedAt) {
      return (
        <>
          <h3>Send your invoice</h3>
          <label className="field">Invoice number<input className="input" value={invoiceNumber} onChange={(e) => setInvoiceNumber(e.target.value)} maxLength={30} /></label>
          <CostForm key="invoice" start={estimate?.lines ?? []} areNamesFixed button="Send invoice" isSending={isSending || !invoiceNumber.trim()} onSend={(lines) => send({ action: "invoice", number: invoiceNumber, lines })} />
        </>
      );
    }
    if (job.startedAt) {
      return (
        <form className="stack" onSubmit={(e) => { e.preventDefault(); void send({ action: "finish", summary: new FormData(e.currentTarget).get("summary") }); }}>
          <h3>Finish the job</h3>
          <label className="field">What did you do?<input className="input" name="summary" placeholder="Replaced the outlet" required minLength={3} maxLength={140} /></label>
          <button className="button button-main" disabled={isSending}><Check /> Work is finished</button>
        </form>
      );
    }
    if (!job.visit) return <><h3>Pick a time</h3><VisitForm job={job} isMain isSending={isSending} onSend={(visit) => send({ action: "visit", ...visit })} /></>;
    if (!estimate || estimate.answer === "Declined") {
      return (
        <>
          <h3>{estimate ? "Send a new estimate" : "Send your estimate"}</h3>
          {estimate && <p className="red">The estimate for {dollars(estimate.totalCents)} was declined.</p>}
          <CostForm key="estimate" start={NEW_ESTIMATE} button="Send estimate" isSending={isSending} onSend={(lines) => send({ action: "estimate", lines })} />
        </>
      );
    }
    if (job.canStart) {
      return (
        <>
          <h3>You can start</h3>
          <p>Your estimate for {dollars(estimate.totalCents)} is approved. Press this when you begin.</p>
          <button className="button button-main" disabled={isSending} onClick={() => send({ action: "start" })}><Play /> Start work</button>
        </>
      );
    }
    return <><h3>Please wait with the work</h3><p>Your estimate for {dollars(estimate.totalCents)} is not approved yet. This page changes when it is.</p></>;
  };

  return (
    <Tile icon={ClipboardCheck} title="Your next step" isMain className="public-task">
      {job.warrantyNote && !job.finishedAt && <p className="red">{job.warrantyNote}</p>}
      {step()}
      {error && <p className="red" role="alert">{error}</p>}
      {job.visit && !job.startedAt && <details><summary>Change the time</summary><VisitForm job={job} isSending={isSending} onSend={(visit) => send({ action: "visit", ...visit })} /></details>}
    </Tile>
  );
}

type Visit = { day: string; from: string; to: string };
type VisitFormProps = { job: VendorJob; isMain?: boolean; isSending: boolean; onSend: (visit: Visit) => void };

function VisitForm({ job, isMain, isSending, onSend }: VisitFormProps) {
  const [visit, setVisit] = useState<Visit>(job.visit ? { day: dayOf(job.visit.from), from: clockTime(job.visit.from), to: clockTime(job.visit.to) } : { day: job.dueDay, from: "", to: "" });
  const field = (name: keyof Visit, label: string, type: string) => (
    <label className="field">{label}<input className="input" type={type} value={visit[name]} required onChange={(e) => setVisit({ ...visit, [name]: e.target.value })} /></label>
  );
  return (
    <form className="stack" onSubmit={(e) => { e.preventDefault(); onSend(visit); }}>
      {field("day", "Day", "date")}
      <div className="field-pair">{field("from", "From", "time")}{field("to", "To", "time")}</div>
      <button className={isMain ? "button button-main" : "button"} disabled={isSending}><CalendarCheck /> {isMain ? "Accept with this time" : "Save the time"}</button>
    </form>
  );
}
