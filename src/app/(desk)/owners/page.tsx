import { CircleAlert, Hourglass } from "lucide-react";
import Link from "next/link";
import { SpendBar } from "@/components/SpendBar";
import { PageHead } from "@/components/ui";
import { formatWhen } from "@/lib/clock";
import { dollars } from "@/lib/money";
import { requirePage } from "@/lib/session";
import { listOrders } from "@/lib/views/manager";
import { listOwners, type OwnerRow } from "@/lib/views/owner";

/** Answers: whose building runs out of its December budget, and who owes us an answer? */
export default async function OwnersPage() {
  await requirePage("manager", "/owners");
  const [owners, orders] = await Promise.all([listOwners(), listOrders()]);
  const over = owners.flatMap((o) => o.buildings).filter((b) => b.spentCents > b.budgetCents);
  const waiting = orders.filter((o) => o.status === "waiting_owner");
  const ownerOf = (buildingId: string) => owners.find((o) => o.buildings.some((b) => b.id === buildingId))!;

  return (
    <>
      <PageHead title="December spend against budgets" />
      <section className="card owners">
        {owners.map((owner) => <OwnerGroup key={owner.id} owner={owner} />)}
      </section>
      <div className="owner-notes">
        <section className="card">
          <h2><Hourglass />Waiting for a yes</h2>
          {waiting.length === 0 && <p className="quiet">No owner owes an answer.</p>}
          <ul>{waiting.map((o) => <li key={o.id}><Link href={`/orders/${o.id}`}>{ownerOf(o.buildingId).contact}</Link><b>{dollars(o.estimateCents ?? 0)}</b><small>{o.place}. Work should start by {formatWhen(o.dueAt)}</small></li>)}</ul>
        </section>
        <section className="card">
          <h2><CircleAlert />Over the budget</h2>
          {over.length === 0 && <p className="quiet">Every building is within its budget.</p>}
          <ul>{over.map((b) => <li key={b.id}><Link href={`/orders?show=done&building=${b.id}`}>{b.name}</Link><b className="red">{dollars(b.spentCents - b.budgetCents)}</b><small>{ownerOf(b.id).name}. The budget is {dollars(b.budgetCents)}</small></li>)}</ul>
        </section>
      </div>
    </>
  );
}

function OwnerGroup({ owner }: { owner: OwnerRow }) {
  return (
    <section className="owner">
      <header><h2>{owner.name}</h2><p>{dollars(owner.spentCents)} <span className="quiet">of {dollars(owner.budgetCents)}</span></p></header>
      <ul>
        {owner.buildings.map((building) => (
          <li key={building.id}>
            <Link href={`/orders?show=done&building=${building.id}`}>{building.name}</Link>
            <SpendBar building={building} />
            <span className={building.spentCents > building.budgetCents ? "num red" : "num"}>{dollars(building.spentCents)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
