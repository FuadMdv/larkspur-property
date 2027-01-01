import { CalendarDays } from "lucide-react";
import Link from "next/link";
import type { CSSProperties } from "react";
import { addDays, addHours, clockTime, dayOf, formatDay, formatTime, now, weekday } from "@/lib/clock";
import { startBy, visitTime } from "@/lib/timing";
import type { OrderRow } from "@/lib/views/manager";
import { Tile } from "./ui";

const DAYS_SHOWN = 5;
/** The hours that are always there. An earlier or later visit makes the day longer. */
const USUAL_DAY = { from: 8, to: 17 };
const SUNDAY = 0;

type Visit = { order: OrderRow; day: string; from: number; to: number; /** Which half of the day's column, when visits overlap. */ lane: number; lanes: number };

const hourOf = (instant: string) => {
  const [hour, minute] = clockTime(instant).split(":").map(Number);
  return hour + minute / 60;
};

/** Today and the next working days. Nobody comes on a Sunday, unless a visit is booked for it. */
function shownDays(visits: Visit[]) {
  const today = dayOf(now());
  const days: string[] = [];
  for (let day = today; days.length < DAYS_SHOWN; day = addDays(day, 1)) {
    if (day === today || weekday(day) !== SUNDAY || visits.some((visit) => visit.day === day)) days.push(day);
  }
  return days;
}

/** Started work stands where it began, a booked visit in its own hours. */
function visitOf(order: OrderRow): Visit[] {
  const from = order.startedAt ?? order.visit?.from;
  if (!from) return [];
  const planned = order.visit?.to;
  const to = planned && planned > from ? planned : addHours(from, 1);
  const end = dayOf(to) === dayOf(from) ? hourOf(to) : 24;
  // A card needs the height of an hour for its two lines.
  return [{ order, day: dayOf(from), from: hourOf(from), to: Math.max(end, hourOf(from) + 1), lane: 0, lanes: 1 }];
}

/** Visits at the same time stand side by side. */
function sideBySide(visits: Visit[]): Visit[] {
  const ends: number[] = [];
  const placed = visits.toSorted((a, b) => a.from - b.from).map((visit) => {
    const free = ends.findIndex((end) => end <= visit.from);
    const lane = free === -1 ? ends.length : free;
    ends[lane] = visit.to;
    return { ...visit, lane };
  });
  return placed.map((visit) => {
    const isAlone = placed.every((other) => other === visit || other.to <= visit.from || other.from >= visit.to);
    return isAlone ? { ...visit, lane: 0 } : { ...visit, lanes: ends.length };
  });
}

const hourName = (hour: number) => `${hour % 12 || 12} ${hour < 12 ? "AM" : "PM"}`;

/** Who comes when, for today and the next days. What lies outside of them is written below. */
export function VisitWeek({ orders }: { orders: OrderRow[] }) {
  const visits = orders.flatMap(visitOf);
  const days = shownDays(visits);
  const inWeek = visits.filter(({ day }) => days.includes(day));
  const others = orders.filter((order) => !inWeek.some((visit) => visit.order === order));
  const first = Math.floor(Math.min(USUAL_DAY.from, ...inWeek.map(({ from }) => from)));
  const last = Math.ceil(Math.max(USUAL_DAY.to, ...inWeek.map(({ to }) => to)));
  const hours = Array.from({ length: last - first }, (_, i) => first + i);
  const time = hourOf(now());

  return (
    <Tile icon={CalendarDays} title="Visits" side={<small>{orders.length} booked or started</small>}>
      <div className="week" style={{ "--hours": hours.length } as CSSProperties}>
        <div className="week-hours" aria-hidden="true">{hours.map((hour) => <span key={hour}>{hourName(hour)}</span>)}</div>
        {days.map((day, i) => {
          const own = sideBySide(inWeek.filter((visit) => visit.day === day));
          return (
            <section key={day} className="week-day" data-today={i === 0 || undefined} data-empty={own.length === 0 || undefined}>
              <h3>{i === 0 ? "Today" : formatDay(day)}</h3>
              <ul>
                {own.map((visit) => <li key={visit.order.id} style={{ "--from": visit.from - first, "--length": visit.to - visit.from, "--lane": visit.lane, "--lanes": visit.lanes } as CSSProperties}><VisitCard order={visit.order} /></li>)}
                {i === 0 && time > first && time < last && <li className="week-now" style={{ "--from": time - first } as CSSProperties} aria-hidden="true" />}
              </ul>
            </section>
          );
        })}
      </div>
      {others.length > 0 && <ul className="week-others">{others.map((order) => <li key={order.id}><Link href={`/orders/${order.id}`}><b>{order.place}</b> {visitTime(order) ?? startBy(order)}</Link></li>)}</ul>}
    </Tile>
  );
}

function VisitCard({ order }: { order: OrderRow }) {
  const warning = order.startedAt ? null : order.isLate ? startBy(order) : order.willBeLate ? "Too late" : null;
  return (
    <Link className="visit" href={`/orders/${order.id}`} title={order.summary} data-started={order.startedAt ? true : undefined}>
      <b>{order.place}</b>
      <span>{order.vendorName}</span>
      <time>{order.startedAt ? `Since ${formatTime(order.startedAt)}` : visitTime(order)}</time>
      {warning && <small className="red">{warning}</small>}
    </Link>
  );
}
