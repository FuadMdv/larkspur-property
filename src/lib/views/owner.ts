import { dayOf, now } from "../clock";
import { readAll, type Snapshot } from "../db";
import { apartmentsIn, currentEstimate, find, placeName } from "../facts";
import { lineCents, totalCents } from "../money";
import { buildingPhoto } from "../photos";
import { isOpen } from "../progress";
import type { Estimate } from "../types";

export type BuildingSpend = {
  id: string; name: string; district: string; apartments: number; openOrders: number;
  limitCents: number; budgetCents: number; spentCents: number;
  /** Estimates the owner has not answered. */
  waitingCents: number;
};

/** Spend is what was approved for payment on invoices that came in this month. */
function buildingSpend(data: Snapshot, ownerId: string): BuildingSpend[] {
  const month = dayOf(now()).slice(0, 7);
  return data.buildings.filter((b) => b.ownerId === ownerId).map((building) => {
    const orders = data.orders.filter((o) => o.buildingId === building.id);
    const orderIds = new Set(orders.map((o) => o.id));
    const paid = data.invoices.filter((i) => i.status === "approved" && orderIds.has(i.orderId) && dayOf(i.receivedAt).startsWith(month));
    const waiting = orders.filter(isOpen).map((o) => currentEstimate(data, o.id)).filter((e): e is Estimate => e?.status === "waiting_owner");
    return {
      id: building.id, name: building.name, district: building.district, apartments: apartmentsIn(building), limitCents: building.approvalLimitCents,
      budgetCents: building.monthlyBudgetCents, spentCents: paid.reduce((sum, i) => sum + (i.approvedCents ?? 0), 0), openOrders: orders.filter(isOpen).length,
      waitingCents: waiting.reduce((sum, e) => sum + totalCents(e.lines), 0),
    };
  });
}

export async function listOwners() {
  const data = await readAll();
  return data.owners.map((owner) => {
    const buildings = buildingSpend(data, owner.id);
    return { id: owner.id, name: owner.name, contact: owner.contact, buildings, spentCents: buildings.reduce((s, b) => s + b.spentCents, 0), budgetCents: buildings.reduce((s, b) => s + b.budgetCents, 0) };
  });
}
export type OwnerRow = Awaited<ReturnType<typeof listOwners>>[number];

/** One owner's own page: jobs that wait for an answer and what each building has cost. */
export async function ownerHome(ownerId: string) {
  const data = await readAll();
  const owner = find(data.owners, ownerId, "owner");
  const buildings = buildingSpend(data, ownerId);
  const questions = data.orders.filter((o) => isOpen(o) && buildings.some((b) => b.id === o.buildingId)).flatMap((order) => {
    const estimate = currentEstimate(data, order.id);
    if (!estimate || estimate.status !== "waiting_owner" || !estimate.ownerAskedAt) return [];
    const building = find(data.buildings, order.buildingId, "building");
    return {
      estimateId: estimate.id, orderId: order.id, place: placeName(building, order.unit), photo: buildingPhoto(building.id), summary: order.summary, dueAt: order.dueAt, askedAt: estimate.ownerAskedAt,
      vendorName: find(data.vendors, estimate.vendorId, "vendor").name, limitCents: building.approvalLimitCents, totalCents: totalCents(estimate.lines),
      lines: estimate.lines.map((l) => ({ label: l.label, cents: lineCents(l) })),
    };
  });
  return { name: owner.name, contact: owner.contact, questions, buildings };
}
export type OwnerHome = Awaited<ReturnType<typeof ownerHome>>;
