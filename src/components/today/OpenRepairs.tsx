import { ArrowUpRight, Building2 } from "lucide-react";
import Link from "next/link";
import { startBy } from "@/lib/timing";
import type { OrderRow } from "@/lib/views/manager";
import type { TradeShare } from "@/lib/views/today";

/** Everything open by the kind of work, and under it the repairs that have to begin before the day ends. */
export function OpenRepairs({ trades, due }: { trades: TradeShare[]; due: OrderRow[] }) {
  return (
    <section className="tile repairs">
      <header>
        <i className="tile-icon"><Building2 /></i>
        <h2>Open repairs</h2>
        <Link className="round" href="/orders" aria-label="All repairs" title="All repairs"><ArrowUpRight /></Link>
      </header>
      <ul className="trades">
        {trades.map(({ trade, name, count }) => <li key={name} style={{ flexGrow: count }}><Link href={trade ? `/orders?trade=${trade}` : "/orders"} aria-label={`${name}: ${count}`}><b>{count}</b></Link><small>{name}</small></li>)}
      </ul>
      <h3>Must start today</h3>
      <ul className="due">
        {due.map((order) => (
          <li key={order.id}>
            <Link href={`/orders/${order.id}`}>{order.place}</Link>
            <span>{order.summary}</span>
            <b className={order.isLate ? "red" : undefined}>{startBy(order).replace("Start by ", "")}</b>
          </li>
        ))}
      </ul>
    </section>
  );
}
