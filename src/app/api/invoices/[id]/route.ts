import { z } from "zod";
import { decideInvoice } from "@/lib/actions";
import { readBody, respond } from "@/lib/api";
import { find } from "@/lib/facts";
import { requireRole } from "@/lib/session";
import { FINDING_KINDS } from "@/lib/types";
import { listInvoices } from "@/lib/views/manager";

type Context = { params: Promise<{ id: string }> };

export const GET = (_request: Request, { params }: Context) =>
  respond(async () => {
    await requireRole("manager");
    return find(await listInvoices(), (await params).id, "invoice");
  });

const Decision = z.strictObject({ action: z.enum(["approve", "hold"]), letGo: z.array(z.enum(FINDING_KINDS)).max(FINDING_KINDS.length), accepted: z.array(z.string().max(40)).max(20).optional(), note: z.string().trim().min(3).max(200).nullable() });

export const POST = (request: Request, { params }: Context) =>
  respond(async () => {
    await requireRole("manager");
    return decideInvoice((await params).id, await readBody(request, Decision));
  });
