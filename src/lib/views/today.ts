import { dayOf, now } from "../clock";
import type { MonthTotal } from "../types";
import type { InvoiceRow } from "./manager";

// The home screen: what this month's bills hide, and which of them to decide first.

/** What we do not pay of a bill: by the decision, or by the check while it still waits. */
const heldBack = ({ status, approvedCents, check }: InvoiceRow) => check.invoicedCents - (status === "approved" ? (approvedCents ?? 0) : check.payCents);

/** This month so far, counted from its bills in the same way as the closed months. */
export function currentMonth(invoices: InvoiceRow[]): MonthTotal {
  const id = dayOf(now()).slice(0, 7);
  const bills = invoices.filter((i) => dayOf(i.receivedAt).startsWith(id));
  const sum = (centsOf: (bill: InvoiceRow) => number) => bills.reduce((total, bill) => total + centsOf(bill), 0);
  return { id, billedCents: sum((bill) => bill.check.invoicedCents), heldCents: sum(heldBack) };
}

/** Bills that wait for a decision: questioned ones first, of those the ones that need no written reason, then the largest sum. */
export function billsToDecide(invoices: InvoiceRow[]): InvoiceRow[] {
  const questioned = ({ check }: InvoiceRow) => check.holdCents + check.claimCents;
  return invoices
    .filter((i) => i.status !== "approved")
    .sort((a, b) => Number(!questioned(a)) - Number(!questioned(b)) || Number(a.check.needsReason) - Number(b.check.needsReason) || questioned(b) - questioned(a));
}
