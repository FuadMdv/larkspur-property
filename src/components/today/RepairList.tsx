import { CalendarClock } from "lucide-react";
import Link from "next/link";
import { TradeIcon } from "@/components/TradeIcon";
import { dayOf, formatDay, formatSpan, formatTime, hoursBetween, now } from "@/lib/clock";
import type { OrderRow } from "@/lib/views/manager";

const SHOWN = 5;

/** Repairs that still have to start, the nearest deadline first. */
export function RepairList({ orders }: { orders: OrderRow[] }) {
  const waiting = orders.filter((order) => !order.startedAt).slice(0, SHOWN);
  return (
    <section className="card repairs">
      <header className="card-head"><h2><CalendarClock />Next to start</h2><Link href="/orders">See all</Link></header>
      {waiting.length === 0 && <p className="quiet">Nothing waits to start.</p>}
      <ul>
        {waiting.map((order) => (
          <li key={order.id}>
            <Link href={`/orders/${order.id}`}>
              <TradeIcon trade={order.trade} />
              <span><b>{order.place}</b><small>{order.summary}</small></span>
              <span><span className={order.isLate ? "red" : undefined}>{timing(order)}</span><small>{order.vendorName ?? "No vendor yet"}</small></span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function timing({ dueAt, isLate }: OrderRow) {
  if (isLate) return `${formatSpan(hoursBetween(dueAt, now()))} late`;
  const day = dayOf(dueAt) === dayOf(now()) ? "" : `${formatDay(dayOf(dueAt)).slice(0, 3)}, `;
  return `By ${day}${formatTime(dueAt)}`;
}
