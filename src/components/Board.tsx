import { CalendarCheck, Hourglass, type LucideIcon, Play, UserSearch } from "lucide-react";
import Link from "next/link";
import { startBy, visitTime } from "@/lib/timing";
import type { Status } from "@/lib/progress";
import type { OrderRow } from "@/lib/views/manager";
import { Tile } from "./ui";

/** What an open repair waits for, from left to right. The booked ones are the most, so they get two columns. */
const COLUMNS: { title: string; icon: LucideIcon; statuses: Status[]; isWide?: true }[] = [
  { title: "No vendor", icon: UserSearch, statuses: ["needs_vendor", "owner_declined"] },
  { title: "Waiting", icon: Hourglass, statuses: ["waiting_vendor", "waiting_estimate", "waiting_owner"] },
  { title: "Visit booked", icon: CalendarCheck, statuses: ["booked"], isWide: true },
  { title: "Started", icon: Play, statuses: ["working"] },
];

/** Open work as cards with the photo of what broke. Inside a column the nearest deadline is on top. */
export function Board({ orders }: { orders: OrderRow[] }) {
  return (
    <div className="board">
      {COLUMNS.map(({ title, icon, statuses, isWide }) => {
        const inColumn = orders.filter((order) => statuses.includes(order.status));
        return (
          <div key={title} className="board-column" data-wide={isWide} data-empty={inColumn.length === 0 || undefined}>
            <Tile icon={icon} title={title} isMain={statuses.includes("needs_vendor") && inColumn.length > 0} side={<small>{inColumn.length}</small>}>
              <ul>{inColumn.map((order) => <li key={order.id}><OrderCard order={order} /></li>)}</ul>
            </Tile>
          </div>
        );
      })}
    </div>
  );
}

function OrderCard({ order }: { order: OrderRow }) {
  const isBad = !order.startedAt && (order.isLate || order.willBeLate);
  return (
    <Link className="order-card" href={`/orders/${order.id}`}>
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
