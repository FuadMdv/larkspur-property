import Link from "next/link";
import type { ReactNode } from "react";
import { hoursBetween, formatSpan, now } from "@/lib/clock";
import { dollars } from "@/lib/money";
import type { MonthTotal } from "@/lib/types";
import type { DeskFigures } from "@/lib/views/today";

/** The desk in three figures. The first one names the repair to start with, so it carries the color. */
export function Figures({ figures, month }: { figures: DeskFigures; month: MonthTotal }) {
  const { open, next, bills, askedCents } = figures;
  return (
    <div className="today-figures">
      <Figure href={next ? `/orders/${next.id}` : "/orders"} title="Open repairs" value={open} isMain>
        {next && <><b>{next.place}</b>{next.isLate ? `${formatSpan(hoursBetween(next.dueAt, now()))} late` : `${formatSpan(hoursBetween(now(), next.dueAt))} left`}</>}
      </Figure>
      <Figure href="/invoices?show=year" title="Held back in December" value={dollars(month.heldCents)}><b>{Math.round((month.heldCents / month.billedCents) * 100)}%</b>of the bills</Figure>
      <Figure href="/invoices" title="Bills to decide" value={bills}><b>{dollars(askedCents)}</b>asked for</Figure>
    </div>
  );
}

type FigureProps = { href: string; title: string; value: ReactNode; isMain?: true; children: ReactNode };

function Figure({ href, title, value, isMain, children }: FigureProps) {
  return (
    <Link className="figure" href={href} data-main={isMain}>
      <h2>{title}</h2>
      <strong>{value}</strong>
      <p>{children}</p>
    </Link>
  );
}
