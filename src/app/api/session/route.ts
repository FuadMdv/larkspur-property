import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse, type NextRequest } from "next/server";
import { Role } from "@/lib/roles";
import { createDemoSession, DEMO_COOKIE, isDemo } from "@/lib/session";

/** Only in the demo: changes to the sample person of a role and goes on to a page of this site. */
export async function GET(request: NextRequest) {
  if (!isDemo()) redirect("/");
  const role = Role.safeParse(request.nextUrl.searchParams.get("role"));
  if (!role.success) return NextResponse.json({ error: "Unknown role." }, { status: 400 });
  (await cookies()).set(DEMO_COOKIE, createDemoSession(role.data), { httpOnly: true, sameSite: "lax", secure: request.nextUrl.protocol === "https:", path: "/" });
  const to = request.nextUrl.searchParams.get("to") ?? "/";
  // Only paths of this site: "//other.example" and "/\other.example" would leave it.
  redirect(/^\/(?![/\\])/.test(to) ? to : "/");
}
