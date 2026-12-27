import { tradeOf } from "./catalog";
import { clockTime, dayOf, formatDate, formatSpan, now, weekday } from "./clock";
import { activeWarranty, laborCoveredUntil, type PastRepair } from "./history";
import type { Vendor, WorkOrder } from "./types";

export type VendorChoice = {
  vendorId: string; name: string; canTake: boolean; reason: string; openJobs: number;
  /** From the report to the start of work, on average. Null for a new vendor. */
  startsInHours: number | null;
};

/** Vendors without an after-hours line answer Monday to Friday, 8 AM to 6 PM. */
export function isAfterHours(instant: string) {
  const time = clockTime(instant);
  return [0, 6].includes(weekday(dayOf(instant))) || time < "08:00" || time >= "18:00";
}

/** A vendor we know nothing about goes after the ones we do. */
const NEW_VENDOR = Number.MAX_SAFE_INTEGER;

type AssignInput = {
  order: Pick<WorkOrder, "buildingId" | "unit" | "item" | "urgency" | "reportedAt">;
  vendors: Vendor[];
  /** Open jobs per vendor id. */
  openJobs: Record<string, number>;
  /** Average hours from report to start, per vendor id. Missing for a vendor without finished jobs. */
  averageHours: Record<string, number>;
  repairs: PastRepair[];
  at?: string;
};

/** Vendors of the right trade: the ones who can take the job, best first, then the ones who cannot and why. */
export function rankVendors({ order, vendors, openJobs, averageHours, repairs, at = now() }: AssignInput): VendorChoice[] {
  const warranty = activeWarranty(order, repairs);

  const blockedBecause = (vendor: Vendor) => {
    if (!vendor.buildingIds.includes(order.buildingId)) return "Does not serve this building";
    // Insurance is valid through its last day.
    if (vendor.insuredUntil < dayOf(at)) return `Insurance ended ${formatDate(vendor.insuredUntil)}`;
    if (order.urgency === "emergency" && isAfterHours(at) && !vendor.afterHours) return "No after-hours line";
    if ((openJobs[vendor.id] ?? 0) >= vendor.capacity) return `Full, ${openJobs[vendor.id]} open jobs`;
    return null;
  };

  const whyGood = (vendor: Vendor) => {
    if (vendor.id === warranty?.vendorId) return `Fixed this on ${formatDate(dayOf(warranty.finishedAt))}, labor under warranty until ${formatDate(laborCoveredUntil(warranty))}`;
    const jobs = openJobs[vendor.id] ?? 0;
    const average = averageHours[vendor.id];
    return `${average === undefined ? "New vendor" : `Starts in ${formatSpan(average)} on average`}, ${jobs} open ${jobs === 1 ? "job" : "jobs"}`;
  };

  return vendors
    .filter((vendor) => vendor.trades.includes(tradeOf(order.item)))
    .map((vendor) => ({ vendor, blocked: blockedBecause(vendor) }))
    .sort((a, b) =>
      Number(!!a.blocked) - Number(!!b.blocked) ||
      Number(b.vendor.id === warranty?.vendorId) - Number(a.vendor.id === warranty?.vendorId) ||
      (averageHours[a.vendor.id] ?? NEW_VENDOR) - (averageHours[b.vendor.id] ?? NEW_VENDOR) ||
      (openJobs[a.vendor.id] ?? 0) - (openJobs[b.vendor.id] ?? 0))
    .map(({ vendor, blocked }) => ({ vendorId: vendor.id, name: vendor.name, canTake: !blocked, reason: blocked ?? whyGood(vendor), openJobs: openJobs[vendor.id] ?? 0, startsInHours: averageHours[vendor.id] ?? null }));
}
