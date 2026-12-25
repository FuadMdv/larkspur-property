import type { Problem } from "./catalog";
import { addHours, dayOf } from "./clock";
import type { Urgency } from "./types";

export const HOURS_TO_START: Record<Urgency, number> = { emergency: 4, urgent: 24, routine: 5 * 24 };
export const URGENCY_NAME: Record<Urgency, string> = { emergency: "Emergency", urgent: "Urgent", routine: "Routine" };

type Rule = {
  problem: Problem;
  urgency: Urgency;
  reason: string;
  /** Applies only when the problem is reported in these months. */
  months?: number[];
  /** Applies only when the apartment has a single bathroom. */
  oneBathroom?: true;
};

const HEATING_SEASON = [10, 11, 12, 1, 2, 3, 4];
const COOLING_SEASON = [6, 7, 8];

/** Read from top to bottom, the first rule that fits wins. Anything not listed is routine. */
export const RULES: Rule[] = [
  { problem: "gas_smell", urgency: "emergency", reason: "smell of gas" },
  { problem: "burning_smell", urgency: "emergency", reason: "sparks or a burning smell" },
  { problem: "active_leak", urgency: "emergency", reason: "water is leaking" },
  { problem: "sewage", urgency: "emergency", reason: "sewage is coming up" },
  { problem: "no_water", urgency: "emergency", reason: "no water" },
  { problem: "no_heat", urgency: "emergency", reason: "no heat between October and April", months: HEATING_SEASON },
  { problem: "no_hot_water", urgency: "urgent", reason: "no hot water" },
  { problem: "door_not_locking", urgency: "urgent", reason: "front door does not lock" },
  { problem: "toilet_blocked", urgency: "urgent", reason: "the only toilet does not flush", oneBathroom: true },
  { problem: "fridge_warm", urgency: "urgent", reason: "food is spoiling" },
  { problem: "no_power", urgency: "urgent", reason: "no power in part of the apartment" },
  { problem: "no_cooling", urgency: "urgent", reason: "no cooling in summer", months: COOLING_SEASON },
];

/**
 * Words that mean danger. They are looked for in the tenant's own text, next to whatever the AI understood,
 * so a wrong reading can make a request more urgent but can never hide a dangerous one.
 */
const DANGER_WORDS: [Problem, RegExp][] = [
  ["gas_smell", /(?<!\bno )\b(smells? (of |like )?gas|gas (smell|leak)|huele a gas)\b/i],
  ["burning_smell", /\b(sparks?|sparking|burning smell|smells? (of |like )?burning|chispas)\b/i],
  ["active_leak", /\b(flood(ing|ed)?|burst|pouring|gushing|water (is )?coming (through|down)|inundaci[oó]n)\b/i],
  ["sewage", /\bsewage\b/i],
];

export const dangersIn = (text: string): Problem[] => DANGER_WORDS.filter(([, words]) => words.test(text)).map(([problem]) => problem);

type TriageInput = { problem: Problem; text: string; reportedAt: string; oneBathroom: boolean };
export type Triage = { urgency: Urgency; reason: string; dueAt: string };

export function triage({ problem, text, reportedAt, oneBathroom }: TriageInput): Triage {
  const month = Number(dayOf(reportedAt).slice(5, 7));
  const seen = [problem, ...dangersIn(text)];
  // RULES go from the most to the least urgent, so the first hit is also the strongest.
  const rule = RULES.find((r) => seen.includes(r.problem) && (r.months?.includes(month) ?? true) && (!r.oneBathroom || oneBathroom));
  const urgency = rule?.urgency ?? "routine";
  return { urgency, reason: rule?.reason ?? "no danger and nothing essential is out", dueAt: addHours(reportedAt, HOURS_TO_START[urgency]) };
}
