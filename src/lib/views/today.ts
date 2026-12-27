import { dayOf, now } from "../clock";
import type { MonthTotal } from "../types";
import type { InvoiceRow, OrderRow } from "./manager";

// The home screen: the work of the day, what this month's bills hide, and which of them to decide first.

/** What we do not pay of a bill: by the decision, or by the check while it still waits. */
const heldBack = ({ status, approvedCents, check }: InvoiceRow) => check.invoicedCents - (status === "approved" ? (approvedCents ?? 0) : check.payCents);

const thisMonth = () => dayOf(now()).slice(0, 7);
const billsOf = (month: string, invoices: InvoiceRow[]) => invoices.filter((i) => dayOf(i.receivedAt).startsWith(month));

function totalOf(bills: InvoiceRow[]) {
  const sum = (centsOf: (bill: InvoiceRow) => number) => bills.reduce((total, bill) => total + centsOf(bill), 0);
  return { billedCents: sum((bill) => bill.check.invoicedCents), heldCents: sum(heldBack) };
}

/** This month so far, counted from its bills in the same way as the closed months. */
export function currentMonth(invoices: InvoiceRow[]): MonthTotal {
  const id = thisMonth();
  return { id, ...totalOf(billsOf(id, invoices)) };
}

/** Bills that wait for a decision: questioned ones first, of those the ones that need no written reason, then the largest sum. */
export function billsToDecide(invoices: InvoiceRow[]): InvoiceRow[] {
  const questioned = ({ check }: InvoiceRow) => check.holdCents + check.claimCents;
  return invoices
    .filter((i) => i.status !== "approved")
    .sort((a, b) => Number(!questioned(a)) - Number(!questioned(b)) || Number(a.check.needsReason) - Number(b.check.needsReason) || questioned(b) - questioned(a));
}

const mustStartToday = ({ startedAt, dueAt }: OrderRow) => !startedAt && dayOf(dueAt) <= dayOf(now());

/** Repairs whose time to start runs out today or has run out already, the nearest deadline first. */
export const dueToday = (open: OrderRow[]) => open.filter(mustStartToday);

/** `next` is the repair whose time runs out first. */
export type DeskFigures = { open: number; next: OrderRow | null; bills: number; askedCents: number };

export const deskFigures = (open: OrderRow[], bills: InvoiceRow[]): DeskFigures => ({
  open: open.length,
  next: dueToday(open)[0] ?? null,
  bills: bills.length,
  askedCents: bills.reduce((sum, { check }) => sum + check.invoicedCents, 0),
});
