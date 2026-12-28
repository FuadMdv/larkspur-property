import { CalendarDays, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { Facts, Figure, Figures, PageHead, Tile } from "@/components/ui";
import { addDays, dayOf, daysBetween, formatDate, formatLongDay, now, weekday } from "@/lib/clock";
import { requirePage } from "@/lib/session";
import { listWarranties, type WarrantyRow } from "@/lib/views/control";

const DAYS_AHEAD = 30;
const WEEK = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const keyOf = ({ orderId, place, itemName, covers }: WarrantyRow) => [orderId ?? place, itemName, covers].join("-").toLowerCase().replaceAll(" ", "-");

/** Answers: what has to be looked at before someone stops fixing it for free? */
export default async function WarrantiesPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams;
  await requirePage("manager", "/warranties", { id });
  const { live, endingSoon } = await listWarranties(DAYS_AHEAD);
  const chosen = endingSoon.find((w) => keyOf(w) === id) ?? endingSoon[0];

  const endsThisMonth = endingSoon.filter((w) => w.until.slice(0, 7) === dayOf(now()).slice(0, 7)).length;

  return (
    <>
      <PageHead title={`${endingSoon.length} warranties end in ${DAYS_AHEAD} days`} note="After the last day a repair is no longer free." />
      <Figures>
        <Figure title="Running" value={live}>labor and parts</Figure>
        <Figure title="End this month" value={endsThisMonth}>of {endingSoon.length} in {DAYS_AHEAD} days</Figure>
        {endingSoon[0] && <Figure title="The next one" value={formatDate(endingSoon[0].until)} isUrgent={endingSoon[0].daysLeft < 7}>{endingSoon[0].daysLeft} days left</Figure>}
      </Figures>
      {chosen && (
        <div className="tiles warranties">
          <Calendar warranties={endingSoon} chosen={chosen} />
          <WarrantyCard warranty={chosen} />
        </div>
      )}
    </>
  );
}

/** Whole weeks, Sunday first, from this one to the last day we look at. */
function Calendar({ warranties, chosen }: { warranties: WarrantyRow[]; chosen: WarrantyRow }) {
  const today = dayOf(now());
  const last = addDays(today, DAYS_AHEAD);
  const first = addDays(today, -weekday(today));
  const days = Array.from({ length: Math.ceil((daysBetween(first, last) + 1) / 7) * 7 }, (_, n) => addDays(first, n));
  return (
    <Tile icon={CalendarDays} title="Last days" className="calendar">
      <div className="calendar-week" aria-hidden="true">{WEEK.map((name) => <span key={name}>{name}</span>)}</div>
      <ol>
        {days.map((day, n) => {
          const ending = warranties.filter((w) => w.until === day);
          return (
            <li key={day} data-outside={day < today || day > last || undefined} data-today={day === today || undefined} data-empty={ending.length === 0 || undefined}>
              <time dateTime={day}>{day === today ? "Today" : n === 0 || day.endsWith("-01") || ending.length > 0 ? formatDate(day).replace(/, \d+/, "") : Number(day.slice(8))}</time>
              {ending.map((w) => (
                <Link key={keyOf(w)} href={`/warranties?id=${keyOf(w)}`} aria-current={w === chosen || undefined} aria-label={`${w.itemName}, ${w.place}, ${w.covers}`} scroll={false}><b>{w.itemName}{w.covers === "parts" && ", parts"}</b></Link>
              ))}
            </li>
          );
        })}
      </ol>
    </Tile>
  );
}

function WarrantyCard({ warranty: w }: { warranty: WarrantyRow }) {
  const used = 1 - w.daysLeft / daysBetween(w.from, w.until);
  return (
    <Tile icon={ShieldCheck} title={`${w.itemName}, ${w.place}`} isMain className="warranty">
      <p><strong>{w.daysLeft === 0 ? "Today" : w.daysLeft}</strong>{w.daysLeft === 0 ? "is the last day" : `${w.daysLeft === 1 ? "day" : "days"} left`}</p>
      <div className="bar" aria-hidden="true"><i style={{ width: `${used * 100}%` }} /></div>
      <Facts facts={[
        ["Covers", w.covers === "labor" ? "Labor" : "Parts"],
        ["Paid by", w.byName],
        [w.source === "maker" ? "Model" : "Repair", w.what],
        ["From", formatDate(w.from)],
        ["Last day", formatLongDay(w.until)],
      ]} />
      {w.orderId && <Link className="button" href={`/orders/${w.orderId}`}>Open the {w.source === "maker" ? "installation" : "repair"}</Link>}
    </Tile>
  );
}
