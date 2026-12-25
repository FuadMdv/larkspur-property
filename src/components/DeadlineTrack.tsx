import { dayOf, formatDay, formatSpan, formatTime, hoursBetween, now } from "@/lib/clock";
import type { WorkOrder } from "@/lib/types";

const short = (instant: string) => (dayOf(instant) === dayOf(now()) ? formatTime(instant) : `${formatDay(dayOf(instant))}, ${formatTime(instant)}`);

/** One order's time as one line, from the report to the deadline or the last thing that happened. */
export function DeadlineTrack({ order }: { order: WorkOrder }) {
  const { reportedAt, dueAt, startedAt, visit } = order;
  // The clock stops when work starts.
  const moment = startedAt ?? now();
  const isLate = moment > dueAt;
  const end = [dueAt, moment, startedAt ? "" : (visit?.to ?? "")].sort().at(-1)!;
  const whole = hoursBetween(reportedAt, end);
  const at = (instant: string) => hoursBetween(reportedAt, instant) / whole;
  const [nowAt, dueAtShare] = [at(moment), at(dueAt)];

  const isVisitShown = visit && !startedAt;

  const part = (from: number, to: number) => ({ left: `${from * 100}%`, width: `${(to - from) * 100}%` });
  const span = formatSpan(hoursBetween(moment, dueAt));
  const [figure, words] = startedAt ? [formatSpan(hoursBetween(reportedAt, startedAt)), "from the report to the start"] : [span, isLate ? "past the deadline" : "left to start work"];

  return (
    <figure className="track">
      <figcaption><strong className={isLate ? "red" : undefined}>{figure}</strong>{words}</figcaption>
      <div className="track-names">
        <span style={{ left: `${nowAt * 100}%` }} data-align={edge(nowAt)}>{startedAt ? `Started ${short(startedAt)}` : `Now ${formatTime(moment)}`}</span>
        {isVisitShown && Math.abs(at(visit.from) - nowAt) > 0.14 && <span style={{ left: `${at(visit.from) * 100}%` }} data-align={edge(at(visit.from))}>Visit {short(visit.from)}</span>}
      </div>
      <div className="track-line" aria-hidden="true">
        <i style={part(0, Math.min(nowAt, dueAtShare))} />
        {isLate && <i data-state="late" style={part(dueAtShare, nowAt)} />}
        {isVisitShown && <i data-state="visit" style={part(Math.max(at(visit.from), nowAt), Math.max(at(visit.to), nowAt))} />}
      </div>
      <div className="track-names">
        <span data-align="start" style={{ left: 0 }}>Reported {short(reportedAt)}</span>
        <span style={{ left: `${dueAtShare * 100}%` }} data-align={edge(dueAtShare)}>Start by {short(dueAt)}</span>
      </div>
    </figure>
  );
}

/** Names near an end of the row grow inward. */
const edge = (share: number) => (share < 0.12 ? "start" : share > 0.8 ? "end" : undefined);
