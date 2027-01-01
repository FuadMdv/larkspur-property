import { hasRealClock } from "@/company/clock";

// In the demo "today" is fixed, so the sample data always tells the same story. Everything is shown in Denver time.
export const ZONE = "America/Denver";

// Building a formatter costs far more than using it, and one page formats thousands of dates. So each is built once.
const DAY = new Intl.DateTimeFormat("en-CA", { timeZone: ZONE });
const CLOCK = new Intl.DateTimeFormat("en-GB", { timeZone: ZONE, hour: "2-digit", minute: "2-digit" });
const TIME = new Intl.DateTimeFormat("en-US", { timeZone: ZONE, hour: "numeric", minute: "2-digit" });
const DATE = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "short", day: "numeric" });
const DATE_WITH_YEAR = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" });
const WEEKDAY = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" });
const MONTH = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "long" });
const LONG_DAY = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric" });

/** Turns Denver wall time, such as "2026-12-15 10:20", into an ISO instant. Handles daylight saving. */
export function denver(wallTime: string): string {
  const [day, time] = wallTime.split(" ");
  const winter = new Date(`${day}T${time}:00-07:00`);
  const isWinter = clockTime(winter.toISOString()) === time;
  return isWinter ? winter.toISOString() : new Date(`${day}T${time}:00-06:00`).toISOString();
}

const HOUR = 3_600_000;
export const addHours = (instant: string, hours: number) => new Date(Date.parse(instant) + hours * HOUR).toISOString();
export const hoursBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / HOUR;

/** Denver calendar day, "2026-12-15". */
export const dayOf = (instant: string) => DAY.format(new Date(instant));
/** Denver time in 24 hours, "14:05". */
export const clockTime = (instant: string) => CLOCK.format(new Date(instant));

/** The moment at which the sample stands still. */
export const SAMPLE_NOW = denver("2026-12-15 10:20");
export const now = () => (hasRealClock() ? new Date().toISOString() : SAMPLE_NOW);

/** "Good morning", by the clock in Denver. */
export function greeting() {
  const hour = Number(clockTime(now()).slice(0, 2));
  return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}

const utcNoon = (day: string) => new Date(`${day}T12:00:00Z`);
export const addDays = (day: string, days: number) => new Date(utcNoon(day).getTime() + days * 24 * HOUR).toISOString().slice(0, 10);
export const daysBetween = (from: string, to: string) => Math.round((utcNoon(to).getTime() - utcNoon(from).getTime()) / (24 * HOUR));
export const weekday = (day: string) => utcNoon(day).getUTCDay();

/** "Dec 15", with the year only when it is not this year. */
export const formatDate = (day: string) => (day.slice(0, 4) === dayOf(now()).slice(0, 4) ? DATE : DATE_WITH_YEAR).format(utcNoon(day));

/** "Tue, Dec 15" */
export const formatDay = (day: string) => WEEKDAY.format(utcNoon(day));

/** "December" for "2026-12" */
export const monthName = (month: string) => MONTH.format(utcNoon(`${month}-01`));

/** "Tuesday, December 15" */
export const formatLongDay = (day: string) => LONG_DAY.format(utcNoon(day));

/** "2:05 PM". Node and Chrome put different spaces before AM and PM; one that never breaks the line suits both. */
export const formatTime = (instant: string) => TIME.format(new Date(instant)).replace(/\s/g, "\u00a0");

/** "today 2:05 PM" or "Mon, Dec 14, 2:05 PM" */
export function formatWhen(instant: string) {
  const day = dayOf(instant);
  return day === dayOf(now()) ? `today ${formatTime(instant)}` : `${formatDay(day)}, ${formatTime(instant)}`;
}

const withoutZeros = (text: string) => text.replaceAll(":00", "");

/** "today 1 PM to 3 PM" */
export const formatWindow = (from: string, to: string) => withoutZeros(`${formatWhen(from)} to ${formatTime(to)}`);

/** For text that is stored and read on another day: "Tue, Dec 15, 1 PM to 3 PM" */
export const writeWindow = (from: string, to: string) => withoutZeros(`${formatDay(dayOf(from))}, ${formatTime(from)} to ${formatTime(to)}`);

/** "40 min", "2 h 20 min", "3 days" */
export function formatSpan(hours: number) {
  const minutes = Math.round(Math.abs(hours) * 60);
  if (minutes < 60) return `${minutes} min`;
  if (minutes >= 48 * 60) return `${Math.round(minutes / 1440)} days`;
  const rest = minutes % 60;
  return rest && minutes < 12 * 60 ? `${Math.floor(minutes / 60)} h ${rest} min` : `${Math.floor(minutes / 60)} h`;
}
