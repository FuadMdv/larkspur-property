import { dayOf, now } from "../clock";
import { readAll } from "../db";
import { apartmentsIn } from "../facts";
import type { MonthTotal } from "../types";
import type { InvoiceRow, OrderRow } from "./manager";

// The home screen: the buildings, what this month's bills hide, and which of them to decide first.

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

export type HomeBuilding = {
  id: string; name: string; district: string; apartments: number; orders: OrderRow[];
  /** What vendors billed for it this month, and the part of it we do not pay. */
  billedCents: number; heldCents: number;
};

/** Every building with its open repairs and its bills: the one whose work runs out of time first leads, the quiet ones follow. */
export async function listHomeBuildings(open: OrderRow[], invoices: InvoiceRow[]): Promise<HomeBuilding[]> {
  const { buildings } = await readAll();
  const bills = billsOf(thisMonth(), invoices);
  const place = (id: string) => open.findIndex((order) => order.buildingId === id) + 1 || Infinity;
  return buildings
    .map((building) => ({
      id: building.id, name: building.name, district: building.district, apartments: apartmentsIn(building),
      orders: open.filter((order) => order.buildingId === building.id),
      ...totalOf(bills.filter((bill) => bill.papers.order.buildingId === building.id)),
    }))
    .sort((a, b) => place(a.id) - place(b.id) || a.name.localeCompare(b.name));
}
