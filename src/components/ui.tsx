import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

export function PageHead({ title, note, children }: { title: string; note?: ReactNode; children?: ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {note && <p>{note}</p>}
      </div>
      {children && <div className="actions">{children}</div>}
    </div>
  );
}

/** Label and value pairs, one per line. */
export function Facts({ facts }: { facts: [label: string, value: ReactNode][] }) {
  return (
    <dl className="facts">
      {facts.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

type TileProps = { icon: LucideIcon; title: ReactNode; /** At the right end of the bar: a link, a number, a legend. */ side?: ReactNode; /** The one tile of the screen that asks for a decision. */ isMain?: boolean; className?: string; children: ReactNode };

/** A white tile with a bar on top, the only kind of box in the app. */
export function Tile({ icon: Icon, title, side, isMain, className = "", children }: TileProps) {
  return (
    <section className={`tile ${className}`.trim()}>
      <header>
        <i className="tile-icon" data-main={isMain || undefined}><Icon /></i>
        <h2>{title}</h2>
        {side}
      </header>
      {children}
    </section>
  );
}

/** Two to four large figures under the title. They stand on the window itself, without cards. */
export const Figures = ({ children }: { children: ReactNode }) => <div className="figures">{children}</div>;

type FigureProps = { title: string; value: ReactNode; href?: string; isUrgent?: boolean; isChosen?: boolean; /** The words in the pill. */ children?: ReactNode };

export function Figure({ title, value, href, isUrgent, isChosen, children }: FigureProps) {
  const inside = <><h2>{title}</h2><strong>{value}</strong>{children && <span data-urgent={isUrgent || undefined}>{children}</span>}</>;
  if (!href) return <div className="figure">{inside}</div>;
  return <Link className="figure" href={href} aria-current={isChosen || undefined} scroll={false}>{inside}</Link>;
}
