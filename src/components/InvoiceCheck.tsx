"use client";

import { Check, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { dayOf, formatDate, formatWhen } from "@/lib/clock";
import { checkInvoice, type CheckedLine, type Finding, type FindingKind } from "@/lib/invoice-check";
import { dollars } from "@/lib/money";
import { proofsOf } from "@/lib/proof";
import type { LinePrice } from "@/lib/price-check";
import type { InvoiceRow } from "@/lib/views/manager";
import { Photo } from "./Photo";
import { ProofFacts } from "./ProofFacts";
import { RepairHistory } from "./RepairHistory";
import { useSend } from "./use-send";

/**
 * One invoice with the proof of everything that is wrong with it.
 * Letting a finding go redoes the sum here with the same function the server uses for the decision.
 */
export function InvoiceCheck({ invoice }: { invoice: InvoiceRow }) {
  const [letGo, setLetGo] = useState<FindingKind[]>([]);
  const [note, setNote] = useState("");
  const { send, isSending, error } = useSend(`/api/invoices/${invoice.id}`);
  const check = checkInvoice({ ...invoice.papers, letGo });
  const isDecided = invoice.status === "approved";
  const payCents = isDecided ? (invoice.approvedCents ?? 0) : check.payCents;
  const moneyFindings = check.findings.filter((f) => f.cents > 0);
  const heldCents = check.invoicedCents - payCents;
  const toggle = (kind: FindingKind) => setLetGo(letGo.includes(kind) ? letGo.filter((k) => k !== kind) : [...letGo, kind]);
  const decide = (action: "approve" | "hold") => send({ action, letGo, note: note.trim() || null });

  return (
    <article className="card paper">
      <header className="paper-head">
        <Photo src={invoice.photo} alt={invoice.itemName} width={150} height={104} />
        <div>
          <h2>{invoice.vendorName}</h2>
          <p>{invoice.summary}, <Link href={`/orders/${invoice.orderId}`}>{invoice.place}</Link></p>
          <p>{invoice.number}, came {formatDate(dayOf(invoice.receivedAt))}</p>
        </div>
        <p className="paper-pay"><strong>{dollars(payCents)}</strong>{isDecided ? "approved" : "to pay"}{heldCents > 0 && <span className="saved">{dollars(heldCents)} held back</span>}</p>
      </header>

      {check.findings.map((finding) => (
        <FindingBlock key={finding.kind + finding.evidence[0]} finding={finding} invoice={invoice} isLetGo={letGo.includes(finding.kind)} isOnlyOne={moneyFindings.length < 2} onToggle={() => toggle(finding.kind)} />
      ))}
      {check.findings.length === 0 && <p className="paper-clear">Nothing to question. Every line stays within the estimate.</p>}
      {moneyFindings.length > 1 && check.holdCents > 0 && <p className="paper-clear">A line that is questioned twice is counted once.</p>}

      <table className="paper-lines">
        <thead><tr><th>Line</th><th className="num">Agreed</th><th className="num">Asked</th></tr></thead>
        <tbody>
          {check.lines.map((line) => (
            <tr key={line.code}>
              <td>{line.label}{line.note && <small>{line.note}</small>}</td>
              <td className="num">{line.approvedCents === null ? "None" : dollars(line.approvedCents)}</td>
              <td className={isQuestioned(line, letGo, invoice.papers.prices) ? "num found" : "num"}>{line.invoicedCents === null ? "None" : dollars(line.invoicedCents)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot><tr><td>Total</td><td className="num">{dollars(check.approvedCents)}</td><td className="num">{dollars(check.invoicedCents)}</td></tr></tfoot>
      </table>

      {invoice.history.length > 1 && <details className="history"><summary>Earlier repairs here</summary><RepairHistory invoice={invoice} /></details>}

      {isDecided ? <p className="paper-clear">Decided {invoice.decidedAt && formatWhen(invoice.decidedAt)}. {invoice.note}</p> : (
        <footer className="paper-decision">
          {check.needsReason && <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Your reason, for the record" aria-label="Your reason, for the record" maxLength={200} />}
          {invoice.status === "to_check" && <button className="button" disabled={isSending} onClick={() => decide("hold")}>Hold for now</button>}
          <button className="button button-main" disabled={isSending || (check.needsReason && note.trim().length < 3)} onClick={() => decide("approve")}>{payCents ? `Approve ${dollars(payCents)}` : "Pay nothing"}</button>
        </footer>
      )}
      {error && <p className="red" role="alert">{error}</p>}
    </article>
  );
}

type FindingBlockProps = { finding: Finding; invoice: InvoiceRow; isLetGo: boolean; /** Its sum already stands at the top of the bill. */ isOnlyOne: boolean; onToggle: () => void };

function FindingBlock({ finding, invoice, isLetGo, isOnlyOne, onToggle }: FindingBlockProps) {
  // Someone else pays this one: the earlier vendor or the maker.
  const isClaim = Boolean(finding.claimFromVendorId || finding.claimFromMaker);
  const canLetGo = invoice.status !== "approved" && finding.cents > 0 && !isClaim;
  return (
    <section className="finding" data-let-go={isLetGo || undefined}>
      <header>
        <h3>{finding.title}</h3>
        <p>{finding.cents > 0 && (!isOnlyOne || isClaim) && <b className={isLetGo ? undefined : "saved"}>{dollars(finding.cents)}</b>}{isClaim && ` to claim from ${invoice.claimFrom}`}</p>
        {canLetGo && <button className="button" onClick={onToggle}>{isLetGo ? <RotateCcw /> : <Check />}{isLetGo ? "Question it" : "Let it go"}</button>}
      </header>
      {proofsOf(finding, invoice.papers).map((facts, n) => <ProofFacts key={n} facts={facts} />)}
      <details><summary>Show the records</summary><ul>{finding.evidence.map((fact) => <li key={fact}>{fact}</li>)}</ul></details>
    </section>
  );
}

/** A held line, or one above the estimate or the usual price that nobody let go. */
const isQuestioned = (line: CheckedLine, letGo: FindingKind[], prices: LinePrice[] = []) =>
  line.isHeld ||
  (!letGo.includes("price") && prices.some((price) => price.code === line.code && price.overCents > 0)) ||
  (!letGo.includes("over_estimate") && (line.invoicedCents ?? 0) > (line.approvedCents ?? 0));
