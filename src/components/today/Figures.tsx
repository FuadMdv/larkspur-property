import Link from "next/link";
import type { ReactNode } from "react";
import { dollars } from "@/lib/money";
import type { DeskFigures } from "@/lib/views/today";

/** The desk in three figures. They stand on the window itself, without cards. */
export function Figures({ figures }: { figures: DeskFigures }) {
  const { open, startToday, bills, askedCents, yearHeldCents, yearShare } = figures;
  return (
    <div className="today-figures">
      <Figure href="/orders" title="Open repairs" value={open} isUrgent>{startToday} start today</Figure>
      <Figure href="/invoices" title="Bills to decide" value={bills}>{dollars(askedCents)} asked</Figure>
      <Figure href="/invoices?show=year" title="Held back this year" value={dollars(Math.round(yearHeldCents / 100) * 100)}>{Math.round(yearShare * 100)}% of the bills</Figure>
    </div>
  );
}

type FigureProps = { href: string; title: string; value: ReactNode; isUrgent?: true; children: ReactNode };

function Figure({ href, title, value, isUrgent, children }: FigureProps) {
  return (
    <Link className="figure" href={href}>
      <h2>{title}</h2>
      <strong>{value}</strong>
      <span data-urgent={isUrgent}>{children}</span>
    </Link>
  );
}
