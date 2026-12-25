import { z } from "zod";
import { ITEMS, PROBLEMS, type Item, type Problem } from "../catalog";

/**
 * What is taken out of a tenant's message. Only facts: there is no field for urgency, price, vendor or date,
 * so the model has no way to decide them, whatever the message asks for.
 */
export const Reading = z.strictObject({
  item: z.enum(ITEMS).nullable(),
  problem: z.enum(PROBLEMS).nullable(),
  summary: z.string().min(3).max(140),
  location: z.string().max(60).nullable(),
  mayEnter: z.boolean().nullable(),
  pets: z.string().max(80).nullable(),
  building: z.string().max(60).nullable(),
  apartment: z.string().max(12).nullable(),
});
export type Reading = z.infer<typeof Reading>;

export type Question = { field: "item" | "problem" | "location" | "mayEnter"; text: string };

/** Missing facts become questions. The wording is ours, so a message cannot put words in our mouth. */
export function questionsFor(reading: Reading): Question[] {
  const questions: Question[] = [];
  if (!reading.item) questions.push({ field: "item", text: "What is broken?" });
  if (!reading.problem) questions.push({ field: "problem", text: "What is wrong with it?" });
  if (!reading.location) questions.push({ field: "location", text: "Where in the apartment is it?" });
  if (reading.mayEnter === null) questions.push({ field: "mayEnter", text: "Can we come in if nobody is home?" });
  return questions;
}

const ITEM_WORDS: [Item, RegExp][] = [
  ["kitchen_faucet", /kitchen (faucet|tap)/i], ["bathroom_faucet", /(faucet|tap)/i], ["kitchen_sink", /kitchen sink|under the sink/i],
  ["toilet", /toilet/i], ["shower", /shower/i], ["drain", /drain/i], ["water_heater", /water heater|hot water/i], ["thermostat", /thermostat/i],
  ["heating", /heat(ing)?\b|radiator|furnace/i], ["cooling", /air condition|\bac\b/i], ["outlet", /outlet|socket/i], ["lights", /light/i], ["panel", /breaker/i],
  ["fridge", /fridge|refrigerator/i], ["stove", /stove|oven|burner/i], ["dishwasher", /dishwasher/i], ["disposal", /disposal/i], ["washer", /washer|washing machine/i],
  ["smoke_alarm", /smoke (alarm|detector)/i], ["window", /window/i], ["front_door", /front door|deadbolt|\block\b/i], ["wall", /wall|ceiling/i], ["pipe", /pipe/i],
];
const PROBLEM_WORDS: [Problem, RegExp][] = [
  ["gas_smell", /gas (smell|leak)|smells? (of |like )?gas/i], ["burning_smell", /spark|burning/i], ["sewage", /sewage/i],
  ["no_hot_water", /(no|without) hot water|water is cold/i], ["no_water", /(no|without) water/i], ["no_heat", /(no|without) heat|heat(ing)? (is )?(out|off|not)/i],
  ["active_leak", /leak|flood|burst|pouring/i], ["drip", /drip/i], ["toilet_blocked", /(won'?t|doesn'?t|not) flush|clogged toilet/i],
  ["door_not_locking", /(won'?t|doesn'?t|not) lock|deadbolt/i], ["fridge_warm", /fridge.*(warm|not cold)/i], ["no_power", /(no|without) power/i],
  ["not_working", /broke|not work|doesn'?t work|won'?t|stopped|dead/i],
];
const ROOMS = /\b(kitchen|bathroom|bedroom|living room|hallway|balcony|whole apartment)\b/i;

/** Used when there is no AI key: a plain word search that asks about everything it cannot find. */
export function readByWords(text: string): Reading {
  const firstLine = text.trim().replace(/\s+/g, " ");
  return {
    item: ITEM_WORDS.find(([, words]) => words.test(text))?.[0] ?? null,
    problem: PROBLEM_WORDS.find(([, words]) => words.test(text))?.[0] ?? null,
    summary: firstLine.length > 90 ? `${firstLine.slice(0, 87).trimEnd()}...` : firstLine,
    location: ROOMS.exec(text)?.[0].toLowerCase().replace(/^./, (c) => c.toUpperCase()) ?? null,
    mayEnter: /(don'?t|do not|please call before) (come|enter|you come)/i.test(text) ? false : /(can|may|ok to|okay to|feel free to) (come in|enter)|let yourself in/i.test(text) ? true : null,
    pets: /\b(dog|cat|parrot|rabbit)s?\b/i.exec(text)?.[0].toLowerCase().replace(/^./, (c) => c.toUpperCase()) ?? null,
    building: null,
    apartment: /\b(?:apt|apartment|unit)\.? ?(\d{1,3}[a-z]?)\b/i.exec(text)?.[1].toUpperCase() ?? null,
  };
}
