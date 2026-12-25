import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse, type NextRequest } from "next/server";
import { createSession, Role, SESSION_COOKIE } from "@/lib/session";

/** Signs in the sample person of a role and goes on to a page of this site. A live version puts real sign-in here. */
export async function GET(request: NextRequest) {
  const role = Role.safeParse(request.nextUrl.searchParams.get("role"));
  if (!role.success) return NextResponse.json({ error: "Unknown role." }, { status: 400 });
  (await cookies()).set(SESSION_COOKIE, createSession(role.data), { httpOnly: true, sameSite: "lax", secure: request.nextUrl.protocol === "https:", path: "/" });
  const to = request.nextUrl.searchParams.get("to") ?? "/";
  // Only paths of this site: "//other.example" and "/\other.example" would leave it.
  redirect(/^\/(?![/\\])/.test(to) ? to : "/");
}
