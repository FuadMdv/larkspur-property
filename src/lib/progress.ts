import type { Estimate, WorkOrder } from "./types";

export const STATUS_NAME = {
  needs_vendor: "Needs a vendor",
  waiting_vendor: "Waiting for vendor",
  waiting_estimate: "Waiting for estimate",
  waiting_owner: "Waiting for owner",
  owner_declined: "Owner said no",
  booked: "Visit booked",
  working: "Work started",
  done: "Done",
  closed: "Closed without work",
} as const;
export type Status = keyof typeof STATUS_NAME;

/** Where an order stands. Worked out from the facts, so it can never disagree with them. */
export function statusOf(order: WorkOrder, estimate: Estimate | undefined): Status {
  if (order.closedReason) return "closed";
  if (order.finishedAt) return "done";
  if (order.startedAt) return "working";
  if (!order.vendorId) return "needs_vendor";
  if (!order.visit) return "waiting_vendor";
  if (!estimate) return "waiting_estimate";
  if (estimate.status === "waiting_owner") return "waiting_owner";
  if (estimate.status === "declined") return "owner_declined";
  return "booked";
}

export const isOpen = (order: WorkOrder) => !order.finishedAt && !order.closedReason;
/** The manager is the one who has to act next. */
export const needsManager = (status: Status) => status === "needs_vendor" || status === "owner_declined";

/** Late means: work did not start by the deadline. A job that started in time is never late. */
export const isLate = (order: WorkOrder, at: string) => (order.startedAt ?? (order.closedReason ? order.reportedAt : at)) > order.dueAt;
/** Not late yet, but the booked visit begins after the deadline. */
export const willBeLate = (order: WorkOrder, at: string) => isOpen(order) && !order.startedAt && !isLate(order, at) && !!order.visit && order.visit.from > order.dueAt;

/** Open work, the nearest deadline first. Work that has started goes last, its deadline is met. */
export const byDeadline = (a: WorkOrder, b: WorkOrder) => Number(!!a.startedAt) - Number(!!b.startedAt) || a.dueAt.localeCompare(b.dueAt);
