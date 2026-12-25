"use client";

import { Ellipsis } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, type ReactNode } from "react";

/** `icon` is a rendered element, so a server component can pass the menu in. */
export type NavItem = { href: string; label: string; icon: ReactNode; count?: number; /** Set for the pages that get a tab on a phone. The others are behind "More". */ tab?: string };

export type NavGroup = { title: string; items: NavItem[] };

type ShellProps = {
  company: string;
  mark: ReactNode;
  groups: NavGroup[];
  /** Pages for other people. They sign in as someone else, so they are plain links that load a new page. */
  otherSides: NavItem[];
  person: { name: string; role: string };
  children: ReactNode;
};

export function Shell({ company, mark, groups, otherSides, person, children }: ShellProps) {
  const path = usePathname();
  const more = useRef<HTMLDialogElement>(null);
  const current = (href: string) => ((href === "/" ? path === "/" : path.startsWith(href)) ? "page" : undefined);
  const initials = person.name.split(" ").map((word) => word[0]).join("");

  const menus = (
    <>
      {groups.map(({ title, items }) => (
        <nav className="menu" key={title}>
          <h2>{title}</h2>
          {items.map(({ href, label, icon, count }) => (
            <Link key={href} href={href} aria-current={current(href)}>{icon}{label}{count ? <span>{count}</span> : null}</Link>
          ))}
        </nav>
      ))}
      <nav className="menu">
        <h2>What others see</h2>
        {otherSides.map(({ href, label, icon }) => <a key={label} href={href}>{icon}{label}</a>)}
      </nav>
    </>
  );

  return (
    <div className="app">
      <aside className="side">
        <Link className="brand" href="/"><span className="brand-mark">{mark}</span>{company}</Link>
        {menus}
        <div className="person"><i>{initials}</i><div><b>{person.name}</b><small>{person.role}</small></div></div>
      </aside>

      <main className="main">{children}</main>

      <nav className="tabs">
        {groups.flatMap((group) => group.items).filter((item) => item.tab).map(({ href, tab, icon }) => <Link key={href} href={href} aria-current={current(href)}>{icon}{tab}</Link>)}
        <button onClick={() => more.current?.showModal()}><Ellipsis />More</button>
      </nav>
      {/* Any click closes it: a link has done its work, and the rest is the backdrop. */}
      <dialog className="more-menu" ref={more} aria-label="All pages" onClick={() => more.current?.close()}>{menus}</dialog>
    </div>
  );
}
