import { Building2 } from "lucide-react";
import type { ReactNode } from "react";

/** Frame of the pages for tenants, owners and vendors: the company, whose page it is, and one way back. */
export function PublicPage({ who, credit, children }: { who: string; credit?: string; children: ReactNode }) {
  return (
    <div className="public">
      <header className="public-top"><span className="brand"><span className="brand-mark"><Building2 /></span>Larkspur</span><span>{who}</span></header>
      <main>{children}</main>
      <footer className="public-foot">
        {credit && <span>{credit}</span>}
        <a href="/api/session?role=manager&to=/">Sample company. Back to the manager&rsquo;s desk</a>
      </footer>
    </div>
  );
}
