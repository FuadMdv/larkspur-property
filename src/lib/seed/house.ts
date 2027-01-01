import type { Item, Problem } from "../catalog";
import { addDays, addHours, clockTime, dayOf, denver, SAMPLE_NOW, weekday } from "../clock";
import { HOURS_TO_START, triage } from "../triage";
import type { Building } from "../types";

/** Small repairs done by Larkspur's own technician: no vendor, no estimate and no invoice. */
export type HouseJob = { id: string; place: [building: string, unit: string, tenant: string]; item: Item; problem: Problem; summary: string; reportedAt: string; startedAt: string; finishedAt: string };

type Kind = { item: Item; problem: Problem; summary: string; weight: number; isColdWeather?: true };

const KINDS: Kind[] = [
  { item: "toilet", problem: "toilet_blocked", summary: "Cleared a blocked toilet", weight: 5 },
  { item: "drain", problem: "not_working", summary: "Cleared a slow drain", weight: 5 },
  { item: "bathroom_faucet", problem: "drip", summary: "Changed a faucet washer", weight: 4 },
  { item: "lights", problem: "not_working", summary: "Changed a light fixture", weight: 4 },
  { item: "smoke_alarm", problem: "not_working", summary: "Changed a smoke alarm battery", weight: 3 },
  { item: "disposal", problem: "not_working", summary: "Freed a jammed disposal", weight: 3 },
  { item: "front_door", problem: "door_not_locking", summary: "Adjusted the door lock", weight: 3 },
  { item: "outlet", problem: "no_power", summary: "Reset a tripped breaker", weight: 2 },
  { item: "wall", problem: "not_working", summary: "Patched a wall", weight: 2 },
  { item: "heating", problem: "no_heat", summary: "Bled the radiators", weight: 6, isColdWeather: true },
  { item: "thermostat", problem: "not_working", summary: "Reset the thermostat", weight: 5, isColdWeather: true },
  { item: "window", problem: "not_working", summary: "Sealed a drafty window", weight: 5, isColdWeather: true },
];

const FIRST = ["Alma", "Bruno", "Celia", "Dario", "Edie", "Faye", "Gideon", "Hana", "Ivo", "June", "Keir", "Lena", "Marlo", "Nico", "Opal", "Perry", "Rhea", "Silas", "Tess", "Uma", "Vince", "Willa", "Yara", "Zane"];
const LAST = ["Aldridge", "Barlow", "Cassidy", "Dorsey", "Ekholm", "Fairley", "Garza", "Hobart", "Irving", "Jansen", "Kessler", "Lomax", "Mercado", "Nolan", "Orr", "Pruitt", "Quill", "Rosario", "Sutter", "Thorne", "Ulrich", "Vickers", "Whelan", "Yost"];

/** The first frost, the week before Thanksgiving and the start of December bring the most calls. */
const COLD_SPELLS: [from: string, to: string][] = [["2026-10-12", "2026-10-17"], ["2026-11-09", "2026-11-18"], ["2026-11-30", "2026-12-06"]];

/** The buildings that name apartments with a letter, "3B". The others use numbers, "308". */
const WITH_LETTERS = new Set(["garfield", "josephine", "birch", "marion", "alder", "emerson", "downing", "tejon"]);

const DAYS = 90;

/** Mulberry32: the same numbers in the same order every time, so the sample always tells the same story. */
function seededRandom(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Moments are kept to five minutes, as people write them down. */
const toFiveMinutes = (hours: number) => Math.round(hours * 12) / 12;

/** Ninety days of small repairs, in apartments that have no other story in the sample. */
export function houseJobs(buildings: Building[], takenPlaces: Set<string>): HouseJob[] {
  const random = seededRandom(1215);
  const between = (from: number, to: number) => from + random() * (to - from);
  const pick = <T,>(list: T[]) => list[Math.floor(random() * list.length)];
  const freePlaces = buildings
    .flatMap((building) => unitsOf(building).map((unit) => [building.id, unit] as const))
    .filter(([building, unit]) => !takenPlaces.has(`${building}-${unit}`));
  const jobs: HouseJob[] = [];

  // Requests of today and yesterday are written out in open.ts.
  for (let daysAgo = DAYS - 1; daysAgo >= 2; daysAgo--) {
    const day = addDays(dayOf(SAMPLE_NOW), -daysAgo);
    const isCold = COLD_SPELLS.some(([from, to]) => day >= from && day <= to);
    const isWeekend = [0, 6].includes(weekday(day));
    const count = Math.round(between(2, 5.4) * (isWeekend ? 0.5 : 1) + (isCold ? between(1.5, 4.5) : 0));
    const kinds = KINDS.flatMap((kind) => Array<Kind>(kind.isColdWeather && !isCold ? 1 : kind.weight).fill(kind));

    const hours = Array.from({ length: count }, () => toFiveMinutes(between(7, 20))).sort((a, b) => a - b);
    for (const hour of hours) {
      const { item, problem, summary } = pick(kinds);
      const [building, unit] = pick(freePlaces);
      const reportedAt = addHours(denver(`${day} 00:00`), hour);
      const allowed = HOURS_TO_START[triage({ problem, text: "", reportedAt, oneBathroom: true }).urgency];
      const isLate = random() < (isCold ? 0.16 : 0.035);
      const wait = allowed * (isLate ? between(1.1, 1.5) : between(0.08, allowed > 24 ? 0.4 : 0.7));
      const startedAt = inWorkingHours(addHours(reportedAt, toFiveMinutes(wait)), addHours(reportedAt, allowed));
      const finishedAt = addHours(startedAt, toFiveMinutes(between(0.3, 1.5)));
      if (finishedAt > SAMPLE_NOW) continue;
      jobs.push({ id: `H-${401 + jobs.length}`, place: [building, unit, `${pick(FIRST)} ${pick(LAST)}`], item, problem, summary, reportedAt, startedAt, finishedAt });
    }
  }
  return jobs;
}

function unitsOf({ id, floors }: Building): string[] {
  return floors.flatMap((count, at) => Array.from({ length: count }, (_, door) => {
    if (WITH_LETTERS.has(id)) return `${at + 1}${String.fromCharCode(65 + door)}`;
    // Santa Fe Studios count the ground floor from 1.
    if (id === "santafe" && at === 0) return String(door + 1);
    return `${at + 1}${String(door + 1).padStart(2, "0")}`;
  }));
}

/** Moves a start at night to 8:30 in the morning, unless the deadline would not allow it. */
function inWorkingHours(startAt: string, dueAt: string) {
  const hour = Number(clockTime(startAt).slice(0, 2));
  if (hour >= 8 && hour < 19) return startAt;
  const morning = denver(`${hour < 8 ? dayOf(startAt) : addDays(dayOf(startAt), 1)} 08:30`);
  return startAt > dueAt || morning <= dueAt ? morning : startAt;
}
