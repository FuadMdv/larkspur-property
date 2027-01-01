import { randomUUID } from "node:crypto";
import { decideApproval } from "./approval";
import { rankVendors } from "./assign";
import { problemName, type Item, type Problem } from "./catalog";
import { now, writeWindow } from "./clock";
import { insert, readAll, update } from "./db";
import { DeskError } from "./errors";
import { averageHoursByVendor, currentEstimate, find, openJobsByVendor, pastRepairs } from "./facts";
import { checkInvoice, type FindingKind } from "./invoice-check";
import { dollars, totalCents } from "./money";
import { papersReader } from "./papers";
import { isOpen } from "./progress";
import { triage, URGENCY_NAME } from "./triage";
import type { Actor, CostLine, VisitWindow, WorkOrder } from "./types";

// Everything that changes an order. Each action checks the rules again on the server, whatever the screen showed.

const record = (orderId: string, actor: Actor, text: string) => insert("events", { id: randomUUID(), orderId, at: now(), actor, text });

export type NewRequest = {
  tenantId: string; message: string; item: Item; problem: Problem; summary: string; location: string;
  mayEnter: boolean; pets: string | null; photo: string | null; source: WorkOrder["source"];
};

export async function createOrder(request: NewRequest): Promise<string> {
  const data = await readAll();
  const tenant = find(data.tenants, request.tenantId, "apartment");
  const reportedAt = now();
  const { urgency, reason, dueAt } = triage({ problem: request.problem, text: request.message, reportedAt, oneBathroom: tenant.oneBathroom });
  const lastNumber = Math.max(1000, ...data.orders.map((o) => Number(o.id.slice(2))));
  const order: WorkOrder = {
    ...request, id: `W-${lastNumber + 1}`, buildingId: tenant.buildingId, unit: tenant.unit, reportedAt, urgency, urgencyReason: reason, dueAt,
    tenantCaused: false, vendorId: null, visit: null, startedAt: null, finishedAt: null, closedReason: null,
  };
  await insert("orders", order);
  await record(order.id, "Tenant", `Reported: ${problemName(order.problem).toLowerCase()}`);
  await record(order.id, "Rules", `${URGENCY_NAME[urgency]}: ${reason}`);
  return order.id;
}

export async function assignVendor(orderId: string, vendorId: string) {
  const data = await readAll();
  const order = find(data.orders, orderId, "work order");
  if (!isOpen(order) || order.startedAt) throw new DeskError(409, "Work on this order has already started or ended.");
  const choice = rankVendors({ order, vendors: data.vendors, openJobs: openJobsByVendor(data.orders), averageHours: averageHoursByVendor(data.orders), repairs: pastRepairs(data) }).find((c) => c.vendorId === vendorId);
  if (!choice) throw new DeskError(400, "This vendor does not do this kind of work.");
  if (!choice.canTake) throw new DeskError(409, `${choice.name} cannot take this job: ${choice.reason.toLowerCase()}.`);

  const oldEstimate = currentEstimate(data, orderId);
  if (oldEstimate) await update("estimates", oldEstimate.id, { status: "replaced" });
  await update("orders", orderId, { vendorId, visit: null });
  await record(orderId, "Manager", `Assigned ${choice.name}`);
}

export async function askOwner(orderId: string) {
  const estimate = currentEstimate(await readAll(), orderId);
  if (estimate?.status !== "waiting_owner") throw new DeskError(409, "There is no estimate waiting for the owner.");
  if (estimate.ownerAskedAt) throw new DeskError(409, "The owner has already been asked.");
  await update("estimates", estimate.id, { ownerAskedAt: now() });
  await record(orderId, "Manager", "Asked the owner");
}

export async function markTenantCaused(orderId: string, tenantCaused: boolean) {
  const order = find((await readAll()).orders, orderId, "work order");
  if (!isOpen(order)) throw new DeskError(409, "This order is already closed.");
  await update("orders", orderId, { tenantCaused });
  await record(orderId, "Manager", tenantCaused ? "Marked as damage by the tenant, the cost is billed back" : "Removed the mark for tenant damage");
}

export async function closeOrder(orderId: string, reason: string) {
  const order = find((await readAll()).orders, orderId, "work order");
  if (!isOpen(order) || order.startedAt) throw new DeskError(409, "Work on this order has already started or ended.");
  await update("orders", orderId, { closedReason: reason });
  await record(orderId, "Manager", `Closed without work: ${reason}`);
}

export async function answerEstimate(ownerId: string, estimateId: string, isApproved: boolean) {
  const data = await readAll();
  const estimate = find(data.estimates, estimateId, "estimate");
  const order = find(data.orders, estimate.orderId, "work order");
  // The same answer as for a missing estimate, so an owner cannot probe other people's buildings.
  if (find(data.buildings, order.buildingId, "building").ownerId !== ownerId) throw new DeskError(404, "This estimate does not exist.");
  if (estimate.status !== "waiting_owner" || !estimate.ownerAskedAt || !isOpen(order)) throw new DeskError(409, "This estimate is not waiting for an answer.");
  await update("estimates", estimateId, { status: isApproved ? "approved" : "declined", decidedAt: now(), decidedBy: "owner" });
  await record(order.id, "Owner", `${isApproved ? "Approved" : "Declined"} ${dollars(totalCents(estimate.lines))}`);
}

export type InvoiceDecision = { action: "approve" | "hold"; letGo: FindingKind[]; accepted?: string[]; note: string | null };

/**
 * The amount is worked out here again; the screen only says which findings and lines the manager let go. A questioned invoice is
 * approved only with a written reason, even when the questioned money is held back. What was found is kept with the decision.
 */
