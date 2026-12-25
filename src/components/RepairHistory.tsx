import { dayOf, formatDate } from "@/lib/clock";
import { dollars } from "@/lib/money";
import type { HistoryEntry, InvoiceRow } from "@/lib/views/manager";

/** Earlier repairs of the same thing, oldest first. */
export function RepairHistory({ invoice }: { invoice: InvoiceRow }) {
  const brokeOn = dayOf(invoice.papers.order.reportedAt);
  return (
    <ol>
      {[...invoice.history].reverse().map((visit) => (
        <li key={visit.orderId}>
          <p><b>{formatDate(visit.day)}</b><span>{visit.isThisJob ? "This invoice" : dollars(visit.paidCents)}</span></p>
          <small>{visit.isThisJob ? visit.summary : `${visit.summary}, ${visit.vendorName}`}</small>
          {isCovering(visit, brokeOn) && <small className="found">Labor warranty until {formatDate(visit.laborUntil!)}</small>}
        </li>
      ))}
    </ol>
  );
}

const isCovering = (visit: HistoryEntry, brokeOn: string) => !visit.isThisJob && !!visit.laborUntil && brokeOn <= visit.laborUntil;
