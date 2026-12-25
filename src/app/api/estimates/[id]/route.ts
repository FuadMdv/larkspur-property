import { z } from "zod";
import { answerEstimate } from "@/lib/actions";
import { readBody, respond } from "@/lib/api";
import { requireRole } from "@/lib/session";

const Answer = z.strictObject({ approve: z.boolean() });

export const POST = (request: Request, { params }: { params: Promise<{ id: string }> }) =>
  respond(async () => {
    const owner = await requireRole("owner");
    const { approve } = await readBody(request, Answer);
    return answerEstimate(owner.personId, (await params).id, approve);
  });
