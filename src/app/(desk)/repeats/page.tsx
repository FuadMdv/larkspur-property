import Link from "next/link";
import { Photo } from "@/components/Photo";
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

  if (!chosen) return <PageHead title="Repair or replace" note="Nothing has broken twice within 60 days." />;
  return (
    <>
      <PageHead title={pastPrice ? `${pastPrice} of ${chains.length} repeat repairs already ${pastPrice === 1 ? "costs" : "cost"} more than a new one` : "Every repeat repair still costs less than a new one"} />
      <section className="repeats">
        {chains.map((chain) => <RepeatCard key={chain.orderId} chain={chain} isChosen={chain === chosen} />)}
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

/** One thing: what its repairs have cost so far against the price of a new one. */
function RepeatCard({ chain, isChosen }: { chain: ChainRow; isChosen: boolean }) {
  const { replacementCents, repairs, pendingCents } = chain;
  const cost = costOf(chain);
  const over = replacementCents === null ? 0 : cost - replacementCents;
  // The longer of the two sums fills the line.
  const scaleCents = Math.max(cost, replacementCents ?? 0);

  return (
    <Link className="card repeat" href={`/repeats?id=${chain.orderId}`} aria-current={isChosen || undefined} scroll={false}>
      <Photo src={chain.photo} alt={chain.itemName} width={380} height={230} />
      <div>
        <h2>{chain.itemName}</h2>
        <small>{chain.place}</small>
        <p className="repeat-sums"><span><strong>{dollars(cost)}</strong>on repairs</span><span><strong>{replacementCents === null ? "Not known" : dollars(replacementCents)}</strong>for a new one</span></p>
        <div className="bar" data-over={over > 0 || undefined} aria-hidden="true">
          {repairs.map((repair) => <i key={repair.orderId} style={{ width: `${((repair.isNewest && pendingCents ? pendingCents : repair.paidCents) / scaleCents) * 100}%` }} />)}
        </div>
        {replacementCents !== null && <p className={over > 0 ? "red" : "quiet"}>{over > 0 ? `${dollars(over)} more than a new one` : `${dollars(-over)} left before a new one is cheaper`}</p>}
      </div>
    </Link>
  );
}
