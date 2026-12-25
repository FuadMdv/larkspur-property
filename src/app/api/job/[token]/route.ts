import { z } from "zod";
import { bookVisit, finishWork, sendEstimate, sendInvoice, startWork } from "@/lib/actions";
import { CostLines, InvoiceLines, readBody, respond } from "@/lib/api";
import { denver } from "@/lib/clock";
import { readVendorToken } from "@/lib/vendor-link";

const Day = z.iso.date();
const Time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a time such as 13:30");

const Step = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("visit"), day: Day, from: Time, to: Time }),
  z.strictObject({ action: z.literal("estimate"), lines: CostLines }),
  z.strictObject({ action: z.literal("start") }),
  z.strictObject({ action: z.literal("finish"), summary: z.string().trim().min(3, "Write what you did").max(140) }),
  z.strictObject({ action: z.literal("invoice"), number: z.string().trim().min(1, "Write the invoice number").max(30), lines: InvoiceLines }),
]);

/** The signed token stands in for an account: it names one job and one vendor. */
export const POST = (request: Request, { params }: { params: Promise<{ token: string }> }) =>
  respond(async () => {
    const { orderId, vendorId } = readVendorToken((await params).token);
    const step = await readBody(request, Step);
    switch (step.action) {
      case "visit": return bookVisit(orderId, vendorId, { from: denver(`${step.day} ${step.from}`), to: denver(`${step.day} ${step.to}`) });
      case "estimate": return sendEstimate(orderId, vendorId, step.lines);
      case "start": return startWork(orderId, vendorId);
      case "finish": return finishWork(orderId, vendorId, step.summary);
      case "invoice": return sendInvoice(orderId, vendorId, step.number, step.lines);
    }
  });
