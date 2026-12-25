import Link from "next/link";
import { PageHead } from "@/components/ui";
import { formatDate } from "@/lib/clock";
import { dollars } from "@/lib/money";
import { requirePage } from "@/lib/session";
import { listRepeats, type ChainRow } from "@/lib/views/control";

const costOf = ({ spentCents, pendingCents }: ChainRow) => spentCents + pendingCents;

/** Answers: is it time to stop repairing and buy a new one? */
export default async function RepeatsPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams;
  await requirePage("manager", "/repeats", { id });
  const chains = await listRepeats();
  const chosen = chains.find((chain) => chain.orderId === id) ?? chains[0];
  const pastPrice = chains.filter((chain) => (chain.shareOfReplacement ?? 0) >= 1).length;
  const scaleCents = Math.max(...chains.map((chain) => Math.max(costOf(chain), chain.replacementCents ?? 0)));

  if (!chosen) return <PageHead title="Repair or replace" note="Nothing has broken twice within 60 days." />;
  return (
    <>
      <PageHead title={pastPrice ? `${pastPrice} of ${chains.length} repeat repairs already ${pastPrice === 1 ? "costs" : "cost"} more than a new one` : "Every repeat repair still costs less than a new one"} />
      <section className="card lanes">
        {chains.map((chain) => <Lane key={chain.orderId} chain={chain} scaleCents={scaleCents} isChosen={chain === chosen} />)}
      </section>
      <section className="card chain">
        <header className="card-head"><h2>{chosen.itemName}, {chosen.place}</h2><small>{chosen.repairs.length} repairs in {chosen.days} days{chosen.sameVendorCameBack && ", the same vendor came back"}</small></header>
        <ol>
          {chosen.repairs.map((repair) => {
            const isUnpaid = repair.isNewest && chosen.pendingCents > 0;
            return (
              <li key={repair.orderId}>
                <strong>{dollars(isUnpaid ? chosen.pendingCents : repair.paidCents)}</strong>
                <Link href={`/orders/${repair.orderId}`}>{repair.summary}</Link>
                <small>{formatDate(repair.day)}{repair.vendorName && `, ${repair.vendorName}`}{isUnpaid && ", not paid yet"}</small>
              </li>
            );
          })}
        </ol>
      </section>
    </>
  );
}

type LaneProps = { chain: ChainRow; scaleCents: number; isChosen: boolean };

/** One thing's repairs laid end to end on one scale of money. What goes past the price of a new one is red. */
function Lane({ chain, scaleCents, isChosen }: LaneProps) {
  const { replacementCents, repairs, pendingCents } = chain;
  const over = replacementCents === null ? 0 : costOf(chain) - replacementCents;
  const place = (cents: number) => `${(cents / scaleCents) * 100}%`;

  return (
    <Link className="lane" href={`/repeats?id=${chain.orderId}`} aria-current={isChosen || undefined} scroll={false}>
      <span><b>{chain.itemName}</b><small>{chain.place}</small></span>
      <span className="lane-money" aria-hidden="true">
        {repairs.map((repair) => <i key={repair.orderId} style={{ width: place(repair.isNewest && pendingCents ? pendingCents : repair.paidCents) }} />)}
        {over > 0 && <i data-over style={{ left: place(replacementCents!), width: place(over) }} />}
        {replacementCents !== null && <em data-flip={replacementCents > scaleCents * 0.8 || undefined} style={{ left: place(replacementCents) }}>New one {dollars(replacementCents)}</em>}
      </span>
      <span className="num"><b>{dollars(costOf(chain))}</b><small className={over > 0 ? "red" : undefined}>{replacementCents === null ? "Price of a new one not known" : over > 0 ? `${dollars(over)} more` : `${dollars(-over)} less`}</small></span>
    </Link>
  );
}
