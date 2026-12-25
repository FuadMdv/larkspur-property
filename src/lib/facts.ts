import { hoursBetween } from "./clock";
import type { Snapshot } from "./db";
import { DeskError } from "./errors";
import type { PastRepair } from "./history";
import { totalCents } from "./money";
import { isOpen } from "./progress";
import type { Building, WorkOrder } from "./types";

// Small questions about the data that both the actions and the screens ask.

export function find<T extends { id: string }>(rows: T[], id: string, what: string): T {
  const row = rows.find((r) => r.id === id);
  if (!row) throw new DeskError(404, `This ${what} does not exist.`);
  return row;
}

/** The estimate that counts now. Older ones stay in the data as replaced. */
export const currentEstimate = (data: Snapshot, orderId: string) => data.estimates.findLast((e) => e.orderId === orderId && e.status !== "replaced");

export const apartmentsIn = (building: Building) => building.floors.reduce((sum, count) => sum + count, 0);

/** Where an apartment is: "3B" is the second door on floor 3, "512" the twelfth on floor 5, "8" the eighth on the ground floor. */
export function locateUnit(unit: string): { floor: number; door: number } {
  const letter = /^(\d)([A-Z])$/.exec(unit);
  if (letter) return { floor: Number(letter[1]), door: letter[2].charCodeAt(0) - 64 };
  const number = Number(unit);
  return number < 100 ? { floor: 1, door: number } : { floor: Math.floor(number / 100), door: number % 100 };
}

export const placeName = (building: Building, unit: string) => `${building.name} ${unit}`;

export function openJobsByVendor(orders: WorkOrder[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const order of orders) if (order.vendorId && isOpen(order)) counts[order.vendorId] = (counts[order.vendorId] ?? 0) + 1;
  return counts;
}

/** Average hours from report to start, over every job a vendor has started. */
export function averageHoursByVendor(orders: WorkOrder[]): Record<string, number> {
  const hours: Record<string, number[]> = {};
  for (const order of orders) if (order.vendorId && order.startedAt) (hours[order.vendorId] ??= []).push(hoursBetween(order.reportedAt, order.startedAt));
  return Object.fromEntries(Object.entries(hours).map(([id, list]) => [id, list.reduce((sum, h) => sum + h, 0) / list.length]));
}

/** Every finished job, in the form the warranty and repeat checks need. */
export function pastRepairs(data: Snapshot): PastRepair[] {
  return data.orders.flatMap((order) => {
    const vendor = data.vendors.find((v) => v.id === order.vendorId);
    if (!order.finishedAt || !vendor) return [];
    const invoices = data.invoices.filter((i) => i.orderId === order.id);
    return {
      orderId: order.id, vendorId: vendor.id, buildingId: order.buildingId, unit: order.unit, item: order.item,
      summary: order.summary, reportedAt: order.reportedAt, finishedAt: order.finishedAt, warranty: vendor.warranty,
      lines: invoices[0]?.lines ?? currentEstimate(data, order.id)?.lines ?? [],
      paidCents: invoices.reduce((sum, i) => sum + (i.approvedCents ?? 0), 0),
    };
  });
}

export const estimateTotal = (data: Snapshot, orderId: string) => {
  const estimate = currentEstimate(data, orderId);
  return estimate ? totalCents(estimate.lines) : null;
};
