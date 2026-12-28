import { Figure, Figures } from "@/components/ui";
import { dollars } from "@/lib/money";
import type { DeskFigures } from "@/lib/views/today";

/** The desk in three figures. */
export function DayFigures({ figures }: { figures: DeskFigures }) {
  const { open, startToday, bills, askedCents, yearHeldCents, yearShare } = figures;
  return (
    <Figures>
      <Figure href="/orders" title="Open repairs" value={open} isUrgent>{startToday} start today</Figure>
      <Figure href="/invoices" title="Bills to decide" value={bills}>{dollars(askedCents)} asked</Figure>
      <Figure href="/invoices?show=year" title="Held back this year" value={dollars(Math.round(yearHeldCents / 100) * 100)}>{Math.round(yearShare * 100)}% of the bills</Figure>
    </Figures>
  );
}
