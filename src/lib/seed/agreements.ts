import type { Item } from "../catalog";
import type { Equipment, Rate } from "../types";

/** Agreed for 2026, in dollars. Parts are not on the card, they are compared with what we paid before. */
const card = (vendorId: string, call: number | null, labor: number, afterHours?: { call: number; labor: number }): Rate[] =>
  [
    { code: "service-call", afterHours: false, price: call },
    { code: "labor", afterHours: false, price: labor },
    { code: "service-call", afterHours: true, price: afterHours?.call ?? null },
    { code: "labor", afterHours: true, price: afterHours?.labor ?? null },
  ].flatMap(({ code, afterHours: isLate, price }) => (price === null ? [] : [{ id: `${vendorId}-${code}${isLate ? "-after-hours" : ""}`, vendorId, code, afterHours: isLate, unitCents: price * 100 }]));

export const rates: Rate[] = [
  ...card("canyon", 85, 95, { call: 150, labor: 130 }),
  ...card("tworivers", 75, 95),
  ...card("foothill", 85, 95, { call: 120, labor: 95 }),
  ...card("brightpeak", 85, 95),
  ...card("lodestar", 85, 95, { call: 130, labor: 125 }),
  ...card("cedar", 85, 95),
  ...card("highline", 85, 95),
  ...card("mesa", 65, 80, { call: 110, labor: 110 }),
  ...card("kestrel", null, 70),
];

type Installed = { place: [building: string, unit: string]; item: Item; maker: string; model: string; on: string; laborUntil: string; partsUntil: string; replacement: number; orderId?: string };

const installed: Installed[] = [
  // Broke eight days before the maker's year was over, and a repair vendor was called instead.
  { place: ["wynkoop", "412"], item: "fridge", maker: "Norhaven", model: "NR-18", on: "2025-12-08", laborUntil: "2026-12-08", partsUntil: "2026-12-08", replacement: 890 },
  // An open request: the visit is booked, but the maker still has to do it for free.
  { place: ["larimer", "207"], item: "dishwasher", maker: "Norhaven", model: "DW-24", on: "2026-01-10", laborUntil: "2027-01-10", partsUntil: "2027-01-10", replacement: 640 },
  { place: ["evans", "311"], item: "water_heater", maker: "Calderon", model: "40-gallon heater", on: "2026-12-08", laborUntil: "2027-12-08", partsUntil: "2032-12-08", replacement: 1420, orderId: "W-1174" },
  // Out of warranty. Here the price of a new one matters.
  { place: ["alder", "2B"], item: "disposal", maker: "Brenn", model: "half-horse disposal", on: "2019-04-16", laborUntil: "2020-04-16", partsUntil: "2021-04-16", replacement: 310 },
  { place: ["platt", "211"], item: "water_heater", maker: "Calderon", model: "40-gallon heater", on: "2018-06-05", laborUntil: "2019-06-05", partsUntil: "2024-06-05", replacement: 1420 },
  { place: ["garfield", "2C"], item: "kitchen_faucet", maker: "Ostrand", model: "K2 faucet", on: "2017-09-12", laborUntil: "2018-09-12", partsUntil: "2022-09-12", replacement: 290 },
  { place: ["birch", "1F"], item: "fridge", maker: "Norhaven", model: "NR-18", on: "2020-03-02", laborUntil: "2021-03-02", partsUntil: "2021-03-02", replacement: 890 },
  { place: ["wynkoop", "512"], item: "water_heater", maker: "Calderon", model: "50-gallon heater", on: "2013-10-21", laborUntil: "2014-10-21", partsUntil: "2019-10-21", replacement: 1840 },
];

export const equipment: Equipment[] = installed.map(({ place: [buildingId, unit], item, maker, model, on, laborUntil, partsUntil, replacement, orderId }) => ({
  id: `${buildingId}-${unit}-${item}`, buildingId, unit, item, maker, model, installedOn: on, laborUntil, partsUntil, replacementCents: replacement * 100, orderId: orderId ?? null,
}));
