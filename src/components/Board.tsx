import Link from "next/link";
import { startBy, visitTime } from "@/lib/timing";
import type { Status } from "@/lib/progress";
import type { OrderRow } from "@/lib/views/manager";
import { Photo } from "./Photo";

/** What an open repair waits for, from left to right. The booked ones are the most, so they get two columns. */
const COLUMNS: { title: string; statuses: Status[]; isWide?: true }[] = [
  { title: "Needs a vendor", statuses: ["needs_vendor", "owner_declined"] },
  { title: "Waiting for an answer", statuses: ["waiting_vendor", "waiting_estimate", "waiting_owner"] },
  { title: "Visit booked", statuses: ["booked"], isWide: true },
  { title: "Work started", statuses: ["working"] },
];

/** Open work as cards with the photo of what broke. Inside a column the nearest deadline is on top. */
export function Board({ orders }: { orders: OrderRow[] }) {
  return (
    <div className="board">
      {COLUMNS.map(({ title, statuses, isWide }) => {
        const inColumn = orders.filter((order) => statuses.includes(order.status));
        return (
          <section key={title} className="board-column" data-wide={isWide} data-empty={inColumn.length === 0 || undefined}>
            <h2>{title} <span>{inColumn.length}</span></h2>
            <div>{inColumn.map((order) => <OrderCard key={order.id} order={order} />)}</div>
          </section>
        );
      })}
    </div>
  );
}

function OrderCard({ order }: { order: OrderRow }) {
  const isBad = !order.startedAt && (order.isLate || order.willBeLate);
  return (
    <Link className="order-card" href={`/orders/${order.id}`}>
      <Photo src={order.photo} width={230} height={118} />
      <b>{order.place}</b>
      <p>{order.summary}</p>
      <small className={isBad ? "red" : undefined}>{note(order)}</small>
    </Link>
  );
}

function note(order: OrderRow) {
  if (order.willBeLate) return `${visitTime(order)}, too late`;
  return (order.status === "booked" && !order.isLate && visitTime(order)) || startBy(order);
}
