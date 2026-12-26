import { itemName } from "../catalog";
import { dayOf, daysBetween, now } from "../clock";
import { readAll, type Snapshot } from "../db";
import { estimateTotal, find, pastRepairs, placeName } from "../facts";
import type { PastRepair } from "../history";
import { totalCents } from "../money";
import { itemPhoto } from "../photos";
import { isOpen } from "../progress";
import { chainCost, repairChain, type ChainCost } from "../repeats";
import type { WorkOrder } from "../types";
import { endsWithin, equipmentFor, liveWarranties, warrantiesFor, type Warranty } from "../warranties";

// Repeat repairs and warranties across all buildings, for the manager.

export type WarrantyRow = Warranty & { byName: string; place: string; itemName: string; photo: string };

function warrantyRow(data: Snapshot, warranty: Warranty): WarrantyRow {
  return {
    ...warranty,
    byName: warranty.source === "vendor" ? find(data.vendors, warranty.by, "vendor").name : warranty.by,
    place: placeName(find(data.buildings, warranty.buildingId, "building"), warranty.unit),
    itemName: itemName(warranty.item),
    photo: itemPhoto(warranty.item, warranty.buildingId),
  };
}

/** What covered this thing on the day it broke, so the manager sees it before a vendor is even sent. */
export const orderWarranties = (data: Snapshot, order: WorkOrder, repairs: PastRepair[]) =>
  warrantiesFor(order, repairs, data.equipment).map((w) => warrantyRow(data, w));

export type WarrantyList = { live: number; endingSoon: WarrantyRow[] };

export async function listWarranties(withinDays = 30): Promise<WarrantyList> {
  const data = await readAll();
  const today = dayOf(now());
  const live = liveWarranties(pastRepairs(data), data.equipment, today);
  return { live: live.length, endingSoon: endsWithin(live, today, withinDays).map((w) => warrantyRow(data, w)) };
}

export type ChainRepair = { orderId: string; summary: string; vendorName: string | null; day: string; paidCents: number; isNewest: boolean };
export type ChainRow = ChainCost & {
  /** The newest order of the chain. */
  orderId: string;
  place: string;
  itemName: string;
  photo: string;
  isOpen: boolean;
  /** Oldest first. */
  repairs: ChainRepair[];
  /** From the end of the first repair to the newest one. */
  days: number;
  /** The vendor of the newest repair had already been there for the same thing. */
  sameVendorCameBack: boolean;
};

/** Null when nothing was repaired here shortly before. */
export function orderChain(data: Snapshot, order: WorkOrder, repairs: PastRepair[]): ChainRow | null {
  const earlier = repairChain(order, repairs).reverse();
  if (!earlier.length) return null;
  const vendorName = (id: string | null) => data.vendors.find((v) => v.id === id)?.name ?? null;
  const invoices = data.invoices.filter((i) => i.orderId === order.id);
  const undecided = invoices.filter((i) => i.status !== "approved");
  const paidCents = invoices.reduce((sum, i) => sum + (i.approvedCents ?? 0), 0);
  const pendingCents = invoices.length ? undecided.reduce((sum, i) => sum + totalCents(i.lines), 0) : (estimateTotal(data, order.id) ?? 0);
  const newestDay = dayOf(order.finishedAt ?? order.reportedAt);
  return {
    ...chainCost([...earlier.map((r) => r.paidCents), paidCents], pendingCents, equipmentFor(order, data.equipment)?.replacementCents ?? null),
    orderId: order.id,
    place: placeName(find(data.buildings, order.buildingId, "building"), order.unit),
    itemName: itemName(order.item),
    photo: itemPhoto(order.item, order.buildingId),
    isOpen: isOpen(order),
    repairs: [
      ...earlier.map((r) => ({ orderId: r.orderId, summary: r.summary, vendorName: vendorName(r.vendorId), day: dayOf(r.finishedAt), paidCents: r.paidCents, isNewest: false })),
      { orderId: order.id, summary: order.summary, vendorName: vendorName(order.vendorId), day: newestDay, paidCents, isNewest: true },
    ],
    days: daysBetween(dayOf(earlier[0].finishedAt), newestDay),
    sameVendorCameBack: earlier.some((r) => r.vendorId === order.vendorId),
  };
}

/** Every chain once, at its newest repair. The closer the money is to the price of a new one, the higher it stands. */
export async function listRepeats(): Promise<ChainRow[]> {
  const data = await readAll();
  const repairs = pastRepairs(data);
  const chains: ChainRow[] = [];
  const seen = new Set<string>();
  const newestFirst = data.orders.filter((o) => !o.closedReason).sort((a, b) => b.reportedAt.localeCompare(a.reportedAt));
  for (const order of newestFirst) {
    const chain = seen.has(order.id) ? null : orderChain(data, order, repairs);
    if (!chain) continue;
    chain.repairs.forEach((r) => seen.add(r.orderId));
    chains.push(chain);
  }
  return chains.sort((a, b) => (b.shareOfReplacement ?? 0) - (a.shareOfReplacement ?? 0) || b.spentCents + b.pendingCents - a.spentCents - a.pendingCents);
}
