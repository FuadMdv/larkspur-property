import { ArrowRight, CircleCheck } from "lucide-react";
import Link from "next/link";
import { Photo } from "@/components/Photo";
import { startBy } from "@/lib/timing";
import type { OrderRow } from "@/lib/views/manager";
import type { HomeBuilding } from "@/lib/views/today";

/** The large photo takes four places of nine, so five more buildings fit around it. */
const AROUND = 5;

/** The buildings with something broken. The one that runs out of time first is large. */
export function Buildings({ buildings }: { buildings: HomeBuilding[] }) {
  const [first, ...rest] = buildings;
  const broken = rest.filter(({ orders }) => orders.length > 0);
  return (
    <div className="buildings">
      <section className="building">
        <Photo className="building-photo" src={first.photo} alt={first.name} width={620} height={560} isFirst />
        <div className="building-work">
          <header><h2>{first.name}</h2><p>{first.district}, {first.apartments} apartments</p></header>
          {first.orders.map((order) => <Repair key={order.id} order={order} />)}
          {first.orders.length === 0 && <p className="building-quiet"><CircleCheck />Nothing is broken in any building</p>}
        </div>
      </section>
      {broken.slice(0, AROUND).map((building) => <Tile key={building.id} building={building} />)}
      {broken.length > AROUND && <Link className="buildings-more" href="/orders">{broken.length - AROUND} more buildings have repairs <ArrowRight /></Link>}
    </div>
  );
}

/** A smaller building opens the repair that has to start first. */
function Tile({ building: { name, photo, orders } }: { building: HomeBuilding }) {
  const [order] = orders;
  return (
    <Link className="tile" href={`/orders/${order.id}`}>
      <Photo src={photo} width={300} height={190} />
      <b>{name}</b>
      <span>{order.summary}</span>
      <small className={isOverdue(order) ? "red" : undefined}>{startBy(order)}{orders.length > 1 && `, ${orders.length} repairs`}</small>
    </Link>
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
