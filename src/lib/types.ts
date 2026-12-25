import type { Item, Problem, Trade } from "./catalog";

export type Urgency = "emergency" | "urgent" | "routine";

export type Owner = { id: string; name: string; contact: string; email: string };

export type Building = {
  id: string;
  name: string;
  street: string;
  district: string;
  /** Apartments on each floor, the ground floor first. */
  floors: number[];
  ownerId: string;
  /** Work up to this amount starts without asking the owner. Never shown to vendors. */
  approvalLimitCents: number;
  monthlyBudgetCents: number;
};

export type Tenant = { id: string; name: string; buildingId: string; unit: string; oneBathroom: boolean };

/** How long a vendor stands behind finished work. */
export type Warranty = { laborDays: number; partDays: number };

export type Vendor = {
  id: string;
  name: string;
  trades: Trade[];
  buildingIds: string[];
  /** Last day the insurance is valid. */
  insuredUntil: string;
  afterHours: boolean;
  /** How many open jobs they can carry for us at once. */
  capacity: number;
  warranty: Warranty;
};

/** A price agreed with a vendor for a year ahead. `code` matches the code of a cost line. */
export type Rate = { id: string; vendorId: string; code: string; afterHours: boolean; unitCents: number };

/** An appliance or a fixture in one apartment, with the maker's own warranty. */
export type Equipment = {
  id: string;
  buildingId: string;
  unit: string;
  item: Item;
  maker: string;
  model: string;
  installedOn: string;
  /** Last days on which the maker pays for work and for parts. */
  laborUntil: string;
  partsUntil: string;
  /** A new one, delivered and fitted. */
  replacementCents: number;
  /** Our order that installed it, if there was one. */
  orderId: string | null;
};

export type VisitWindow = { from: string; to: string };

export type WorkOrder = {
  id: string;
  tenantId: string;
  buildingId: string;
  unit: string;
  item: Item;
  problem: Problem;
  summary: string;
  /** The tenant's own words, kept as they came. */
  message: string;
  location: string | null;
  mayEnter: boolean;
  pets: string | null;
  /** Address of a photo, or the photo itself as a data URL. */
  photo: string | null;
  source: "Tenant page" | "Text" | "Email" | "Phone";
  reportedAt: string;
  urgency: Urgency;
  urgencyReason: string;
  /** Work must start by this moment. */
  dueAt: string;
  tenantCaused: boolean;
  vendorId: string | null;
  visit: VisitWindow | null;
  startedAt: string | null;
  finishedAt: string | null;
  /** Set when a request is closed without any work. */
  closedReason: string | null;
};

export type LineKind = "labor" | "part" | "fee";
/** `code` is what ties an invoice line to the estimate line it came from. A credit is a line with a price below zero. */
export type CostLine = { code: string; label: string; kind: LineKind; quantity: number; unitCents: number };

export type EstimateStatus = "approved" | "waiting_owner" | "declined" | "replaced";

export type Estimate = {
  id: string;
  orderId: string;
  vendorId: string;
  lines: CostLine[];
  sentAt: string;
  status: EstimateStatus;
  /** Null while nobody was asked. */
  ownerAskedAt: string | null;
  decidedAt: string | null;
  decidedBy: "rule" | "owner" | null;
};

export type Invoice = {
  id: string;
  number: string;
  orderId: string;
  vendorId: string;
  lines: CostLine[];
  receivedAt: string;
  status: "to_check" | "approved" | "held";
  /** What was approved for payment; can be less than the invoice. */
  approvedCents: number | null;
  decidedAt: string | null;
  /** Why the manager approved a questioned invoice. */
  note: string | null;
  /** What the check had found when it was decided. Kept, because the rules may change later. */
  flags: FindingKind[];
};

export const FINDING_KINDS = ["over_estimate", "repeat", "warranty", "price", "duplicate"] as const;
export type FindingKind = (typeof FINDING_KINDS)[number];

export type Actor = "Tenant" | "Rules" | "Manager" | "Vendor" | "Owner";
/** One line of an order's history. Only ever added, never changed. */
export type OrderEvent = { id: string; orderId: string; at: string; actor: Actor; text: string };

/** What vendors billed in one month and how much of it was not paid. `id` is the month, "2026-11". */
export type MonthTotal = { id: string; billedCents: number; heldCents: number };
