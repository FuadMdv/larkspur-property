"use client";

import { CircleCheck } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { cropPhoto, Photo } from "@/components/Photo";
import { startBy } from "@/lib/timing";
import type { OrderRow } from "@/lib/views/manager";
import type { HomeBuilding } from "@/lib/views/today";

const TILE = [160, 90] as const;

/** One building large with its open repairs, all of them small below. */
export function Buildings({ buildings }: { buildings: HomeBuilding[] }) {
  const [chosenId, setChosenId] = useState(buildings[0].id);
  const chosen = buildings.find((b) => b.id === chosenId)!;
  return (
    <>
      {/* The small photo is already here, it stands in until the large one comes. */}
      <section className="building" aria-live="polite" style={{ backgroundImage: `url("${cropPhoto(chosen.photo, ...TILE)}")` }}>
        {/* The key mounts a new photo for each building, so it fades in. */}
        <Photo key={chosen.id} className="building-photo" src={chosen.photo} alt={chosen.name} width={760} height={500} isFirst />
        <div className="building-work">
          <header><h2>{chosen.name}</h2><p>{chosen.district}, {chosen.apartments} apartments</p></header>
          {chosen.orders.map((order) => <Repair key={order.id} order={order} />)}
          {chosen.orders.length === 0 && <p className="building-quiet"><CircleCheck />Nothing is broken here</p>}
        </div>
      </section>
      <ul className="tiles">
        {buildings.map((building) => {
          const { id, name, photo, orders } = building;
          return (
            <li key={id}>
              <button className="tile" aria-pressed={id === chosenId} onClick={() => setChosenId(id)}>
                <Photo src={photo} width={TILE[0]} height={TILE[1]} />
                <b>{name}</b>
                <small className={orders.some(isOverdue) ? "red" : undefined}>{repairsIn(orders)}</small>
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function Repair({ order }: { order: OrderRow }) {
  return (
    <Link className="building-repair" href={`/orders/${order.id}`}>
      <Photo src={order.photo} width={64} height={64} />
      <span><b>{order.summary}</b><small>{order.place}, {order.vendorName ?? "no vendor yet"}</small></span>
      <strong className={isOverdue(order) ? "red" : undefined}>{startBy(order)}</strong>
    </Link>
  );
}

const isOverdue = (order: OrderRow) => order.isLate && !order.startedAt;

function repairsIn(orders: OrderRow[]) {
  const late = orders.find(isOverdue);
  if (late) return startBy(late);
  return orders.length ? `${orders.length} open` : "All working";
}
