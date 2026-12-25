import { z } from "zod";
import { addHours, now } from "./clock";
import { DeskError } from "./errors";
import { sign, verify } from "./signing";

const VALID_DAYS = 30;
const Link = z.object({ orderId: z.string(), vendorId: z.string(), expiresAt: z.string() });

/** A vendor has no account: the link itself opens one job, for one vendor, for 30 days. */
export const vendorLink = (orderId: string, vendorId: string) =>
  `/job/${sign("vendor-link", { orderId, vendorId, expiresAt: addHours(now(), VALID_DAYS * 24) })}`;

export function readVendorToken(token: string) {
  const link = Link.safeParse(verify("vendor-link", token));
  if (!link.success) throw new DeskError(404, "This link does not work. Ask Larkspur for a new one.");
  if (link.data.expiresAt < now()) throw new DeskError(404, "This link has expired. Ask Larkspur for a new one.");
  return link.data;
}
