import { rankVendors, type VendorChoice } from "../assign";
import { itemName, tradeOf, TRADES, type Trade } from "../catalog";
import { dayOf, daysBetween, formatDate, now } from "../clock";
import { readAll, type Snapshot } from "../db";
import { averageHoursByVendor, currentEstimate, estimateTotal, find, openJobsByVendor, pastRepairs, placeName } from "../facts";
import { activeWarranty, laborCoveredUntil, partsCoveredUntil } from "../history";
import { checkInvoice, type CheckInput, type InvoiceCheck } from "../invoice-check";
import { papersReader } from "../papers";
import { itemPhoto } from "../photos";
import { byDeadline, isLate, isOpen, needsManager, statusOf, STATUS_NAME, willBeLate, type Status } from "../progress";
import type { Estimate, Invoice, OrderEvent, Tenant, Urgency, VisitWindow, WorkOrder } from "../types";
import { vendorLink } from "../vendor-link";
import { orderChain, orderWarranties, type ChainRow, type WarrantyRow } from "./control";

// What the manager sees. Every screen and every manager route reads through these functions.

export type OrderRow = {
  id: string; place: string; buildingId: string; summary: string; photo: string; trade: Trade; urgency: Urgency;
  reportedAt: string; dueAt: string; visit: VisitWindow | null; startedAt: string | null;
  status: Status; statusName: string; isLate: boolean; willBeLate: boolean; needsYou: boolean;
  vendorName: string | null; estimateCents: number | null;
};

function orderRow(data: Snapshot, order: WorkOrder): OrderRow {
  const estimate = currentEstimate(data, order.id);
  const status = statusOf(order, estimate);
  return {
    id: order.id, place: placeName(find(data.buildings, order.buildingId, "building"), order.unit), buildingId: order.buildingId,
    summary: order.summary, photo: order.photo ?? itemPhoto(order.item, order.buildingId), trade: tradeOf(order.item), urgency: order.urgency, reportedAt: order.reportedAt, dueAt: order.dueAt,
    visit: order.visit, startedAt: order.startedAt, status, statusName: STATUS_NAME[status],
    isLate: isLate(order, now()), willBeLate: willBeLate(order, now()),
    needsYou: needsManager(status) || (status === "waiting_owner" && !estimate?.ownerAskedAt),
    vendorName: data.vendors.find((v) => v.id === order.vendorId)?.name ?? (order.startedAt ? "Our technician" : null), estimateCents: estimateTotal(data, order.id),
  };
}

export type OrderFilter = { building?: string; trade?: string; urgency?: string; show?: string; q?: string };

export async function listOrders(filter: OrderFilter = {}): Promise<OrderRow[]> {
  const data = await readAll();
  const words = filter.q?.trim().toLowerCase();
  const showDone = filter.show === "done";
  const orders = data.orders.filter((order) => isOpen(order) !== showDone);
  orders.sort(showDone ? (a, b) => (b.finishedAt ?? b.reportedAt).localeCompare(a.finishedAt ?? a.reportedAt) : byDeadline);
  return orders
    .map((order) => orderRow(data, order))
    .filter((row) =>
      (!filter.building || row.buildingId === filter.building) &&
      (!filter.trade || row.trade === filter.trade) &&
      (!filter.urgency || row.urgency === filter.urgency) &&
      (!words || `${row.id} ${row.place} ${row.summary} ${row.vendorName ?? ""}`.toLowerCase().includes(words)));
}

export type OrderDetail = {
  row: OrderRow; order: WorkOrder; tenant: Tenant; itemName: string; tradeName: string; district: string;
  ownerName: string; limitCents: number; estimate: Estimate | null; events: OrderEvent[];
  vendorChoices: VendorChoice[]; vendorLink: string | null; warrantyNote: string | null; invoice: Pick<Invoice, "id" | "number"> | null;
  /** What covered this thing on the day it broke. */
  warranties: WarrantyRow[];
  chain: ChainRow | null;
};

export async function getOrder(id: string): Promise<OrderDetail> {
  const data = await readAll();
  const order = find(data.orders, id, "work order");
  const building = find(data.buildings, order.buildingId, "building");
  const repairs = pastRepairs(data);
  const warranty = activeWarranty(order, repairs);
  const invoice = data.invoices.find((i) => i.orderId === id);
  return {
    row: orderRow(data, order), order, tenant: find(data.tenants, order.tenantId, "tenant"),
    itemName: itemName(order.item), tradeName: TRADES[tradeOf(order.item)], district: building.district,
    ownerName: find(data.owners, building.ownerId, "owner").name, limitCents: building.approvalLimitCents,
    estimate: currentEstimate(data, id) ?? null,
    events: data.events.filter((e) => e.orderId === id).sort((a, b) => a.at.localeCompare(b.at)),
    vendorChoices: isOpen(order) && !order.startedAt ? rankVendors({ order, vendors: data.vendors, openJobs: openJobsByVendor(data.orders), averageHours: averageHoursByVendor(data.orders), repairs }) : [],
    vendorLink: order.vendorId ? vendorLink(id, order.vendorId) : null,
    warrantyNote: warranty ? `${find(data.vendors, warranty.vendorId, "vendor").name} fixed this on ${formatDate(dayOf(warranty.finishedAt))}. Labor is under warranty until ${formatDate(laborCoveredUntil(warranty))}.` : null,
    invoice: invoice ? { id: invoice.id, number: invoice.number } : null,
    warranties: orderWarranties(data, order, repairs),
    chain: orderChain(data, order, repairs),
  };
}

