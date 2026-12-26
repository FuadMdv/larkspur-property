import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Photo } from "@/components/Photo";
import { SpendBar } from "@/components/SpendBar";
import { PageHead } from "@/components/ui";
import { dollars } from "@/lib/money";
import { buildingPhoto } from "@/lib/photos";
import { requirePage } from "@/lib/session";
import { listOrders, type OrderRow } from "@/lib/views/manager";
import { listOwners, type BuildingSpend, type OwnerRow } from "@/lib/views/owner";

/** Answers: whose building runs out of its December budget, and who owes us an answer? */
export default async function OwnersPage() {
  await requirePage("manager", "/owners");
  const [owners, orders] = await Promise.all([listOwners(), listOrders()]);
  const waiting = orders.filter((o) => o.status === "waiting_owner");

  return (
    <>
      <PageHead title="Owners" note="What each building has spent of its December budget." />
      <div className="owners">
        {owners.map((owner) => <OwnerGroup key={owner.id} owner={owner} question={waiting.find((o) => owner.buildings.some((b) => b.id === o.buildingId))} />)}
      </div>
    </>
  );
}

function OwnerGroup({ owner, question }: { owner: OwnerRow; question?: OrderRow }) {
  return (
    <section className="card owner">
      <header>
        <h2>{owner.name}</h2>
        <p className="owner-sum"><strong>{dollars(owner.spentCents)}</strong>of {dollars(owner.budgetCents)}</p>
        {question && <Link href={`/orders/${question.id}`}>{owner.contact} has to answer about {dollars(question.estimateCents ?? 0)}<ArrowRight /></Link>}
      </header>
      <ul>{owner.buildings.map((building) => <li key={building.id}><BuildingTile building={building} /></li>)}</ul>
    </section>
  );
}

function BuildingTile({ building }: { building: BuildingSpend }) {
  const { id, name, spentCents, budgetCents } = building;
  const over = spentCents - budgetCents;
  return (
    <Link className="owner-building" href={`/orders?show=done&building=${id}`}>
      <Photo src={buildingPhoto(id)} width={210} height={92} />
      <b>{name}</b>
      <SpendBar building={building} />
      <small className={over > 0 ? "red" : undefined}>{over > 0 ? `${dollars(over)} over ${dollars(budgetCents)}` : `${dollars(spentCents)} of ${dollars(budgetCents)}`}</small>
    </Link>
  );
}
