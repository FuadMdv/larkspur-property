import { z } from "zod";
import { DeskError } from "./errors";
import { totalCents } from "./money";

/** Checks the body against the schema. The message names the first field that is wrong. */
export async function readBody<T extends z.ZodType>(request: Request, schema: T): Promise<z.infer<T>> {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (parsed.success) return parsed.data;
  const [issue] = parsed.error.issues;
  throw new DeskError(400, `${issue.path.join(".") || "Request"}: ${issue.message}`);
}

/** Runs a route and turns refusals into JSON with the right status. */
export async function respond(work: () => Promise<unknown>): Promise<Response> {
  try {
    return Response.json((await work()) ?? { ok: true });
  } catch (error) {
    if (error instanceof DeskError) return Response.json({ error: error.message }, { status: error.status });
    console.error(error);
    return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}

const CostLineShape = z.strictObject({
  code: z.string().regex(/^[a-z0-9-]{1,40}$/),
  label: z.string().trim().min(2, "Write what the line is for").max(80),
  kind: z.enum(["labor", "part", "fee"]),
  quantity: z.number().positive().max(1000),
  unitCents: z.number().int().min(0).max(5_000_000),
});
const listOf = <T extends typeof CostLineShape>(line: T) =>
  z.array(line).min(1).max(20).refine((lines) => new Set(lines.map((l) => l.code)).size === lines.length, "Two lines have the same name");

/** Lines of an estimate as a vendor sends them. Codes are unique, so the check can pair them up. */
export const CostLines = listOf(CostLineShape);
/** An invoice may also carry a credit, a line below zero, as long as the total does not go below zero. */
export const InvoiceLines = listOf(CostLineShape.extend({ unitCents: z.number().int().min(-5_000_000).max(5_000_000) }))
  .refine((lines) => totalCents(lines) >= 0, "Credits are larger than the invoice");
