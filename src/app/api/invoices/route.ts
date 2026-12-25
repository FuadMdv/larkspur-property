import { z } from "zod";
import { recordInvoice } from "@/lib/actions";
import { InvoiceLines, readBody, respond } from "@/lib/api";
import { requireRole } from "@/lib/session";
import { listInvoices } from "@/lib/views/manager";

const PaperInvoice = z.strictObject({ orderId: z.string().max(40), number: z.string().trim().min(1, "Write the invoice number").max(30), lines: InvoiceLines });

export const GET = () =>
  respond(async () => {
    await requireRole("manager");
    return listInvoices();
  });

/** An invoice that came by mail or email and is typed in by the office. */
export const POST = (request: Request) =>
  respond(async () => {
    await requireRole("manager");
    return { id: await recordInvoice(await readBody(request, PaperInvoice)) };
  });
