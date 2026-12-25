import type { Item } from "./catalog";
import { addDays, dayOf } from "./clock";
import type { CostLine, Warranty, WorkOrder } from "./types";

/** A finished repair, with what was fitted and how long the vendor stands behind it. */
export type PastRepair = {
  orderId: string;
  vendorId: string;
  buildingId: string;
  unit: string;
  item: Item;
  summary: string;
  reportedAt: string;
  finishedAt: string;
  lines: CostLine[];
  paidCents: number;
  warranty: Warranty;
};

export const laborCoveredUntil = (repair: PastRepair) => addDays(dayOf(repair.finishedAt), repair.warranty.laborDays);
export const partsCoveredUntil = (repair: PastRepair) => addDays(dayOf(repair.finishedAt), repair.warranty.partDays);

type SamePlace = Pick<WorkOrder, "buildingId" | "unit" | "item" | "reportedAt">;

/** Finished repairs of the same thing in the same apartment before this request, newest first. */
export function earlierRepairs(order: SamePlace, repairs: PastRepair[]): PastRepair[] {
  return repairs
    .filter((r) => r.buildingId === order.buildingId && r.unit === order.unit && r.item === order.item && r.finishedAt < order.reportedAt)
    .sort((a, b) => b.finishedAt.localeCompare(a.finishedAt));
}

/** The newest repair whose labor is still covered on the day the problem was reported. The last day counts. */
export const activeWarranty = (order: SamePlace, repairs: PastRepair[]) =>
  earlierRepairs(order, repairs).find((r) => r.warranty.laborDays > 0 && dayOf(order.reportedAt) <= laborCoveredUntil(r));
