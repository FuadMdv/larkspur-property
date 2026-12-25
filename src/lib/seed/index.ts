import { decideApproval } from "../approval";
import { problemName } from "../catalog";
import { addDays, addHours, clockTime, dayOf, denver, writeWindow } from "../clock";
import { dollars, totalCents } from "../money";
import { triage, URGENCY_NAME } from "../triage";
import type { Actor, Building, Equipment, Estimate, Invoice, MonthTotal, OrderEvent, Owner, Rate, Tenant, Vendor, WorkOrder } from "../types";
import { equipment, rates } from "./agreements";
import { finishedJobs, secondBills, type FinishedJob } from "./finished";
import { houseJobs } from "./house";
import { monthTotals } from "./months";
import { openJobs, type OpenJob } from "./open";
import { buildings, owners, vendors } from "./places";

export type Tables = {
  owners: Owner[]; buildings: Building[]; vendors: Vendor[]; tenants: Tenant[];
  orders: WorkOrder[]; estimates: Estimate[]; invoices: Invoice[]; events: OrderEvent[];
  equipment: Equipment[]; rates: Rate[]; monthTotals: MonthTotal[];
};

/** What every job in the sample has; the rest is written down only for the open ones. */
type SampleJob = Pick<FinishedJob, "id" | "place" | "item" | "problem" | "summary" | "reported">
  & Partial<Pick<OpenJob, "vendor" | "oneBathroom" | "location" | "mayEnter" | "pets" | "photo" | "source">>;

