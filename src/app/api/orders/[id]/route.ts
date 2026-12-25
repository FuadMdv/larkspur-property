import { z } from "zod";
import { askOwner, assignVendor, closeOrder, markTenantCaused } from "@/lib/actions";
import { readBody, respond } from "@/lib/api";
import { requireRole } from "@/lib/session";
import { getOrder } from "@/lib/views/manager";

type Context = { params: Promise<{ id: string }> };

export const GET = (_request: Request, { params }: Context) =>
  respond(async () => {
    await requireRole("manager");
    return getOrder((await params).id);
  });

const Change = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("assign"), vendorId: z.string().max(40) }),
  z.strictObject({ action: z.literal("ask_owner") }),
  z.strictObject({ action: z.literal("tenant_caused"), value: z.boolean() }),
  z.strictObject({ action: z.literal("close"), reason: z.string().trim().min(3, "Write a short reason").max(140) }),
]);

export const POST = (request: Request, { params }: Context) =>
  respond(async () => {
    await requireRole("manager");
    const { id } = await params;
    const change = await readBody(request, Change);
    switch (change.action) {
      case "assign": return assignVendor(id, change.vendorId);
      case "ask_owner": return askOwner(id);
      case "tenant_caused": return markTenantCaused(id, change.value);
      case "close": return closeOrder(id, change.reason);
    }
  });
