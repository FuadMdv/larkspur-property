import { dayOf, daysBetween, formatDate, formatSpan, formatWhen, hoursBetween } from "./clock";
import type { Duplicate } from "./duplicates";
import { earlierRepairs, laborCoveredUntil, partsCoveredUntil, type PastRepair } from "./history";
import { dollars, lineCents, totalCents } from "./money";
import type { LinePrice } from "./price-check";
import { REPEAT_DAYS, repairChain } from "./repeats";
import type { CostLine, Equipment, Estimate, FindingKind, Invoice, WorkOrder } from "./types";

export type { FindingKind };

export type Finding = {
  kind: FindingKind;
  title: string;
  evidence: string[];
  /** Codes of the lines it is about, to point at them on the screen. */
  codes: string[];
  cents: number;
  /** Set when someone else owes the money, so it cannot be held back from this invoice. */
  claimFromVendorId?: string;
  claimFromMaker?: string;
  /** For a warranty: the job it comes from and how long it still ran when the thing broke. */
  warranty?: { orderId: string | null; until: string; daysLeft: number };
};

export type CheckedLine = { code: string; label: string; approvedCents: number | null; invoicedCents: number | null; note: string | null; isHeld: boolean };

export type InvoiceCheck = {
  lines: CheckedLine[];
  approvedCents: number;
  invoicedCents: number;
  findings: Finding[];
  /** To hold back from this invoice. A line questioned twice is counted once. */
  holdCents: number;
  /** To claim from the earlier vendor or the maker whose warranty is still running. */
  claimCents: number;
  payCents: number;
  /** The invoice cannot be approved without a written reason. */
  needsReason: boolean;
};

export type CheckInput = {
  invoice: Invoice;
  order: WorkOrder;
  estimate: Estimate | undefined;
  repairs: PastRepair[];
  /** The appliance that was repaired, if we have it on record. */
  equipment?: Equipment;
  prices?: LinePrice[];
  duplicates?: Duplicate[];
  /** Findings the manager decided to let go. They are still listed, but no money is held for them. */
  letGo?: FindingKind[];
  /** Codes of single lines the manager accepts as they are, whatever was found about them. */
  accepted?: string[];
};

/** Labor is covered by the labor warranty, a part only when the very same part was fitted before. */
function isCovered(line: CostLine, reportedOn: string, repair: PastRepair) {
  if (line.kind === "labor") return repair.warranty.laborDays > 0 && reportedOn <= laborCoveredUntil(repair);
  if (line.kind === "part") return repair.warranty.partDays > 0 && repair.lines.some((l) => l.code === line.code) && reportedOn <= partsCoveredUntil(repair);
  return false;
}

const isCoveredByMaker = (line: CostLine, reportedOn: string, equipment: Equipment) =>
  reportedOn >= equipment.installedOn && ((line.kind === "labor" && reportedOn <= equipment.laborUntil) || (line.kind === "part" && reportedOn <= equipment.partsUntil));

