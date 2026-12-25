import { totalCents } from "./money";
import type { CostLine, EstimateStatus } from "./types";

export type ApprovalDecision = {
  status: Extract<EstimateStatus, "approved" | "waiting_owner">;
  totalCents: number;
  /** Billed back to the tenant later. The owner still pays the vendor first, so the limit looks at the full price. */
  chargebackCents: number;
};

/** An estimate at the limit goes ahead; one cent above it waits for the owner. */
export function decideApproval(lines: CostLine[], limitCents: number, tenantCaused: boolean): ApprovalDecision {
  const total = totalCents(lines);
  return { status: total > limitCents ? "waiting_owner" : "approved", totalCents: total, chargebackCents: tenantCaused ? total : 0 };
}
