import { dayOf, daysBetween } from "./clock";
import { earlierRepairs, type PastRepair } from "./history";
import type { WorkOrder } from "./types";

/** The same thing breaking again within this many days of the last repair counts as a repeat. The last day counts. */
export const REPEAT_DAYS = 60;

/** Earlier repairs that lead to this order without a longer pause between them, newest first. */
export function repairChain(order: Pick<WorkOrder, "buildingId" | "unit" | "item" | "reportedAt">, repairs: PastRepair[]): PastRepair[] {
  const chain: PastRepair[] = [];
  let brokeOn = dayOf(order.reportedAt);
  for (const repair of earlierRepairs(order, repairs)) {
    if (daysBetween(dayOf(repair.finishedAt), brokeOn) > REPEAT_DAYS) break;
    chain.push(repair);
    brokeOn = dayOf(repair.reportedAt);
  }
  return chain;
}

export type ChainCost = {
  /** Paid for the earlier repairs and, once it is approved, for this one. */
  spentCents: number;
  /** Billed or estimated for the newest repair and not paid yet. */
  pendingCents: number;
  replacementCents: number | null;
  /** Spent and pending together as a share of a new one: 1.87 means 187%. Null when we do not know the price of a new one. */
  shareOfReplacement: number | null;
};

export function chainCost(paidCents: number[], pendingCents: number, replacementCents: number | null): ChainCost {
  const spentCents = paidCents.reduce((sum, cents) => sum + cents, 0);
  return { spentCents, pendingCents, replacementCents, shareOfReplacement: replacementCents ? (spentCents + pendingCents) / replacementCents : null };
}
