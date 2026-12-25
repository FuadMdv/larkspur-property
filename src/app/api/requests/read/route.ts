import { z } from "zod";
import { readMessage } from "@/lib/ai/read-message";
import { questionsFor } from "@/lib/ai/reading";
import { readBody, respond } from "@/lib/api";
import { requireRole } from "@/lib/session";

const Message = z.strictObject({ message: z.string().trim().min(5, "Write a few words about the problem").max(2000) });

/** Reads a message and returns the facts with questions about the missing ones. Nothing is saved yet. */
export const POST = (request: Request) =>
  respond(async () => {
    await requireRole("tenant", "manager");
    const { message } = await readBody(request, Message);
    const { reading, readBy } = await readMessage(message);
    return { reading, readBy, questions: questionsFor(reading) };
  });
