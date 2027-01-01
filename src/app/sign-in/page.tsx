import { Building2 } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignInForm } from "@/components/sign-in/SignInForm";
import { isDemo } from "@/lib/session";

export const metadata: Metadata = { title: "Sign in, Larkspur Property" };
export const dynamic = "force-dynamic";

/** Only an office with its own tables has accounts. The demo opens without them. */
export default function SignInPage() {
  if (isDemo()) redirect("/");
  // Owners and tenants go on from here to their own page.
  return <SignInForm company="Larkspur Property" mark={<Building2 />} home="/" />;
}
