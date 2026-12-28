import { RepairSteps } from "@/components/RepairSteps";
import { Figure, Figures, PageHead } from "@/components/ui";
import { dollars } from "@/lib/money";
import { requirePage } from "@/lib/session";
import { listRepeats, type ChainRow } from "@/lib/views/control";

const costOf = ({ spentCents, pendingCents }: ChainRow) => spentCents + pendingCents;

const overPrice = (chain: ChainRow) => (chain.replacementCents === null ? 0 : costOf(chain) - chain.replacementCents);

function comparison(chain: ChainRow) {
  if (chain.replacementCents === null) return "on repairs";
  const over = overPrice(chain);
  return over > 0 ? `A new one costs ${dollars(over)} less` : `A new one costs ${dollars(-over)} more`;
}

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
      <Figures>
        {chains.map((chain) => (
          <Figure key={chain.orderId} href={`/repeats?id=${chain.orderId}`} isChosen={chain === chosen} title={`${chain.itemName}, ${chain.place}`} value={dollars(costOf(chain))} isUrgent={overPrice(chain) > 0}>{comparison(chain)}</Figure>
        ))}
      </Figures>
      <RepairSteps chain={chosen} />
    </>
  );
}
