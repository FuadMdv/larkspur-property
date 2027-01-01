import { Building2 } from "lucide-react";
import type { ReactNode } from "react";
import { isDemo } from "@/lib/session";
import { SignOut } from "./sign-in/SignOut";

/** Frame of the pages for tenants, owners and vendors: the company, whose page it is, and one way back. */
export function PublicPage({ who, credit, signedInAs, children }: { who: string; credit?: string; /** Nobody signs in for a vendor's link. */ signedInAs?: string; children: ReactNode }) {
  return (
    <div className="public">
      <header className="public-top"><span className="brand"><span className="brand-mark"><Building2 /></span>Larkspur</span><span>{who}</span></header>
      <main>{children}</main>
      <footer className="public-foot">
        {credit && <span>{credit}</span>}
        {isDemo() && <a href="/api/session?role=manager&to=/">Sample company. Back to the manager&rsquo;s desk</a>}
        {!isDemo() && signedInAs && <SignOut name={signedInAs} />}
      </footer>
    </div>
  );
}
