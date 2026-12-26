import type { Item, Problem } from "../catalog";
import type { CostLine, WorkOrder } from "../types";
import { call, fee, labor, part } from "./finished";

export type OpenJob = {
  id: string; place: [building: string, unit: string, tenant: string]; oneBathroom?: false; item: Item; problem: Problem;
  summary: string; message: string; location: string; photo?: string; source: WorkOrder["source"]; mayEnter: boolean; pets?: string;
  reported: string; vendor?: string; assigned?: string; visit?: [from: string, to: string]; started?: string;
  estimate?: CostLine[]; estimateSent?: string; ownerAsked?: string;
};

/** Hotlinked from Unsplash, cropped to the size of the panel. */
const photo = (id: string) => `https://images.unsplash.com/photo-${id}?w=900&h=560&fit=crop&q=75`;

export const openJobs: OpenJob[] = [
  { id: "W-1185", place: ["larimer", "207", "Gemma Holt"], item: "dishwasher", problem: "not_working", summary: "Dishwasher leaves water at the bottom", location: "Kitchen", source: "Tenant page", mayEnter: true,
    message: "The dishwasher finishes but there is always an inch of water left at the bottom. Happens every time since last weekend. You can come in when I'm at work.",
    reported: "2026-12-11 10:30", vendor: "cedar", assigned: "2026-12-11 11:05", visit: ["2026-12-16 08:00", "2026-12-16 10:00"], estimate: [call(), labor(1)], estimateSent: "2026-12-11 15:40" },
  { id: "W-1186", place: ["josephine", "2C", "Arlo Benedict"], item: "kitchen_faucet", problem: "drip", summary: "Kitchen faucet drips all day", location: "Kitchen", source: "Email", mayEnter: false,
    message: "Hello, our kitchen faucet drips all day long, about a glass every hour. Please call before you come, I would like to be home.",
    reported: "2026-12-11 15:20", vendor: "canyon", assigned: "2026-12-11 15:50", visit: ["2026-12-17 09:00", "2026-12-17 11:00"], estimate: [call(), labor(1), part("Faucet cartridge", 38)], estimateSent: "2026-12-12 09:10" },
  { id: "W-1187", place: ["emerson", "3A", "Colette Dunn"], item: "front_door", problem: "door_not_locking", summary: "Front door deadbolt does not turn", location: "Front door", source: "Phone", mayEnter: false,
    message: "Called at 6:15 PM: the deadbolt does not turn any more, the door only stays shut on the latch. Works from home, any time is fine.",
    reported: "2026-12-13 18:15", vendor: "mesa", assigned: "2026-12-14 08:30", visit: ["2026-12-15 14:00", "2026-12-15 16:00"], estimate: [call(65), labor(1, 80), part("Deadbolt", 58)], estimateSent: "2026-12-14 17:20" },
  { id: "W-1188", place: ["marion", "1B", "Hugo Lasky"], item: "outlet", problem: "not_working", summary: "Bathroom outlet stopped working", location: "Bathroom", source: "Text", mayEnter: true,
    message: "outlet in the bathroom is dead, tried the reset button, nothing. the rest is ok",
    reported: "2026-12-14 09:15", vendor: "lodestar", assigned: "2026-12-14 10:40", visit: ["2026-12-16 13:00", "2026-12-16 15:00"] },
  { id: "W-1189", place: ["platt", "604", "Vera Kline"], item: "window", problem: "not_working", summary: "Bedroom window does not close fully", location: "Bedroom", source: "Tenant page", mayEnter: true, pets: "One cat, stays in the bedroom",
    message: "Bedroom window won't close the last half inch and it gets cold at night. There is a cat in the bedroom, please don't let her out.",
    reported: "2026-12-14 12:05", vendor: "kestrel", assigned: "2026-12-14 12:30", visit: ["2026-12-17 13:00", "2026-12-17 15:00"], estimate: [labor(1.5, 70), part("Window hinge", 34)], estimateSent: "2026-12-14 16:45" },
  { id: "W-1190", place: ["birch", "1F", "Milo Santander"], item: "fridge", problem: "fridge_warm", summary: "Fridge is warm, the freezer still works", location: "Kitchen", photo: photo("1629042306548-1bfb25a3ff78"), source: "Tenant page", mayEnter: true,
    message: "The fridge part is warm since this morning, milk went bad. Freezer is ok. I moved the food to a cooler.",
    reported: "2026-12-14 14:30", vendor: "cedar", assigned: "2026-12-14 15:00", visit: ["2026-12-15 12:30", "2026-12-15 14:00"], estimate: [call(), labor(1.5), part("Evaporator fan", 142)], estimateSent: "2026-12-14 17:05" },
  { id: "W-1191", place: ["wynkoop", "512", "Harriet Moss"], oneBathroom: false, item: "water_heater", problem: "no_hot_water", summary: "No hot water, the heater tank is rusted through", location: "Utility closet", source: "Tenant page", mayEnter: true,
    message: "No hot water since lunch and there is rust on the floor around the heater. Not wet, just rust. OK to come in.",
    reported: "2026-12-14 16:10", vendor: "brightpeak", assigned: "2026-12-14 16:30", visit: ["2026-12-15 13:00", "2026-12-15 16:00"],
    estimate: [labor(5), part("Water heater, 50 gallons", 1240), part("Valves and pan", 65), fee("Old heater removal", 60)], estimateSent: "2026-12-15 08:50", ownerAsked: "2026-12-15 09:05" },
  { id: "W-1192", place: ["garfield", "2C", "Priya Raman"], item: "kitchen_faucet", problem: "drip", summary: "Kitchen faucet drips again", location: "Kitchen", photo: photo("1687967439058-15ae0c7c96ff"), source: "Tenant page", mayEnter: true,
    message: "The kitchen faucet you fixed in November is dripping again, same place. You can come in, we have no pets.",
    reported: "2026-12-14 18:40" },
  { id: "W-1193", place: ["alder", "4D", "Rowan Ellery"], item: "kitchen_sink", problem: "active_leak", summary: "Water is leaking under the kitchen sink", location: "Kitchen", photo: photo("1676210134188-4c05dd172f89"), source: "Phone", mayEnter: true,
    message: "Called at 7:55 AM: water keeps coming out under the kitchen sink. Closed the valve but it still leaks a little. There is a bucket under it.",
    reported: "2026-12-15 07:55", vendor: "canyon", assigned: "2026-12-15 08:02", visit: ["2026-12-15 09:30", "2026-12-15 10:30"], started: "2026-12-15 09:40", estimate: [call(), labor(2), part("Shutoff valve and supply line", 72)], estimateSent: "2026-12-15 09:35" },
  { id: "W-1194", place: ["tejon", "3B", "Elena Ortiz"], item: "heating", problem: "no_heat", summary: "No heat in the whole apartment since last night", location: "Whole apartment", photo: photo("1545259741-2ea3ebf61fa3"), source: "Tenant page", mayEnter: true, pets: "A small dog, friendly",
    message: "Buenos días, no tenemos calefacción desde anoche en todo el apartamento y hace mucho frío. Pueden entrar si no estoy. Tenemos un perro pequeño, es tranquilo.",
    reported: "2026-12-15 08:40", vendor: "foothill", assigned: "2026-12-15 08:46", visit: ["2026-12-15 11:00", "2026-12-15 12:00"], estimate: [call(), labor(2)], estimateSent: "2026-12-15 09:20" },
  { id: "W-1195", place: ["downing", "2A", "Joaquin Reyes"], item: "toilet", problem: "toilet_blocked", summary: "The only toilet does not flush", location: "Bathroom", source: "Text", mayEnter: true,
    message: "toilet wont flush at all, plunger didnt help. its our only one. come any time, key is with the front desk",
    reported: "2026-12-15 09:52" },
];

/** The tenant who opens the phone page, with one repair behind them as well. */
export const DEMO_TENANT = "tejon-3B";
