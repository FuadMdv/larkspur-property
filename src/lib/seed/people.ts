import type { Role } from "../roles";
import { DEMO_TENANT } from "./open";

/** One sample person for each side. For an owner and a tenant the id is that of their record. */
export const SAMPLE_PEOPLE: Record<Role, { id: string; name: string }> = {
  manager: { id: "maya", name: "Maya Lindholm" },
  owner: { id: "milenine", name: "Omar Castellan" },
  tenant: { id: DEMO_TENANT, name: "Elena Ortiz" },
};