export async function decideInvoice(invoiceId: string, { action, letGo, accepted = [], note }: InvoiceDecision) {
  const data = await readAll();
  const invoice = find(data.invoices, invoiceId, "invoice");
  // A held invoice can still be approved once the vendor has answered.
  if (invoice.status === "approved" || (invoice.status === "held" && action === "hold")) throw new DeskError(409, "This invoice is already decided.");
  const order = find(data.orders, invoice.orderId, "work order");
  const check = checkInvoice({ ...papersReader(data)(invoice), letGo, accepted });
  const reason = note?.trim() || null;
  if (action === "approve" && check.needsReason && !reason) throw new DeskError(400, "This invoice was questioned. Write why you approve it.");

  const approvedCents = action === "hold" ? 0 : check.payCents;
  await update("invoices", invoiceId, { status: action === "hold" ? "held" : "approved", approvedCents, decidedAt: now(), note: reason, flags: [...new Set(check.findings.map((f) => f.kind))] });
  const parts = action === "hold" ? [`Held invoice ${invoice.number}`] : [`Approved ${dollars(approvedCents)} for payment${check.holdCents ? `, held back ${dollars(check.holdCents)}` : ""}`];
  await record(order.id, "Manager", [...parts, ...(reason ? [reason] : [])].join(". "));
}

/** A paper invoice typed in by the office. A second bill for a job is let in on purpose, so the check can show it next to the first. */
export async function recordInvoice({ orderId, number, lines }: { orderId: string; number: string; lines: CostLine[] }): Promise<string> {
  const order = find((await readAll()).orders, orderId, "work order");
  if (!order.vendorId || !order.finishedAt) throw new DeskError(409, "Only a finished job can be invoiced.");
  const id = randomUUID();
  await insert("invoices", { id, number, orderId, vendorId: order.vendorId, lines, receivedAt: now(), status: "to_check", approvedCents: null, decidedAt: null, note: null, flags: [] });
  await record(orderId, "Manager", `Entered invoice ${number} for ${dollars(totalCents(lines))}`);
  return id;
}

// ---------- What a vendor can do through the signed link ----------

async function vendorOrder(orderId: string, vendorId: string) {
  const data = await readAll();
  const order = data.orders.find((o) => o.id === orderId);
  if (order?.vendorId !== vendorId || order.closedReason) throw new DeskError(404, "This job is no longer yours. Ask Larkspur if that is a mistake.");
  return { data, order };
}

export async function bookVisit(orderId: string, vendorId: string, visit: VisitWindow) {
  const { order } = await vendorOrder(orderId, vendorId);
  if (order.startedAt) throw new DeskError(409, "Work has already started.");
  if (visit.from < now() || visit.to <= visit.from) throw new DeskError(400, "Pick a time from now on that ends after it begins.");
  await update("orders", orderId, { visit });
  await record(orderId, "Vendor", `${order.visit ? "Moved the visit to" : "Accepted, visit"} ${writeWindow(visit.from, visit.to)}`);
}

export async function sendEstimate(orderId: string, vendorId: string, lines: CostLine[]) {
  const { data, order } = await vendorOrder(orderId, vendorId);
  if (order.startedAt) throw new DeskError(409, "Work has already started.");
  const building = find(data.buildings, order.buildingId, "building");
  const { status, totalCents: total } = decideApproval(lines, building.approvalLimitCents, order.tenantCaused);
  const old = currentEstimate(data, orderId);
  if (old) await update("estimates", old.id, { status: "replaced" });
  const isApproved = status === "approved";
  await insert("estimates", { id: randomUUID(), orderId, vendorId, lines, sentAt: now(), status, ownerAskedAt: null, decidedAt: isApproved ? now() : null, decidedBy: isApproved ? "rule" : null });
  await record(orderId, "Vendor", `Sent an estimate for ${dollars(total)}`);
  await record(orderId, "Rules", `${isApproved ? "Approved: within" : "Stopped: above"} the building's ${dollars(building.approvalLimitCents)} limit`);
}

export async function startWork(orderId: string, vendorId: string) {
  const { data, order } = await vendorOrder(orderId, vendorId);
  if (order.startedAt) throw new DeskError(409, "Work has already started.");
  if (currentEstimate(data, orderId)?.status !== "approved") throw new DeskError(409, "Work can start once the estimate is approved.");
  await update("orders", orderId, { startedAt: now() });
  await record(orderId, "Vendor", "Started work");
}

export async function finishWork(orderId: string, vendorId: string, summary: string) {
  const { order } = await vendorOrder(orderId, vendorId);
  if (!order.startedAt || order.finishedAt) throw new DeskError(409, "Only a job that has started can be finished.");
  await update("orders", orderId, { finishedAt: now(), summary });
  await record(orderId, "Vendor", `Finished: ${summary}`);
}

export async function sendInvoice(orderId: string, vendorId: string, number: string, lines: CostLine[]) {
  const { data, order } = await vendorOrder(orderId, vendorId);
  if (!order.finishedAt) throw new DeskError(409, "Finish the job first.");
  if (data.invoices.some((i) => i.orderId === orderId)) throw new DeskError(409, "The invoice for this job is already here.");
  if (data.invoices.some((i) => i.vendorId === vendorId && i.number.toLowerCase() === number.toLowerCase())) throw new DeskError(409, "You have already used this invoice number.");
  await insert("invoices", { id: randomUUID(), number, orderId, vendorId, lines, receivedAt: now(), status: "to_check", approvedCents: null, decidedAt: null, note: null, flags: [] });
  await record(orderId, "Vendor", `Sent invoice ${number} for ${dollars(totalCents(lines))}`);
}
