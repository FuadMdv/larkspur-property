import Link from "next/link";
import { formatDate } from "@/lib/clock";
import { dollars } from "@/lib/money";
import type { ChainRow } from "@/lib/views/control";

/** The columns end below the top, so the sum above the tallest one has room. */
const HEADROOM = 1.15;

/** What all repairs of one thing cost together after each visit, against the price of a new one. */
export function RepairSteps({ chain }: { chain: ChainRow }) {
  const { itemName, place, days, repairs, pendingCents, replacementCents, sameVendorCameBack } = chain;
  const paidFor = (repair: ChainRow["repairs"][number]) => (repair.isNewest && pendingCents ? pendingCents : repair.paidCents);
  const steps = repairs.map((repair, at) => ({ repair, totalCents: repairs.slice(0, at + 1).reduce((sum, earlier) => sum + paidFor(earlier), 0) }));
  const topCents = Math.max(steps.at(-1)!.totalCents, replacementCents ?? 0) * HEADROOM;
  const share = (cents: number) => `${(cents / topCents) * 100}%`;

  return (
    <section className="card repair-cost">
      <header className="card-head">
        <h2>{itemName}, {place}</h2>
        <p>{repairs.length} repairs in {days} days{sameVendorCameBack && ", the same vendor each time"}</p>
      </header>
      <div className="cost-plot" aria-hidden="true">
        {steps.map(({ repair, totalCents }) => (
          <div key={repair.orderId} data-over={(replacementCents !== null && totalCents > replacementCents) || undefined} style={{ height: share(totalCents) }}><strong>{dollars(totalCents)}</strong></div>
        ))}
        {replacementCents !== null && <p style={{ bottom: share(replacementCents) }}><span>New one {dollars(replacementCents)}</span></p>}
      </div>
      <ol>
        {steps.map(({ repair }) => (
          <li key={repair.orderId}>
            <Link href={`/orders/${repair.orderId}`}>{repair.summary}</Link>
            <small>{formatDate(repair.day)}, {dollars(paidFor(repair))}{repair.isNewest && pendingCents > 0 && ", not paid yet"}</small>
          </li>
        ))}
      </ol>
    </section>
  );
}
