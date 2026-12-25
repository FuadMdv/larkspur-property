import { isAfterHours } from "./assign";
import type { Snapshot } from "./db";
import { findDuplicates } from "./duplicates";
import { currentEstimate, find, pastRepairs } from "./facts";
import { earlierRepairs } from "./history";
import type { CheckInput } from "./invoice-check";
import { totalCents } from "./money";
import { checkPrices, type PaidJob } from "./price-check";
import type { Invoice } from "./types";
import { equipmentFor } from "./warranties";

/** Jobs paid in full. After a partial payment we cannot tell which line was cut, so those teach us no prices. */
export function paidJobs({ orders, invoices }: Snapshot): PaidJob[] {
  return orders.flatMap((order) => {
    const paid = invoices.find((i) => i.orderId === order.id && i.status === "approved" && i.approvedCents === totalCents(i.lines));
    return paid?.decidedAt && order.startedAt ? [{ orderId: order.id, item: order.item, isAfterHours: isAfterHours(order.startedAt), paidAt: paid.decidedAt, lines: paid.lines }] : [];
  });
}

/** Collects everything one invoice is checked against. The screens and the decision on the server both start here. */
export function papersReader(data: Snapshot): (invoice: Invoice) => CheckInput {
  const repairs = pastRepairs(data);
  const paid = paidJobs(data);
  return (invoice) => {
    const order = find(data.orders, invoice.orderId, "work order");
    const estimate = currentEstimate(data, order.id);
    return {
      invoice, order, estimate,
      repairs: earlierRepairs(order, repairs),
      equipment: equipmentFor(order, data.equipment),
      prices: checkPrices({
        lines: invoice.lines, receivedAt: invoice.receivedAt, paidJobs: paid,
        job: { orderId: order.id, item: order.item, isAfterHours: isAfterHours(order.startedAt ?? order.reportedAt) },
        rates: data.rates.filter((r) => r.vendorId === invoice.vendorId),
        acceptedByOwner: estimate?.status === "approved" && estimate.decidedBy === "owner" ? estimate.lines : [],
      }),
      duplicates: findDuplicates(invoice, data.invoices),
    };
  };
}