export function checkInvoice({ invoice, order, estimate, repairs, equipment, prices = [], duplicates = [], letGo = [], accepted = [] }: CheckInput): InvoiceCheck {
  const approvedLines = estimate?.status === "approved" ? estimate.lines : [];
  const approvedCents = totalCents(approvedLines);
  const invoicedCents = totalCents(invoice.lines);
  // Only charges can be questioned. A credit already lowers the total.
  const charges = invoice.lines.filter((line) => lineCents(line) > 0);
  const reportedOn = dayOf(order.reportedAt);
  const findings: Finding[] = [];
  const underWarranty = new Set<CostLine>();
  const held = new Set<CostLine>();
  const claimed = new Set<CostLine>();
  const hold = (kind: FindingKind, lines: CostLine[], into = held) => {
    if (!letGo.includes(kind)) lines.filter((line) => !accepted.includes(line.code)).forEach((line) => into.add(line));
  };

  // 1. Billed twice. Nothing on a second bill for the same thing is owed.
  if (duplicates.length) {
    hold("duplicate", charges);
    findings.push({
      kind: "duplicate",
      title: "Billed twice",
      evidence: duplicates.map((d) => `${WHY_DUPLICATE[d.reason]}: ${d.number} for ${d.orderId}, ${dollars(d.cents)}, came ${formatDate(dayOf(d.receivedAt))}`),
      codes: charges.map((l) => l.code),
      cents: Math.max(0, invoicedCents),
    });
  }

  // 2. Warranty. Each line goes to the newest repair that covers it, and what is left to the maker.
  for (const repair of earlierRepairs(order, repairs)) {
    const covered = charges.filter((line) => !underWarranty.has(line) && isCovered(line, reportedOn, repair));
    if (!covered.length) continue;
    const isSameVendor = repair.vendorId === invoice.vendorId;
    covered.forEach((line) => underWarranty.add(line));
    hold("warranty", covered, isSameVendor ? held : claimed);
    const evidence = [`${repair.orderId}: ${repair.summary}, finished ${formatDate(dayOf(repair.finishedAt))}, paid ${dollars(repair.paidCents)}`];
    const endDays: string[] = [];
    if (covered.some((l) => l.kind === "labor")) {
      endDays.push(laborCoveredUntil(repair));
      evidence.push(`Labor covered until ${formatDate(laborCoveredUntil(repair))}`);
    }
    if (covered.some((l) => l.kind === "part")) {
      endDays.push(partsCoveredUntil(repair));
      evidence.push(`Same part covered until ${formatDate(partsCoveredUntil(repair))}`);
    }
    evidence.push(`Broke again ${formatDate(reportedOn)}`);
    findings.push({
      kind: "warranty",
      title: isSameVendor ? "Still under warranty" : "Another vendor's warranty covered this",
      evidence,
      codes: covered.map((l) => l.code),
      cents: totalCents(covered),
      claimFromVendorId: isSameVendor ? undefined : repair.vendorId,
      warranty: endsFirst(repair.orderId, endDays, reportedOn),
    });
  }
  const coveredByMaker = equipment ? charges.filter((line) => !underWarranty.has(line) && isCoveredByMaker(line, reportedOn, equipment)) : [];
  if (equipment && coveredByMaker.length) {
    hold("warranty", coveredByMaker, claimed);
    const coversLabor = coveredByMaker.some((l) => l.kind === "labor");
    const coversParts = coveredByMaker.some((l) => l.kind === "part");
    findings.push({
      kind: "warranty",
      title: "The maker's warranty covered this",
      evidence: [
        `${equipment.maker} ${equipment.model}, installed ${formatDate(equipment.installedOn)}`,
        ...(coversLabor ? [`Labor covered until ${formatDate(equipment.laborUntil)}`] : []),
        ...(coversParts ? [`Parts covered until ${formatDate(equipment.partsUntil)}`] : []),
        `Broke ${formatDate(reportedOn)}`,
      ],
      codes: coveredByMaker.map((l) => l.code),
      cents: totalCents(coveredByMaker),
      claimFromMaker: equipment.maker,
      warranty: endsFirst(equipment.orderId, [...(coversLabor ? [equipment.laborUntil] : []), ...(coversParts ? [equipment.partsUntil] : [])], reportedOn),
    });
  }

  // 3. Repeat repairs. Labor is questioned only when the same vendor's recent fix did not hold.
  const chain = repairChain(order, repairs);
  if (chain.length) {
    const bySameVendor = chain.some((r) => r.vendorId === invoice.vendorId && daysBetween(dayOf(r.finishedAt), reportedOn) <= REPEAT_DAYS);
    const labor = bySameVendor ? charges.filter((l) => l.kind === "labor") : [];
    hold("repeat", labor);
    const paidCents = chain.reduce((total, r) => total + r.paidCents, 0);
    findings.push({
      kind: "repeat",
      title: `${chain.length + 1} repairs in ${daysBetween(dayOf(chain[chain.length - 1].finishedAt), dayOf(order.finishedAt ?? order.reportedAt))} days`,
      evidence: [
        ...chain.map((r) => `${r.orderId}: ${r.summary}, ${formatDate(dayOf(r.finishedAt))}, paid ${dollars(r.paidCents)}`),
        `Already paid ${dollars(paidCents)} for the same thing`,
        ...(equipment ? [`A new one costs ${dollars(equipment.replacementCents)}`] : []),
      ],
      codes: labor.map((l) => l.code),
      cents: totalCents(labor),
    });
  }

  // 4. Prices above what we usually pay or above the vendor's own rate card.
  const overpriced = prices.filter((p) => p.overCents > 0);
  if (overpriced.length) {
    findings.push({ kind: "price", title: "Priced too high", evidence: overpriced.map(explainPrice), codes: overpriced.map((p) => p.code), cents: overpriced.reduce((total, p) => total + p.overCents, 0) });
  }

  // 5. Above the approved estimate.
  if (invoicedCents > approvedCents) {
    const evidence = approvedLines.length
      ? [`Approved ${dollars(approvedCents)}, invoiced ${dollars(invoicedCents)}`]
      : [`Nobody approved an estimate for this job, invoiced ${dollars(invoicedCents)}`];
    if (order.startedAt && order.finishedAt) evidence.push(`On site ${formatWhen(order.startedAt)}, for ${formatSpan(hoursBetween(order.startedAt, order.finishedAt))}`);
    const codes = charges.filter((l) => lineCents(l) > lineCents(approvedLines.find((a) => a.code === l.code) ?? { ...l, quantity: 0 })).map((l) => l.code);
    findings.push({ kind: "over_estimate", title: "Above the approved estimate", evidence, codes, cents: invoicedCents - approvedCents });
  }

  // What to hold. Lines held in full, and lines the manager accepts, leave the comparison with the estimate. An overpriced line enters it at its
  // usual price on both sides. Otherwise the same dollars would be held twice.
  const heldCodes = new Set([...held].map((line) => line.code));
  const overprice = new Map(letGo.includes("price") ? [] : overpriced.filter((p) => !heldCodes.has(p.code) && !accepted.includes(p.code)).map((p) => [p.code, p.overCents]));
  const fairCents = (line: CostLine) => lineCents(line) - (overprice.get(line.code) ?? 0);
  const rest = invoice.lines.filter((line) => !held.has(line) && !accepted.includes(line.code));
  const fairRest = rest.reduce((total, line) => total + fairCents(line), 0);
  const approvedRest = approvedLines
    .filter((line) => !heldCodes.has(line.code) && !accepted.includes(line.code))
    .reduce((total, line) => {
      const match = overprice.has(line.code) ? rest.find((l) => l.code === line.code) : undefined;
      return total + (match ? Math.min(lineCents(line), fairCents(match)) : lineCents(line));
    }, 0);
  const overEstimate = letGo.includes("over_estimate") ? 0 : Math.max(0, fairRest - approvedRest);
  const questioned = totalCents([...held]) + [...overprice.values()].reduce((total, cents) => total + cents, 0) + overEstimate;
  // A credit may already cover part of what is questioned; we never hold more than the invoice asks for.
  const holdCents = Math.min(questioned, Math.max(0, invoicedCents));

  return {
    lines: compareLines(approvedLines, invoice.lines).map((line) => ({ ...line, isHeld: heldCodes.has(line.code) })),
    approvedCents,
    invoicedCents,
    findings,
    holdCents,
    claimCents: [...claimed].filter((line) => !held.has(line)).reduce((total, line) => total + fairCents(line), 0),
    payCents: Math.max(0, invoicedCents - holdCents),
    needsReason: letGo.length > 0 || accepted.length > 0 || findings.some((f) => f.kind !== "over_estimate"),
  };
}

