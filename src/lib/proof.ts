import { dayOf, formatDate } from "./clock";
import type { CheckInput, Finding } from "./invoice-check";
import { dollars } from "./money";
import type { LinePrice } from "./price-check";

/** One fact of a proof, such as "Usual price $24". Exactly one of them is about the bill itself. */
export type ProofFact = { label: string; note: string; isThisBill?: true };

/** What a finding rests on. A price finding has one proof for every line that costs too much. */
export function proofsOf(finding: Finding, papers: CheckInput): ProofFact[][] {
  const { invoice, order, repairs, equipment, duplicates = [], prices = [] } = papers;
  const reported = dayOf(order.reportedAt);

  switch (finding.kind) {
    case "duplicate":
      return [[...duplicates.map((d) => ({ label: d.number, note: dollars(d.cents) })), { label: `${invoice.number}, this bill`, note: dollars(finding.cents), isThisBill: true }]];
    case "warranty": {
      const { orderId, until } = finding.warranty!;
      const repair = repairs.find((r) => r.orderId === orderId);
      const from = repair ? dayOf(repair.finishedAt) : equipment!.installedOn;
      return [[
        { label: repair ? "Repaired" : "Installed", note: formatDate(from) },
        { label: repair ? "Broke again" : "Broke", note: formatDate(reported), isThisBill: true },
        { label: "Covered until", note: formatDate(until) },
      ]];
    }
    case "repeat":
      return [[
        ...repairs.filter((r) => finding.evidence.some((fact) => fact.startsWith(r.orderId))).map((r) => ({ label: formatDate(dayOf(r.finishedAt)), note: dollars(r.paidCents) })),
        { label: "This repair", note: formatDate(dayOf(order.finishedAt ?? order.reportedAt)), isThisBill: true },
      ]];
    case "price":
      return prices.filter((p) => p.overCents > 0).map(priceProof);
    case "over_estimate":
      // The lines of the bill show this one: agreed and asked stand side by side there.
      return [];
  }
}

function priceProof({ label, cents, usual, overCents }: LinePrice): ProofFact[] {
  const isAboveUsual = usual !== null && overCents === cents - usual.medianCents;
  return [{ label: isAboveUsual ? "Usual price" : "Rate card", note: dollars(cents - overCents) }, { label, note: dollars(cents), isThisBill: true }];
}
