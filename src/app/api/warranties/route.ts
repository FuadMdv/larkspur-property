import { z } from "zod";
import { respond } from "@/lib/api";
import { DeskError } from "@/lib/errors";
import { requireRole } from "@/lib/session";
import { listWarranties } from "@/lib/views/control";

const Days = z.coerce.number().int().min(0).max(365).default(30);

export const GET = (request: Request) =>
  respond(async () => {
    await requireRole("manager");
    const days = Days.safeParse(new URL(request.url).searchParams.get("days") ?? undefined);
    if (!days.success) throw new DeskError(400, "days: use a whole number from 0 to 365");
    return listWarranties(days.data);
  });
