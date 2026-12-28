import { ListChecks } from "lucide-react";
import Link from "next/link";
import { dayOf, formatDate, formatSpan, hoursBetween } from "@/lib/clock";
import { dollars } from "@/lib/money";
import type { OrderRow } from "@/lib/views/manager";
import { Tile } from "./ui";

/** The scale runs to twice the time a job was given. The deadline is always in the middle, whatever the urgency. */
const SCALE = 2;

export function FinishedWork({ orders }: { orders: OrderRow[] }) {
  return (
    <Tile icon={ListChecks} title="How much of its time each job took">
      <table className="table finished">
        <thead><tr><th>Apartment</th><th className="wide-only">Done by</th><th className="time-used"><span>Reported</span><span>Deadline</span></th><th className="num">Started after</th><th className="num wide-only">Agreed</th></tr></thead>
        <tbody>{orders.map((order) => <FinishedRow key={order.id} order={order} />)}</tbody>
      </table>
    </Tile>
  );
}

function FinishedRow({ order }: { order: OrderRow }) {
  const { startedAt, reportedAt, dueAt, isLate } = order;
  const share = startedAt ? hoursBetween(reportedAt, startedAt) / hoursBetween(reportedAt, dueAt) / SCALE : 0;
  return (
    <tr>
      <td><Link href={`/orders/${order.id}`}>{order.place}</Link><small>{order.summary}, {formatDate(dayOf(startedAt ?? reportedAt))}</small></td>
      <td className="wide-only">{order.vendorName ?? "Nobody"}</td>
      <td className="time-used">
        <div aria-hidden="true">
          <i style={{ width: `${Math.min(share, 1 / SCALE) * 100}%` }} />
          {isLate && <i data-late style={{ left: `${100 / SCALE}%`, width: `${(Math.min(share, 1) - 1 / SCALE) * 100}%` }} />}
        </div>
      </td>
      <td className={isLate ? "num red" : "num"}>{startedAt ? formatSpan(hoursBetween(reportedAt, startedAt)) : "No work"}</td>
      <td className="num wide-only">{order.estimateCents === null ? "In-house" : dollars(order.estimateCents)}</td>
    </tr>
  );
}
