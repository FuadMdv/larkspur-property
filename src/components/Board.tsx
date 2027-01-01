import { Hourglass, type LucideIcon, UserSearch } from "lucide-react";
import Link from "next/link";
import type { Status } from "@/lib/progress";
import { startBy } from "@/lib/timing";
import type { OrderRow } from "@/lib/views/manager";
import { Tile } from "./ui";
import { VisitWeek } from "./VisitWeek";

/** Repairs that have no visit yet, and what each of them waits for. */
const QUEUES: { title: string; icon: LucideIcon; statuses: Status[]; isMain?: true }[] = [
  { title: "No vendor", icon: UserSearch, statuses: ["needs_vendor", "owner_declined"], isMain: true },
  { title: "Waiting for an answer", icon: Hourglass, statuses: ["waiting_vendor", "waiting_estimate", "waiting_owner"] },
];

/** Open work: on the left what still needs a visit, the nearest deadline on top; on the right the visits of the week. */
export function Board({ orders }: { orders: OrderRow[] }) {
  const queues = QUEUES.map((queue) => ({ ...queue, own: orders.filter(({ status }) => queue.statuses.includes(status)) })).filter(({ own }) => own.length > 0);
  const visits = orders.filter(({ status }) => status === "booked" || status === "working");
  return (
    <div className="board" data-single={queues.length === 0 || visits.length === 0 || undefined}>
      {queues.length > 0 && (
        <div className="queues">
          {queues.map(({ title, icon, isMain, own }) => (
            <Tile key={title} icon={icon} title={title} isMain={isMain} side={<small>{own.length}</small>}>
              <ul>{own.map((order) => <li key={order.id}><QueueCard order={order} /></li>)}</ul>
            </Tile>
          ))}
        </div>
      )}
      {visits.length > 0 && <VisitWeek orders={visits} />}
    </div>
  );
}

const QueueCard = ({ order }: { order: OrderRow }) => (
  <Link className="order-card" href={`/orders/${order.id}`}>
    <b>{order.place}</b>
    <p>{order.summary}</p>
    <small className={order.isLate ? "red" : undefined}>{startBy(order)}</small>
  </Link>
);
