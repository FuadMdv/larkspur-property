// The lists everything picks from: the AI, the forms and the rules. Nothing outside them is stored.

export const TRADES = { plumbing: "Plumbing", heating: "Heating", electrical: "Electrical", appliance: "Appliances", locks: "Locks and doors", general: "General repair" } as const;
export type Trade = keyof typeof TRADES;

const items = {
  kitchen_sink: ["Kitchen sink", "plumbing"],
  kitchen_faucet: ["Kitchen faucet", "plumbing"],
  bathroom_faucet: ["Bathroom faucet", "plumbing"],
  shower: ["Shower", "plumbing"],
  toilet: ["Toilet", "plumbing"],
  drain: ["Drain", "plumbing"],
  pipe: ["Water pipe", "plumbing"],
  water_heater: ["Water heater", "plumbing"],
  heating: ["Heating", "heating"],
  thermostat: ["Thermostat", "heating"],
  cooling: ["Air conditioning", "heating"],
  outlet: ["Power outlet", "electrical"],
  lights: ["Lights", "electrical"],
  panel: ["Breaker panel", "electrical"],
  fridge: ["Fridge", "appliance"],
  stove: ["Stove", "appliance"],
  dishwasher: ["Dishwasher", "appliance"],
  disposal: ["Garbage disposal", "appliance"],
  washer: ["Washer", "appliance"],
  front_door: ["Front door", "locks"],
  window: ["Window", "general"],
  wall: ["Wall or ceiling", "general"],
  smoke_alarm: ["Smoke alarm", "general"],
  other: ["Something else", "general"],
} as const satisfies Record<string, readonly [string, Trade]>;

export type Item = keyof typeof items;
export const ITEMS = Object.keys(items) as [Item, ...Item[]];
export const itemName = (item: Item): string => items[item][0];
export const tradeOf = (item: Item): Trade => items[item][1];

const problems = {
  gas_smell: "Smell of gas",
  no_heat: "No heat",
  active_leak: "Water is leaking",
  no_water: "No water",
  sewage: "Sewage is coming up",
  burning_smell: "Sparks or a burning smell",
  no_hot_water: "No hot water",
  toilet_blocked: "Toilet does not flush",
  door_not_locking: "Front door does not lock",
  fridge_warm: "Fridge is not cold",
  no_power: "No power in part of the apartment",
  no_cooling: "No air conditioning",
  drip: "Slow drip",
  not_working: "Broken or not working",
} as const;

export type Problem = keyof typeof problems;
export const PROBLEMS = Object.keys(problems) as [Problem, ...Problem[]];
export const problemName = (problem: Problem): string => problems[problem];

/** What to do before anyone arrives. Shown to the tenant as soon as the problem is picked. */
export const SAFETY_NOTES: Partial<Record<Problem, string>> = {
  gas_smell: "Leave the apartment now and call 911 from outside. Then send this.",
  burning_smell: "If you see smoke or fire, leave and call 911. If not, switch off the breaker for that room.",
  active_leak: "If you can reach the valve under the sink or behind the toilet, close it.",
};
