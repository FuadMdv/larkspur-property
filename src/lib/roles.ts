import { z } from "zod";

export const Role = z.enum(["manager", "owner", "tenant"]);
export type Role = z.infer<typeof Role>;

/** Where each side starts. */
export const HOME: Record<Role, string> = { manager: "/", owner: "/owner", tenant: "/tenant" };