/** Urgency, deadlines and approvals come from the same rules as in daily work, so the sample cannot contradict them. */
export function createSampleData(): Tables {
  const tables: Tables = { owners, buildings, vendors, tenants: [], orders: [], estimates: [], invoices: [], events: [], equipment, rates, monthTotals };
  const vendorName = (id: string) => vendors.find((v) => v.id === id)!.name;

  const addEvent = (orderId: string, at: string, actor: Actor, text: string) =>
    tables.events.push({ id: `E-${tables.events.length + 1}`, orderId, at, actor, text });

  function addOrder(job: SampleJob, message: string): WorkOrder {
    const [buildingId, unit, name] = job.place;
    const tenantId = `${buildingId}-${unit}`;
    const oneBathroom = job.oneBathroom ?? true;
    if (!tables.tenants.some((t) => t.id === tenantId)) tables.tenants.push({ id: tenantId, name, buildingId, unit, oneBathroom });
    const reportedAt = denver(job.reported);
    const { urgency, reason, dueAt } = triage({ problem: job.problem, text: message, reportedAt, oneBathroom });
    const order: WorkOrder = {
      id: job.id, tenantId, buildingId, unit, item: job.item, problem: job.problem, summary: job.summary, message,
      location: job.location ?? null, mayEnter: job.mayEnter ?? true, pets: job.pets ?? null, photo: job.photo ?? null,
      source: job.source ?? "Tenant page",
      reportedAt, urgency, urgencyReason: reason, dueAt, tenantCaused: false, vendorId: job.vendor ?? null,
      visit: null, startedAt: null, finishedAt: null, closedReason: null,
    };
    tables.orders.push(order);
    addEvent(order.id, reportedAt, "Tenant", `Reported: ${problemName(job.problem).toLowerCase()}`);
    addEvent(order.id, reportedAt, "Rules", `${URGENCY_NAME[urgency]}: ${reason}`);
    return order;
  }

  function addEstimate(order: WorkOrder, lines: Estimate["lines"], sentAt: string, ownerAskedAt: string | null, isAnswered: boolean) {
    const limit = buildings.find((b) => b.id === order.buildingId)!.approvalLimitCents;
    const { status, totalCents: total } = decideApproval(lines, limit, order.tenantCaused);
    const needsOwner = status === "waiting_owner";
    const answeredAt = addHours(sentAt, 1);
    tables.estimates.push({
      id: `Q-${order.id.slice(2)}`, orderId: order.id, vendorId: order.vendorId!, lines, sentAt,
      status: isAnswered ? "approved" : status, ownerAskedAt,
      decidedAt: needsOwner ? (isAnswered ? answeredAt : null) : sentAt,
      decidedBy: needsOwner ? (isAnswered ? "owner" : null) : "rule",
    });
    addEvent(order.id, sentAt, "Vendor", `Sent an estimate for ${dollars(total)}`);
    if (!needsOwner) return addEvent(order.id, sentAt, "Rules", `Approved: within the building's ${dollars(limit)} limit`);
    addEvent(order.id, sentAt, "Rules", `Stopped: above the building's ${dollars(limit)} limit`);
    if (ownerAskedAt) addEvent(order.id, ownerAskedAt, "Manager", "Asked the owner");
    if (isAnswered) addEvent(order.id, answeredAt, "Owner", `Approved ${dollars(total)}`);
  }

  for (const job of finishedJobs) {
    const order = addOrder(job, `${problemName(job.problem)}.`);
    const [startedAt, finishedAt] = [denver(job.started), denver(job.finished)];
    Object.assign(order, { visit: { from: startedAt, to: addHours(startedAt, 2) }, startedAt, finishedAt });
    addEvent(order.id, addHours(order.reportedAt, 0.2), "Manager", `Assigned ${vendorName(job.vendor)}`);
    const sentAt = addHours(order.reportedAt, 0.8);
    const isLarge = totalCents(job.estimate) > buildings.find((b) => b.id === order.buildingId)!.approvalLimitCents;
    addEstimate(order, job.estimate, sentAt, isLarge ? addHours(sentAt, 0.25) : null, true);
    addEvent(order.id, startedAt, "Vendor", "Started work");
    addEvent(order.id, finishedAt, "Vendor", `Finished: ${job.summary.toLowerCase()}`);

    const lines = job.invoice ?? job.estimate;
    const receivedAt = job.toCheck ? denver(job.toCheck) : addHours(finishedAt, 2);
    // Invoices are looked at the next morning.
    const decidedAt = job.toCheck ? null : denver(`${addDays(dayOf(receivedAt), 1)} 09:30`);
    tables.invoices.push({
      id: `I-${order.id.slice(2)}`, number: job.invoiceNumber, orderId: order.id, vendorId: job.vendor, lines, receivedAt,
      status: job.toCheck ? "to_check" : "approved", approvedCents: job.toCheck ? null : totalCents(lines), decidedAt, note: job.note ?? null, flags: [],
    });
    addEvent(order.id, receivedAt, "Vendor", `Sent invoice ${job.invoiceNumber} for ${dollars(totalCents(lines))}`);
    if (decidedAt) addEvent(order.id, decidedAt, "Manager", `Approved ${dollars(totalCents(lines))} for payment${job.note ? `. ${job.note}` : ""}`);
  }

  const takenPlaces = new Set([...finishedJobs, ...openJobs].map(({ place: [building, unit] }) => `${building}-${unit}`));
  for (const { reportedAt, startedAt, finishedAt, ...job } of houseJobs(buildings, takenPlaces)) {
    const order = addOrder({ ...job, reported: `${dayOf(reportedAt)} ${clockTime(reportedAt)}` }, `${problemName(job.problem)}.`);
    Object.assign(order, { startedAt, finishedAt });
    addEvent(order.id, startedAt, "Manager", "Our technician started work");
    addEvent(order.id, finishedAt, "Manager", `Our technician finished: ${job.summary.toLowerCase()}`);
  }

  for (const { orderId, number, received } of secondBills) {
    const first = tables.invoices.find((i) => i.orderId === orderId)!;
    const receivedAt = denver(received);
    tables.invoices.push({ ...first, id: `${first.id}-2`, number, receivedAt, status: "to_check", approvedCents: null, decidedAt: null, note: null });
    addEvent(orderId, receivedAt, "Manager", `Entered invoice ${number} for ${dollars(totalCents(first.lines))}`);
  }

  for (const job of openJobs) {
    const order = addOrder(job, job.message);
    if (!job.vendor) continue;
    addEvent(order.id, denver(job.assigned!), "Manager", `Assigned ${vendorName(job.vendor)}`);
    if (job.visit) {
      order.visit = { from: denver(job.visit[0]), to: denver(job.visit[1]) };
      addEvent(order.id, addHours(denver(job.assigned!), 0.15), "Vendor", `Accepted, visit ${writeWindow(order.visit.from, order.visit.to)}`);
    }
    if (job.estimate) addEstimate(order, job.estimate, denver(job.estimateSent!), job.ownerAsked ? denver(job.ownerAsked) : null, false);
    if (job.started) {
      order.startedAt = denver(job.started);
      addEvent(order.id, order.startedAt, "Vendor", "Started work");
    }
  }
  return tables;
}
