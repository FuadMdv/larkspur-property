import Link from "next/link";
import { RepairSteps } from "@/components/RepairSteps";
import { PageHead } from "@/components/ui";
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
      <RepairSteps chain={chosen} />
    </>
  );
}

/** One thing: what its repairs have cost so far against the price of a new one. */
function RepeatCard({ chain, isChosen }: { chain: ChainRow; isChosen: boolean }) {
  const { replacementCents } = chain;
  const cost = costOf(chain);
  const over = replacementCents === null ? 0 : cost - replacementCents;

  return (
    <Link className="card repeat" href={`/repeats?id=${chain.orderId}`} aria-current={isChosen || undefined} scroll={false}>
      <div>
        <h2>{chain.itemName}</h2>
        <small>{chain.place}</small>
        <p className="repeat-sum"><strong>{dollars(cost)}</strong>on repairs</p>
        {replacementCents !== null && <p className={over > 0 ? "red" : "quiet"}>{over > 0 ? `A new one costs ${dollars(over)} less` : `A new one costs ${dollars(-over)} more`}</p>}
      </div>
    </Link>
  );
}
