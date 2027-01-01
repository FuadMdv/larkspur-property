import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { companyDatabase } from "@/company/database";
import { signedInStaff } from "@/company/session";
import { DeskError } from "./errors";
import { HOME, Role } from "./roles";
import { SAMPLE_PEOPLE } from "./seed/people";
import { sign, verify } from "./signing";

/*
 * With a company database people sign in with an email and a password. The public demo has no accounts: there a signed
 * cookie names the sample person of one side, and opening the page of another side changes it.
 */
export const DEMO_COOKIE = "larkspur_session";

/** For an owner and a tenant `personId` is the id of their record. */
export type Session = { role: Role; personId: string; name: string };

export const isDemo = () => companyDatabase() === null;

const samplePerson = (role: Role): Session => ({ role, personId: SAMPLE_PEOPLE[role].id, name: SAMPLE_PEOPLE[role].name });

export const createDemoSession = (role: Role) => sign("session", { role });

async function readSession(): Promise<Session | null> {
  if (!isDemo()) {
    const person = await signedInStaff();
    return person && { role: Role.parse(person.role), personId: String(person.record_id ?? person.id), name: String(person.name) };
  }
  const token = (await cookies()).get(DEMO_COOKIE)?.value;
  // Without a cookie a visitor is the manager. A program that only reads the page for a link preview never has one.
  return samplePerson(z.object({ role: Role }).safeParse(verify("session", token ?? "")).data?.role ?? "manager");
}

/** For API routes: refuses anyone without the role. */
export async function requireRole(...roles: Role[]): Promise<Session> {
  const session = await readSession();
  if (!session) throw new DeskError(401, "Sign in first.");
  if (!roles.includes(session.role)) throw new DeskError(403, `You are signed in as ${session.role} now. Open the page again to switch.`);
  return session;
}

type Query = Record<string, string | string[] | undefined>;

/** For pages. In the demo it changes to the sample person of this side and comes back to the same address, filters included. */
export async function requirePage(role: Role, path: string, query: Query = {}): Promise<Session> {
  const session = await readSession();
  if (!session) redirect("/sign-in");
  if (session.role === role) return session;
  if (!isDemo()) redirect(HOME[session.role]);
  const filters = new URLSearchParams(Object.entries(query).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
  redirect(`/api/session?${new URLSearchParams({ role, to: filters.size ? `${path}?${filters}` : path })}`);
}