const WHY_DUPLICATE: Record<Duplicate["reason"], string> = {
  same_number: "Same invoice number",
  same_amount: "Same job and same amount",
  same_job: "This job was already billed",
};

/** When labor and parts end on different days, the earlier one decides how much time was left. */
function endsFirst(orderId: string | null, endDays: string[], reportedOn: string) {
  const [until] = [...endDays].sort();
  return { orderId, until, daysLeft: daysBetween(reportedOn, until) };
}

function explainPrice({ label, cents, usual, comparables, agreedUnitCents, overCents }: LinePrice) {
  const isAboveUsual = usual !== null && overCents === cents - usual.medianCents;
  const against = isAboveUsual
    ? `usually ${dollars(usual.medianCents)}, from ${dollars(usual.lowCents)} to ${dollars(usual.highCents)} on ${comparables.length} jobs`
    : `the rate card says ${dollars(agreedUnitCents ?? 0)} per hour or piece`;
  return `${label}: ${dollars(cents)}, ${against}, ${dollars(overCents)} too much`;
}

/** Puts the two papers side by side: approved lines first, then whatever the vendor added. */
function compareLines(approved: CostLine[], invoiced: CostLine[]): Omit<CheckedLine, "isHeld">[] {
  const fromEstimate = approved.map((line) => {
    const match = invoiced.find((l) => l.code === line.code);
    return { code: line.code, label: line.label, approvedCents: lineCents(line), invoicedCents: match ? lineCents(match) : null, note: match ? whyDifferent(line, match) : "Not on the invoice" };
  });
  const added = invoiced
    .filter((line) => !approved.some((l) => l.code === line.code))
    .map((line) => ({ code: line.code, label: line.label, approvedCents: null, invoicedCents: lineCents(line), note: lineCents(line) < 0 ? "Credit" : "Not in the estimate" }));
  return [...fromEstimate, ...added];
}

function whyDifferent(approved: CostLine, invoiced: CostLine) {
  const unit = approved.kind === "labor" ? " h" : "";
  if (invoiced.quantity !== approved.quantity) return `${invoiced.quantity}${unit} instead of ${approved.quantity}${unit}`;
  if (invoiced.unitCents !== approved.unitCents) return `${dollars(invoiced.unitCents)} each instead of ${dollars(approved.unitCents)}`;
  return null;
}
