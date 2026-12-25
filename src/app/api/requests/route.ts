import { z } from "zod";
import { createOrder } from "@/lib/actions";
import { readBody, respond } from "@/lib/api";
import { ITEMS, PROBLEMS } from "@/lib/catalog";
import { acceptsPhotos } from "@/lib/db";
import { DeskError } from "@/lib/errors";
import { requireRole } from "@/lib/session";

const MAX_PHOTO = 2_000_000;

const NewRequest = z.strictObject({
  message: z.string().trim().min(5).max(2000),
  item: z.enum(ITEMS),
  problem: z.enum(PROBLEMS),
  summary: z.string().trim().min(3).max(140),
  location: z.string().trim().min(2).max(60),
  mayEnter: z.boolean(),
  pets: z.string().trim().max(80).nullable(),
  photo: z.string().max(MAX_PHOTO, "The photo is too large").regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/, "Use a JPEG, PNG or WebP photo").nullable(),
  /** Only for requests the manager types in. */
  tenantId: z.string().max(60).optional(),
  source: z.enum(["Text", "Email", "Phone"]).optional(),
});

/** The person has checked the facts; urgency and deadline are set here by the rules. */
export const POST = (request: Request) =>
  respond(async () => {
    const session = await requireRole("tenant", "manager");
    const { tenantId, source, ...facts } = await readBody(request, NewRequest);
    if (facts.photo && !acceptsPhotos()) throw new DeskError(403, "This demo is open to everyone, so it takes no photos.");
    if (session.role === "tenant") return { id: await createOrder({ ...facts, tenantId: session.personId, source: "Tenant page" }) };
    if (!tenantId || !source) throw new DeskError(400, "Choose the apartment and how the message came in.");
    return { id: await createOrder({ ...facts, tenantId, source }) };
  });
