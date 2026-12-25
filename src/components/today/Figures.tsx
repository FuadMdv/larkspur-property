import { AlarmClock, CircleMinus, ListChecks } from "lucide-react";
import type { ReactNode } from "react";
import { dollars } from "@/lib/money";
import type { OrderRow } from "@/lib/views/manager";
import type { MonthTotal } from "@/lib/types";

export function Figures({ open, month }: { open: OrderRow[]; month: MonthTotal }) {
  const withoutVendor = open.filter((o) => !o.vendorName).length;
  const late = open.filter((o) => o.isLate && !o.startedAt).length;
  const willBeLate = open.filter((o) => o.willBeLate).length;
  return (
    <div className="figures">
      <Figure icon={<ListChecks />} title="Open repairs" value={open.length} note={withoutVendor ? `${withoutVendor} without a vendor` : "All have a vendor"} />
      <Figure icon={<AlarmClock />} title="Late to start" value={late} isBad={late > 0} note={willBeLate ? `${willBeLate} more booked too late` : "The rest are on time"} />
      <Figure icon={<CircleMinus />} title="Held back in December" value={dollars(Math.round(month.heldCents / 100) * 100)} note={`${Math.round((month.heldCents / month.billedCents) * 100) || 0}% of the bills`} />
    </div>
  );
}

type FigureProps = { icon: ReactNode; title: string; value: ReactNode; note: string; isBad?: boolean };

function Figure({ icon, title, value, note, isBad }: FigureProps) {
  return (
    <section className="card figure">
      <h2>{icon}{title}</h2>
      <p><strong className={isBad ? "red" : undefined}>{value}</strong>{note}</p>
    </section>
  );
}
