"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { checkInvoice, type InvoiceCheck } from "@/lib/invoice-check";
import { lineNotes, type LineNote } from "@/lib/line-notes";
import { dollars, lineCents, totalCents } from "@/lib/money";
import type { CostLine } from "@/lib/types";
import type { InvoiceRow } from "@/lib/views/manager";
import { useSend } from "../use-send";

/**
 * A vendor's bill, already checked. Only the lines in question are named: the wrong amount is struck out, the right
 * one stands beside it with the reason. The lines that are as agreed stand as one sum.
 * Accepting a line redoes the sum with the same function the server uses for the decision.
 */
export function BillCheck({ invoice, onDecided }: { invoice: InvoiceRow; onDecided: (what: string) => void }) {
  const [accepted, setAccepted] = useState<string[]>([]);
  const [reason, setReason] = useState("");
  const { send, isSending, error } = useSend(`/api/invoices/${invoice.id}`);
  const { papers, vendorName, place, summary, number } = invoice;
  const check = checkInvoice({ ...papers, accepted });
  const notes = lineNotes(invoice);
  const questioned = papers.invoice.lines.filter((line) => notes.has(line.code));
  const agreed = papers.invoice.lines.filter((line) => !notes.has(line.code));
  const isRight = !check.holdCents && !check.claimCents;
  const toggle = (code: string) => setAccepted(accepted.includes(code) ? accepted.filter((c) => c !== code) : [...accepted, code]);

  const decide = async (event: FormEvent) => {
    event.preventDefault();
    const answer = await send({ action: "approve", letGo: [], accepted, note: reason.trim() || null });
    if (answer !== null) onDecided(`${vendorName}: ${check.payCents ? `approved ${dollars(check.payCents)}` : "nothing paid"}`);
  };

  return (
    <form className="bill" onSubmit={decide}>
      <header className="bill-head">
        <div><h3>{vendorName}</h3><small>{summary}, {place}</small></div>
        <Link href={`/invoices?id=${invoice.id}`}>{number}</Link>
      </header>

      <ul className="bill-lines">
        {questioned.map((line) => (
          <BillLine key={line.code} line={line} note={notes.get(line.code)} isAccepted={accepted.includes(line.code)} onToggle={() => toggle(line.code)} />
        ))}
        {agreed.length > 0 && <li><span className="bill-line quiet">{agreed.length === 1 ? agreed[0].label : `${agreed.length} lines as agreed`}</span><span className="bill-amount">{dollars(totalCents(agreed))}</span></li>}
      </ul>

      <footer className="bill-foot">
        <p><strong>Pay {dollars(check.payCents)}</strong><span className={isRight ? undefined : "saved"}>{verdict(check)}</span></p>
        {check.needsReason && <input className="input" required minLength={3} maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Your reason" aria-label="Your reason, for the record" />}
        <button className="button button-main" disabled={isSending}><Check />{check.payCents ? "Approve" : "Pay nothing"}</button>
      </footer>
      {error && <p className="red" role="alert">{error}</p>}
    </form>
  );
}

type BillLineProps = { line: CostLine; note?: LineNote; isAccepted: boolean; onToggle: () => void };

function BillLine({ line, note, isAccepted, onToggle }: BillLineProps) {
  const askedCents = lineCents(line);
  const payCents = note && !isAccepted ? note.payCents : askedCents;
  return (
    <li>
      <span className="bill-line">{line.label}{line.code === "labor" && `, ${line.quantity} h`}</span>
      {note && (
        <span className="bill-reason" data-accepted={isAccepted || undefined} title={note.source}>
          <span>{isAccepted ? "Accepted by you" : note.text}</span>
          <button type="button" onClick={onToggle} aria-label={isAccepted ? `Question ${line.label} again` : `Accept ${line.label}`}>{isAccepted ? "Undo" : "Accept"}</button>
        </span>
      )}
      {payCents !== askedCents && <del>{dollars(askedCents)}</del>}
      <span className="bill-amount">{dollars(payCents)}</span>
    </li>
  );
}

function verdict({ holdCents, claimCents }: InvoiceCheck) {
  if (holdCents) return `${dollars(holdCents)} held back`;
  return claimCents ? `Claim ${dollars(claimCents)}` : "Every line is right";
}
