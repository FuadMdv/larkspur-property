import { respond } from "@/lib/api";
import { requireRole } from "@/lib/session";
import { listRepeats } from "@/lib/views/control";

export const GET = () =>
  respond(async () => {
    await requireRole("manager");
    return listRepeats();
  });
