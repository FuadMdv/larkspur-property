import { itemName } from "../catalog";
import { dayOf, formatDate, formatWhen } from "../clock";
import { readAll } from "../db";
import { DeskError } from "../errors";
import { currentEstimate, find, pastRepairs, placeName } from "../facts";
import { activeWarranty, laborCoveredUntil } from "../history";
import { totalCents } from "../money";
import { statusOf } from "../progress";
import { URGENCY_NAME } from "../triage";

/**
 * One job as its vendor sees it. The owner's limit stays out on purpose: a vendor who knows it can price a job
 * just below it. An estimate that waits is only "not approved yet".
 */
export async function vendorJob(orderId: string, vendorId: string) {
  const data = await readAll();
  const order = data.orders.find((o) => o.id === orderId);
  if (order?.vendorId !== vendorId || order.closedReason) throw new DeskError(404, "This job is no longer yours. Ask Larkspur if that is a mistake.");
  const building = find(data.buildings, order.buildingId, "building");
  const estimate = currentEstimate(data, orderId);
  const invoice = data.invoices.find((i) => i.orderId === orderId);
  const warranty = activeWarranty(order, pastRepairs(data));
  const status = statusOf(order, estimate);
  return {
    orderId, vendorName: find(data.vendors, vendorId, "vendor").name, place: placeName(building, order.unit), address: `${building.street}, ${building.district}`,
    itemName: itemName(order.item), summary: order.summary, message: order.message, photo: order.photo, location: order.location, mayEnter: order.mayEnter, pets: order.pets,
    tenantName: find(data.tenants, order.tenantId, "tenant").name.split(" ")[0],
    urgency: URGENCY_NAME[order.urgency], startBy: formatWhen(order.dueAt), dueDay: dayOf(order.dueAt), visit: order.visit,
    startedAt: order.startedAt, finishedAt: order.finishedAt,
    estimate: estimate ? { lines: estimate.lines, totalCents: totalCents(estimate.lines), answer: { approved: "Approved", waiting_owner: "Not approved yet", declined: "Declined", replaced: "" }[estimate.status] } : null,
    canStart: status === "booked",
    invoice: invoice ? { number: invoice.number, totalCents: totalCents(invoice.lines) } : null,
    warrantyNote: warranty?.vendorId === vendorId ? `You fixed this on ${formatDate(dayOf(warranty.finishedAt))}. Your labor warranty runs until ${formatDate(laborCoveredUntil(warranty))}, so labor is free.` : null,
  };
}
export type VendorJob = Awaited<ReturnType<typeof vendorJob>>;
