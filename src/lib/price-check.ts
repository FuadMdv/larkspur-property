import type { Item } from "./catalog";
import { lineCents } from "./money";
import type { CostLine, Rate } from "./types";

/** With fewer paid jobs than this a median says little, so we say "not enough history" instead. */
export const MIN_COMPARABLE_JOBS = 4;
/** Prices move a little from job to job. Only a line more than this far above the median is questioned. */
export const TOLERANCE_PERCENT = 15;

/** A job Larkspur has paid for in full. */
export type PaidJob = { orderId: string; item: Item; isAfterHours: boolean; paidAt: string; lines: CostLine[] };

export type LinePrice = {
  code: string;
  label: string;
  cents: number;
  /** What earlier jobs of this kind paid for the same line. Null means there is not enough history. */
  usual: { medianCents: number; lowCents: number; highCents: number } | null;
  /** The jobs the comparison rests on, newest first. Listed even when there are too few of them. */
  comparables: { orderId: string; cents: number }[];
  /** The price per hour or piece on the vendor's rate card, if this line is on it. */
  agreedUnitCents: number | null;
  /** The larger of the two differences, never their sum. Zero when the price is fine. */
  overCents: number;
};

type PriceInput = {
  lines: CostLine[];
  job: Pick<PaidJob, "orderId" | "item" | "isAfterHours">;
  receivedAt: string;
  paidJobs: PaidJob[];
  /** The rate card of the vendor who sent the invoice. */
  rates: Rate[];
  /** Prices the owner has accepted in person. They replace the rate card; anything above them is a matter for the estimate check. */
  acceptedByOwner?: CostLine[];
};

const isCharge = (line: CostLine) => lineCents(line) > 0;

/** The same work means a part in common, or no parts on either side. */
function isSameWork(a: CostLine[], b: CostLine[]) {
  const partCodes = (lines: CostLine[]) => lines.filter((l) => l.kind === "part" && isCharge(l)).map((l) => l.code);
  const [partsA, partsB] = [partCodes(a), partCodes(b)];
  return partsA.length || partsB.length ? partsA.some((code) => partsB.includes(code)) : true;
}

export function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : Math.round((sorted[middle - 1] + sorted[middle]) / 2);
}

/** Compares every charge with earlier jobs of the same kind and with the vendor's rate card. Credits are not prices and are left out. */
export function checkPrices({ lines, job, receivedAt, paidJobs, rates, acceptedByOwner = [] }: PriceInput): LinePrice[] {
  const sameKind = paidJobs
    .filter((paid) => paid.orderId !== job.orderId && paid.item === job.item && paid.isAfterHours === job.isAfterHours && paid.paidAt < receivedAt && isSameWork(paid.lines, lines))
    .sort((a, b) => b.paidAt.localeCompare(a.paidAt));

  return lines.filter(isCharge).map((line) => {
    const cents = lineCents(line);
    // A line that was free once, for example under warranty, is not a price to compare with.
    const comparables = sameKind.flatMap((paid) => {
      const match = paid.lines.find((l) => l.code === line.code);
      return match && isCharge(match) ? [{ orderId: paid.orderId, cents: lineCents(match) }] : [];
    });
    const prices = comparables.map((c) => c.cents);
    const usual = prices.length >= MIN_COMPARABLE_JOBS ? { medianCents: median(prices), lowCents: Math.min(...prices), highCents: Math.max(...prices) } : null;
    const isUnusual = usual !== null && cents * 100 > usual.medianCents * (100 + TOLERANCE_PERCENT);

    const agreedUnitCents = rates.find((r) => r.code === line.code && r.afterHours === job.isAfterHours)?.unitCents ?? null;
    const isAccepted = acceptedByOwner.some((l) => l.code === line.code);
    const overRateCents = agreedUnitCents === null || isAccepted ? 0 : Math.max(0, cents - lineCents({ ...line, unitCents: agreedUnitCents }));

    return { code: line.code, label: line.label, cents, usual, comparables, agreedUnitCents, overCents: Math.max(overRateCents, isUnusual ? cents - usual.medianCents : 0) };
  });
}
