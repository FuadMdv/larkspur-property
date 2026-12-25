import Link from "next/link";
import { TradeIcon } from "./TradeIcon";
import { addDays, clockTime, dayOf, daysBetween, formatDay, formatSpan, formatTime, formatWindow, hoursBetween, now } from "@/lib/clock";
import { URGENCY_NAME } from "@/lib/triage";
import type { VisitWindow } from "@/lib/types";
import type { OrderRow } from "@/lib/views/manager";

// Today is drawn wide enough to read hours; the next four days share the rest. Nights are left out.
const FIRST_HOUR = 6;
const LAST_HOUR = 20;
const TODAY_WIDTH = 56;
const NEXT_DAYS = [1, 2, 3, 4];
const DAY_WIDTH = (100 - TODAY_WIDTH) / NEXT_DAYS.length;
// Noon is left out: the time now stands there.
const HOUR_MARKS = [14, 18];

const today = dayOf(now());
const partOfDay = (hour: number) => Math.min(1, Math.max(0, (hour - FIRST_HOUR) / (LAST_HOUR - FIRST_HOUR)));
const dayStart = (offset: number) => (offset === 0 ? 0 : TODAY_WIDTH + (offset - 1) * DAY_WIDTH);

/** Place of a moment on the scale, in percent. What lies outside stays at the edge. */
function positionOf(instant: string) {
  const offset = daysBetween(today, dayOf(instant));
  if (offset < 0) return 0;
  if (offset > NEXT_DAYS.length) return 100;
  const [hours, minutes] = clockTime(instant).split(":").map(Number);
  return dayStart(offset) + partOfDay(hours + minutes / 60) * (offset === 0 ? TODAY_WIDTH : DAY_WIDTH);
}

const span = (from: number, to: number) => ({ left: `${from}%`, width: `${to - from}%` });
const nowAt = positionOf(now());

/** Open work against the clock: how much time each job was given, when the visit is, what is already late. */
export function Queue({ orders }: { orders: OrderRow[] }) {
  return (
    <section className="card queue">
      <div className="queue-scale" aria-hidden="true">
        <span>Apartment</span>
        <div className="queue-track">
          {HOUR_MARKS.map((hour) => <span key={hour} style={{ left: `${partOfDay(hour) * TODAY_WIDTH}%` }}>{hour - 12} PM</span>)}
          <b style={{ left: `${nowAt}%` }}>{formatTime(now())}</b>
          {NEXT_DAYS.map((day) => <span key={day} className="queue-day" style={{ left: `${dayStart(day)}%` }}>{formatDay(addDays(today, day)).replace(/, \w+/, "")}</span>)}
        </div>
        <span>Status</span>
      </div>
      {orders.map((order) => <QueueRow key={order.id} order={order} />)}
    </section>
  );
}

function QueueRow({ order }: { order: OrderRow }) {
  const due = positionOf(order.dueAt);
  const isStarted = !!order.startedAt;
  return (
    <Link className="queue-row" href={`/orders/${order.id}`}>
      <span className="with-trade">
        <TradeIcon trade={order.trade} />
        <span className="queue-what"><b>{order.place}</b><small>{URGENCY_NAME[order.urgency]}. {order.summary}</small></span>
      </span>
      <span className="queue-track" aria-hidden="true">
        {NEXT_DAYS.map((day) => <i key={day} className="queue-edge" style={{ left: `${dayStart(day)}%` }} />)}
        <i className="queue-now" style={{ left: `${nowAt}%` }} />
        <i className="queue-allowed" style={span(positionOf(order.reportedAt), due)} />
        {order.isLate && !isStarted && <i className="queue-late" style={span(due, nowAt)} />}
        {order.visit && !isStarted && <i className="queue-visit" data-late={order.isLate || order.willBeLate || undefined} style={span(positionOf(order.visit.from), positionOf(order.visit.to))} />}
        {order.startedAt && <i className="queue-visit" style={span(positionOf(order.startedAt), nowAt)} />}
        <i className="queue-due" style={{ left: `${due}%` }} />
        <span className={order.isLate ? "queue-due-time red" : "queue-due-time"} data-flip={due > 88 || undefined} style={{ left: `${due}%` }}>
          {dayOf(order.dueAt) < today ? `${formatDay(dayOf(order.dueAt)).slice(0, 3)} ${formatTime(order.dueAt)}` : formatTime(order.dueAt)}
        </span>
      </span>
      <span className="queue-status">
        {order.needsYou ? <b>{order.statusName}</b> : <span>{order.statusName}</span>}
        <small className={order.isLate || order.willBeLate ? "red" : undefined}>{timing(order)}</small>
      </span>
    </Link>
  );
}

/** "Wed, 8 AM to 10 AM": the scale already shows the date. */
const shortWindow = ({ from, to }: VisitWindow) => formatWindow(from, to).replace(/, \w+ \d+/, "").replace(/^\w/, (c) => c.toUpperCase());

function timing(order: OrderRow) {
  if (order.startedAt) return `Since ${formatTime(order.startedAt)}`;
  if (order.isLate) return `Late by ${formatSpan(hoursBetween(order.dueAt, now()))}`;
  if (order.willBeLate) return "Visit after the deadline";
  if (order.visit && order.status === "booked") return shortWindow(order.visit);
  return `${formatSpan(hoursBetween(now(), order.dueAt))} left`;
}
