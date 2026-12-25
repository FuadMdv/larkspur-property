import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { DeskError } from "./errors";
import { DEMO_TENANT } from "./seed/open";
import { sign, verify } from "./signing";

export const SESSION_COOKIE = "larkspur_session";
export const Role = z.enum(["manager", "owner", "tenant"]);
export type Role = z.infer<typeof Role>;

const Session = z.object({ role: Role, personId: z.string() });
export type Session = z.infer<typeof Session>;

/** Sample people for each role. This sample has no passwords: opening an area signs you in as its person. */
const SAMPLE_PERSON: Record<Role, string> = { manager: "maya", owner: "milenine", tenant: DEMO_TENANT };

export const createSession = (role: Role) => sign("session", { role, personId: SAMPLE_PERSON[role] });

async function readSession(): Promise<Session | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return Session.safeParse(verify("session", token ?? "")).data ?? null;
}

/** For API routes: refuses anyone without the role. */
export async function requireRole(...roles: Role[]): Promise<Session> {
  const session = await readSession();
  if (!session) throw new DeskError(401, "Please open the page again to sign in.");
  if (!roles.includes(session.role)) throw new DeskError(403, `You are signed in as ${session.role} now. Open the page again to switch.`);
  return session;
}

type Query = Record<string, string | string[] | undefined>;

/** For pages: signs in the sample person of this area, then comes back to the same address, filters included. */
export async function requirePage(role: Role, path: string, query: Query = {}): Promise<Session> {
  const session = await readSession();
  if (session?.role !== role) {
    const filters = new URLSearchParams(Object.entries(query).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
    redirect(`/api/session?${new URLSearchParams({ role, to: filters.size ? `${path}?${filters}` : path })}`);
  }
  return session;
}
