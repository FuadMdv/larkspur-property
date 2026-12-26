"use client";

import { Building2, ChevronDown } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { dollars } from "@/lib/money";
import { startBy } from "@/lib/timing";
import type { MonthTotal } from "@/lib/types";
import type { OrderRow } from "@/lib/views/manager";
import type { HomeBuilding } from "@/lib/views/today";

const ROWS = 9;

/** Every building on one line: what its repairs cost this month, and the repair that has to start first. */
export function Buildings({ buildings, month }: { buildings: HomeBuilding[]; month: MonthTotal }) {
  const [isOpen, setOpen] = useState(false);
  const shown = isOpen ? buildings : buildings.slice(0, ROWS);
  const most = Math.max(1, ...shown.map(({ billedCents }) => billedCents));

  return (
    <section className="card buildings">
      <header className="card-head">
        <h2><Building2 />Buildings</h2>
        <ul><li><i />Pay</li><li><i data-held />Held back</li></ul>
      </header>
      <p className="buildings-total"><strong>{dollars(month.billedCents)}</strong> billed this month, <b>{dollars(month.heldCents)}</b> held back</p>
      <ul className="building-list">
        {shown.map((building) => <Row key={building.id} building={building} most={most} />)}
      </ul>
      {shown.length < buildings.length && <button className="buildings-more" onClick={() => setOpen(true)}>Show all {buildings.length} buildings <ChevronDown /></button>}
    </section>
  );
}

function Row({ building: { id, name, district, orders, billedCents, heldCents }, most }: { building: HomeBuilding; most: number }) {
  const [next] = orders;
  return (
    <li>
      <Link href={next ? `/orders/${next.id}` : `/orders?building=${id}&show=done`}>
        <span className="building-name"><b>{name}</b><small>{district}</small></span>
        <span className="building-bills">
          <span className="building-bar" style={{ width: `${(billedCents / most) * 100}%` }}>
            <i style={{ flexGrow: billedCents - heldCents }} />
            {heldCents > 0 && <i data-held style={{ flexGrow: heldCents }} />}
          </span>
          <span>{billedCents ? dollars(billedCents) : "No bills"}</span>
        </span>
        <span className="building-next">
          <b>{next?.summary ?? "Nothing broken"}</b>
          {next && <small className={isOverdue(next) ? "red" : undefined}>{startBy(next)}{orders.length > 1 && `, ${orders.length} repairs`}</small>}
        </span>
      </Link>
    </li>
  );
}

const isOverdue = (order: OrderRow) => order.isLate && !order.startedAt;
