import { ArrowRight, Landmark } from "lucide-react";
import Link from "next/link";
import { Figure, Figures, PageHead, Tile } from "@/components/ui";
import { dollars } from "@/lib/money";
import { requirePage } from "@/lib/session";
import { listOrders, type OrderRow } from "@/lib/views/manager";
import { listOwners, type BuildingSpend, type OwnerRow } from "@/lib/views/owner";

/** Answers: whose building runs out of its December budget, and who owes us an answer? */
export default async function OwnersPage() {
  await requirePage("manager", "/owners");
  const [owners, orders] = await Promise.all([listOwners(), listOrders()]);
  const waiting = orders.filter((o) => o.status === "waiting_owner");

  const buildings = owners.flatMap((owner) => owner.buildings);
  const sum = (field: "spentCents" | "budgetCents") => buildings.reduce((total, building) => total + building[field], 0);
  const over = buildings.filter((building) => building.spentCents > building.budgetCents);

  return (
    <>
      <PageHead title={over.length === 1 ? `${over[0].name} is over its budget` : over.length ? `${over.length} buildings are over budget` : "Every building is within its budget"} note="Repairs in December, by owner." />
      <Figures>
        <Figure title="Spent in December" value={dollars(sum("spentCents"))}>{Math.round((sum("spentCents") / sum("budgetCents")) * 100)}% of {dollars(sum("budgetCents"))}</Figure>
        <Figure title="Over the budget" value={over.length} isUrgent={over.length > 0}>of {buildings.length} buildings</Figure>
        <Figure title="Waiting for an owner" value={waiting.length}>{dollars(waiting.reduce((total, order) => total + (order.estimateCents ?? 0), 0))} asked</Figure>
      </Figures>
      <div className="tiles owners">
        {owners.map((owner) => <OwnerTile key={owner.id} owner={owner} question={waiting.find((o) => owner.buildings.some((b) => b.id === o.buildingId))} />)}
      </div>
    </>
  );
}

function OwnerTile({ owner, question }: { owner: OwnerRow; question?: OrderRow }) {
  return (
    <Tile icon={Landmark} title={owner.name} isMain={Boolean(question)} side={<small>{dollars(owner.spentCents)} of {dollars(owner.budgetCents)}</small>}>
      <ul className="budgets">{owner.buildings.map((building) => <li key={building.id}><BudgetBar building={building} /></li>)}</ul>
      {question && <Link className="owner-ask" href={`/orders/${question.id}`}>{owner.contact} has to answer about {dollars(question.estimateCents ?? 0)}<ArrowRight /></Link>}
    </Tile>
  );
}

/** The row is the whole budget, the fill is what is spent. */
function BudgetBar({ building: { id, name, spentCents, budgetCents } }: { building: BuildingSpend }) {
  const isOver = spentCents > budgetCents;
  return (
    <Link href={`/orders?show=done&building=${id}`} data-over={isOver || undefined}>
      <i style={{ width: `${Math.min(1, spentCents / budgetCents) * 100}%` }} />
      <span>{name}</span>
      <b>{isOver ? `${dollars(spentCents - budgetCents)} over ${dollars(budgetCents)}` : `${dollars(spentCents)} of ${dollars(budgetCents)}`}</b>
    </Link>
  );
}
