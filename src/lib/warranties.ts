import type { Item } from "./catalog";
import { addDays, dayOf, daysBetween } from "./clock";
import { laborCoveredUntil, partsCoveredUntil, type PastRepair } from "./history";
import type { Equipment, WorkOrder } from "./types";

/** One promise to fix something for free, by the vendor who repaired it or by the maker of the appliance. */
export type Warranty = {
  source: "vendor" | "maker";
  covers: "labor" | "parts";
  /** Vendor id or the maker's name. */
  by: string;
  buildingId: string;
  unit: string;
  item: Item;
  /** The repair or installation it comes from. Null when the appliance was here before our records. */
  orderId: string | null;
  what: string;
  from: string;
  /** The last covered day. */
  until: string;
  /** Zero on the last day. */
  daysLeft: number;
};

/** Every warranty that is still running on the given day, the first to end first. */
export function liveWarranties(repairs: PastRepair[], equipment: Equipment[], day: string): Warranty[] {
  const fromRepairs = repairs.flatMap((r) => {
    const base = { source: "vendor" as const, by: r.vendorId, buildingId: r.buildingId, unit: r.unit, item: r.item, orderId: r.orderId, what: r.summary, from: dayOf(r.finishedAt) };
    const labor = r.warranty.laborDays > 0 ? [{ ...base, covers: "labor" as const, until: laborCoveredUntil(r) }] : [];
    const parts = r.warranty.partDays > 0 && r.lines.some((l) => l.kind === "part") ? [{ ...base, covers: "parts" as const, until: partsCoveredUntil(r) }] : [];
    return [...labor, ...parts];
  });
  const fromMakers = equipment.flatMap((e) => {
    const base = { source: "maker" as const, by: e.maker, buildingId: e.buildingId, unit: e.unit, item: e.item, orderId: e.orderId, what: e.model, from: e.installedOn };
    return [{ ...base, covers: "labor" as const, until: e.laborUntil }, { ...base, covers: "parts" as const, until: e.partsUntil }];
  });
  return [...fromRepairs, ...fromMakers]
    .filter((w) => w.from <= day && day <= w.until)
    .map((w) => ({ ...w, daysLeft: daysBetween(day, w.until) }))
    .sort((a, b) => a.until.localeCompare(b.until));
}

type SamePlace = Pick<WorkOrder, "id" | "buildingId" | "unit" | "item" | "reportedAt">;
const isSamePlace = (a: Pick<WorkOrder, "buildingId" | "unit" | "item">, b: Pick<WorkOrder, "buildingId" | "unit" | "item">) => a.buildingId === b.buildingId && a.unit === b.unit && a.item === b.item;

/** What covered this very thing on the day it broke. The order's own work does not cover itself. */
export const warrantiesFor = (order: SamePlace, repairs: PastRepair[], equipment: Equipment[]) =>
  liveWarranties(repairs.filter((r) => r.finishedAt < order.reportedAt), equipment, dayOf(order.reportedAt)).filter((w) => isSamePlace(w, order) && w.orderId !== order.id);

/** The appliance that stood there on the day it broke; an apartment may have had several over the years. */
export const equipmentFor = (order: Pick<WorkOrder, "buildingId" | "unit" | "item" | "reportedAt">, equipment: Equipment[]) =>
  equipment.filter((e) => isSamePlace(e, order) && e.installedOn <= dayOf(order.reportedAt)).sort((a, b) => b.installedOn.localeCompare(a.installedOn))[0];

export const endsWithin = (warranties: Warranty[], day: string, days: number) => warranties.filter((w) => w.until <= addDays(day, days));
