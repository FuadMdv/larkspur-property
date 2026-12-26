import { dayOf, formatDay, formatSpan, formatTime, formatWindow, hoursBetween, now } from "./clock";
import type { OrderRow } from "./views/manager";

/** When a repair has to start, in as few words as a card has room for. */
export function startBy({ dueAt, startedAt, isLate }: OrderRow) {
  if (startedAt) return `Started ${formatTime(startedAt)}`;
  if (isLate) return `${formatSpan(hoursBetween(dueAt, now()))} late`;
  const day = dayOf(dueAt) === dayOf(now()) ? "" : `${formatDay(dayOf(dueAt)).slice(0, 3)}, `;
  return `Start by ${day}${formatTime(dueAt)}`;
}

/** "Wed, 8 AM to 10 AM": the week is clear without the date. */
export const visitTime = ({ visit }: OrderRow) => visit && formatWindow(visit.from, visit.to).replace(/, \w+ \d+/, "").replace(/^\w/, (first) => first.toUpperCase());
