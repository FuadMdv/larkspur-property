import { isAfterHours } from "./assign";
import { dayOf, formatDate, formatTime } from "./clock";
import type { CheckInput, Finding, InvoiceCheck } from "./invoice-check";
import { dollars, lineCents } from "./money";
import type { CostLine } from "./types";

/** Beside a questioned line: what is wrong, where that comes from, and how much of the line we pay. */
export type LineNote = { text: string; source: string; payCents: number };

type Bill = { papers: CheckInput; check: InvoiceCheck; claimFrom: string | null };

/** One note for every line in question, by the code of the line. */
export function lineNotes({ papers, check, claimFrom }: Bill): Map<string, LineNote> {
  const notes = new Map<string, LineNote>();
  for (const line of papers.invoice.lines) {
    // Findings come in order of weight, so a line questioned twice gets the stronger note.
    const finding = check.findings.find((f) => f.codes.includes(line.code));
    if (finding) notes.set(line.code, noteFor(finding, line, papers, claimFrom));
  }
  return notes;
}

function noteFor(finding: Finding, line: CostLine, papers: CheckInput, claimFrom: string | null): LineNote {
  switch (finding.kind) {
    case "duplicate": {
      const [first] = papers.duplicates!;
      return { text: `Already billed on ${first.number}`, source: `Came ${formatDate(dayOf(first.receivedAt))}`, payCents: 0 };
    }
    case "warranty": {
      const { until, orderId } = finding.warranty!;
      const isSomeoneElse = finding.claimFromVendorId || finding.claimFromMaker;
      return {
        text: isSomeoneElse ? `${claimFrom} owes us this` : `Warranty until ${formatDate(until)}`,
        source: finding.claimFromMaker ? `Installed ${formatDate(papers.equipment!.installedOn)}` : `Order ${orderId}`,
        // Someone else's warranty is a claim against them. This vendor is still paid in full.
        payCents: isSomeoneElse ? lineCents(line) : 0,
      };
    }
    case "repeat": {
      const last = papers.repairs.find((r) => r.vendorId === papers.invoice.vendorId)!;
      return { text: `They fixed this on ${formatDate(dayOf(last.finishedAt))}`, source: `Order ${last.orderId}`, payCents: 0 };
    }
    case "price": {
      const price = papers.prices!.find((p) => p.code === line.code)!;
      const isAboveUsual = price.usual && price.overCents === price.cents - price.usual.medianCents;
      const payCents = price.cents - price.overCents;
      return isAboveUsual
        ? { text: "Above the usual price", source: `${price.comparables.length} jobs we paid for`, payCents }
        : { text: `Agreed ${dollars(price.agreedUnitCents!)}${line.code === "labor" ? " an hour" : ""}`, source: "Rate card for 2026", payCents };
    }
    case "over_estimate":
      return aboveEstimate(line, papers);
  }
}

function aboveEstimate(line: CostLine, { order, estimate }: CheckInput): LineNote {
  const agreed = estimate?.status === "approved" ? estimate.lines.find((l) => l.code === line.code) : undefined;
  if (agreed) return { text: agreed.code === "labor" ? `Agreed ${agreed.quantity} h` : "Agreed for less", source: `Estimate, ${formatDate(dayOf(estimate!.sentAt))}`, payCents: lineCents(agreed) };
  // The strongest answer to a fee for late hours is the hour itself.
  if (line.code.startsWith("after-hours") && order.startedAt && !isAfterHours(order.startedAt)) return { text: `Work began at ${formatTime(order.startedAt)}`, source: `Work log, ${formatDate(dayOf(order.startedAt))}`, payCents: 0 };
  return { text: "Nobody agreed to this", source: estimate ? `Estimate, ${formatDate(dayOf(estimate.sentAt))}` : "No estimate", payCents: 0 };
}