export type HistoryEntry = {
  orderId: string; summary: string; vendorName: string; day: string; paidCents: number;
  laborUntil: string | null; partsUntil: string | null; isThisJob: boolean;
};
export type InvoiceRow = {
  id: string; number: string; vendorName: string; place: string; photo: string; trade: Trade; itemName: string; summary: string; orderId: string;
  receivedAt: string; status: Invoice["status"]; approvedCents: number | null; decidedAt: string | null; note: string | null;
  /** The papers themselves, so the screen can redo the sum when the manager lets a finding go. */
  papers: CheckInput; check: InvoiceCheck; claimFrom: string | null; history: HistoryEntry[];
  flags: Invoice["flags"]; warranties: WarrantyRow[]; chain: ChainRow | null;
};

export async function listInvoices(): Promise<InvoiceRow[]> {
  const data = await readAll();
  const repairs = pastRepairs(data);
  const papersOf = papersReader(data);
  const vendorName = (id: string) => find(data.vendors, id, "vendor").name;
  return data.invoices.map((invoice) => {
    const papers = papersOf(invoice);
    const { order } = papers;
    const check = checkInvoice(papers);
    const claim = check.findings.find((f) => f.claimFromVendorId || f.claimFromMaker);
    const samePlace = [...repairs.filter((r) => r.orderId === order.id), ...papers.repairs];
    return {
      id: invoice.id, number: invoice.number, vendorName: vendorName(invoice.vendorId),
      place: placeName(find(data.buildings, order.buildingId, "building"), order.unit), photo: itemPhoto(order.item, order.buildingId), trade: tradeOf(order.item), itemName: itemName(order.item), summary: order.summary,
      orderId: order.id, receivedAt: invoice.receivedAt, status: invoice.status, approvedCents: invoice.approvedCents, decidedAt: invoice.decidedAt, note: invoice.note,
      papers, check, claimFrom: claim?.claimFromVendorId ? vendorName(claim.claimFromVendorId) : (claim?.claimFromMaker ?? null),
      flags: invoice.flags, warranties: orderWarranties(data, order, repairs), chain: orderChain(data, order, repairs),
      history: samePlace.map((r) => ({
        orderId: r.orderId, summary: r.summary, vendorName: vendorName(r.vendorId), day: dayOf(r.finishedAt), paidCents: r.paidCents,
        laborUntil: r.warranty.laborDays ? laborCoveredUntil(r) : null, partsUntil: r.lines.some((l) => l.kind === "part") ? partsCoveredUntil(r) : null,
        isThisJob: r.orderId === order.id,
      })),
    };
  }).sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
}

/** Invoices nobody has decided on, the most money in question first. */
export const waitingInvoices = (invoices: InvoiceRow[]) =>
  invoices.filter((i) => i.status !== "approved").sort((a, b) => b.check.holdCents + b.check.claimCents - a.check.holdCents - a.check.claimCents);

/** Closed months only. The current one is counted from its invoices. */
export const listMonthTotals = async () => (await readAll()).monthTotals;

export type VendorRow = {
  id: string; name: string; trades: Trade[]; buildings: number; insuredUntil: string; insurance: "valid" | "ends soon" | "ended";
  averageResponseHours: number | null; openJobs: number; jobsThisMonth: number; questionedCents: number; /** Jobs that began after their deadline. */ lateJobs: number;
};

const INSURANCE_WARNING_DAYS = 30;

export async function listVendors(): Promise<VendorRow[]> {
  const data = await readAll();
  const openJobs = openJobsByVendor(data.orders);
  const averageHours = averageHoursByVendor(data.orders);
  const invoices = waitingInvoices(await listInvoices());
  const month = dayOf(now()).slice(0, 7);
  return data.vendors.map((vendor) => {
    const daysLeft = daysBetween(dayOf(now()), vendor.insuredUntil);
    return {
      id: vendor.id, name: vendor.name, trades: vendor.trades, buildings: vendor.buildingIds.length,
      insuredUntil: vendor.insuredUntil, insurance: daysLeft < 0 ? "ended" : daysLeft <= INSURANCE_WARNING_DAYS ? "ends soon" : "valid",
      averageResponseHours: averageHours[vendor.id] ?? null,
      openJobs: openJobs[vendor.id] ?? 0,
      jobsThisMonth: data.orders.filter((o) => o.vendorId === vendor.id && o.finishedAt && dayOf(o.finishedAt).startsWith(month)).length,
      lateJobs: data.orders.filter((o) => o.vendorId === vendor.id && o.startedAt && isLate(o, now())).length,
      questionedCents: invoices.filter((i) => i.vendorName === vendor.name).reduce((sum, i) => sum + i.check.holdCents, 0),
    };
  });
}

export type BuildingChoice = { id: string; name: string };

/** For the "new request" form and the filters. */
export async function listPlaces() {
  const data = await readAll();
  return {
    buildings: data.buildings.map(({ id, name }) => ({ id, name })),
    tenants: data.tenants.map((t) => ({ id: t.id, name: t.name, unit: t.unit, place: placeName(find(data.buildings, t.buildingId, "building"), t.unit) })).sort((a, b) => a.place.localeCompare(b.place, "en", { numeric: true })),
  };
}
