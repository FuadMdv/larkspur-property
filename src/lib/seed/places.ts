import type { Building, Owner, Vendor } from "../types";

export const owners: Owner[] = [
  { id: "halvorsen", name: "Halvorsen Family Trust", contact: "Ruth Halvorsen", email: "ruth@halvorsentrust.example" },
  { id: "beckett", name: "Beckett Rowe Holdings", contact: "Dana Beckett", email: "dana@beckettrowe.example" },
  { id: "milenine", name: "Mile Nine Partners", contact: "Omar Castellan", email: "omar@milenine.example" },
  { id: "nakagawa", name: "Iris Nakagawa", contact: "Iris Nakagawa", email: "iris@nakagawa.example" },
];

const building = (id: string, name: string, street: string, district: string, floors: number[], ownerId: string, limit: number, budget: number): Building =>
  ({ id, name, street, district, floors, ownerId, approvalLimitCents: limit * 100, monthlyBudgetCents: budget * 100 });

// 14 buildings, 600 apartments.
export const buildings: Building[] = [
  building("garfield", "The Garfield", "Garfield Street", "Congress Park", [6, 8, 8, 8, 8], "halvorsen", 500, 1200),
  building("josephine", "Josephine Place", "Josephine Street", "City Park", [9, 9, 9, 9], "halvorsen", 500, 1100),
  building("birch", "Birch Gardens", "Birch Street", "Hale", [10, 10, 10, 10], "halvorsen", 500, 1200),
  building("marion", "Marion House", "Marion Street", "Cheesman Park", [6, 6, 6, 6], "halvorsen", 400, 800),
  building("alder", "Alder Court", "Pearl Street", "Capitol Hill", [13, 13, 13, 13], "beckett", 750, 1600),
  building("emerson", "Emerson Arms", "Emerson Street", "Capitol Hill", [10, 10, 10], "beckett", 600, 900),
  building("sherman", "Sherman House", "Sherman Street", "Capitol Hill", [11, 11, 11, 11], "beckett", 750, 1400),
  building("downing", "Downing Court", "Downing Street", "Speer", [7, 7, 7, 7, 7, 7], "beckett", 600, 1300),
  building("wynkoop", "Wynkoop Lofts", "Wynkoop Street", "Union Station", [4, 12, 12, 12, 12, 12], "milenine", 1000, 2400),
  building("larimer", "Larimer Row", "Larimer Street", "Five Points", [16, 16, 16], "milenine", 750, 1500),
  building("platt", "Platt Terrace", "Platte Street", "Lower Highland", [3, 11, 11, 11, 11, 11], "milenine", 750, 1800),
  building("tejon", "Tejon Flats", "Tejon Street", "Highland", [10, 12, 12, 12], "nakagawa", 500, 1400),
  building("santafe", "Santa Fe Studios", "Santa Fe Drive", "Lincoln Park", [13, 13], "nakagawa", 500, 600),
  building("evans", "Evans Commons", "Evans Avenue", "University", [18, 17, 17], "nakagawa", 750, 1700),
];

const everywhere = buildings.map((b) => b.id);
const central = ["garfield", "josephine", "birch", "marion", "alder", "emerson", "sherman", "downing"];
const north = ["wynkoop", "larimer", "platt", "tejon"];
const south = ["santafe", "evans", "downing"];

export const vendors: Vendor[] = [
  { id: "canyon", name: "Canyon Plumbing", trades: ["plumbing"], buildingIds: everywhere, insuredUntil: "2027-03-31", afterHours: true, capacity: 5, warranty: { laborDays: 90, partDays: 365 } },
  { id: "tworivers", name: "Two Rivers Drain", trades: ["plumbing"], buildingIds: [...central, ...south], insuredUntil: "2026-12-14", afterHours: false, capacity: 4, warranty: { laborDays: 30, partDays: 365 } },
  { id: "foothill", name: "Foothill Heating", trades: ["heating"], buildingIds: everywhere, insuredUntil: "2027-06-30", afterHours: true, capacity: 5, warranty: { laborDays: 90, partDays: 365 } },
  { id: "brightpeak", name: "Bright Peak Mechanical", trades: ["heating", "plumbing"], buildingIds: [...north, ...south], insuredUntil: "2027-01-08", afterHours: false, capacity: 3, warranty: { laborDays: 60, partDays: 365 } },
  { id: "lodestar", name: "Lodestar Electric", trades: ["electrical"], buildingIds: everywhere, insuredUntil: "2027-02-28", afterHours: true, capacity: 4, warranty: { laborDays: 90, partDays: 180 } },
  { id: "cedar", name: "Cedar Appliance", trades: ["appliance"], buildingIds: [...north, "birch", "garfield", "marion"], insuredUntil: "2027-05-15", afterHours: false, capacity: 4, warranty: { laborDays: 60, partDays: 180 } },
  { id: "highline", name: "Highline Appliance", trades: ["appliance"], buildingIds: [...central, ...south], insuredUntil: "2027-04-30", afterHours: false, capacity: 4, warranty: { laborDays: 0, partDays: 90 } },
  { id: "mesa", name: "Mesa Lock and Door", trades: ["locks"], buildingIds: everywhere, insuredUntil: "2027-08-31", afterHours: true, capacity: 4, warranty: { laborDays: 60, partDays: 365 } },
  { id: "kestrel", name: "Kestrel Handyman", trades: ["general", "locks"], buildingIds: everywhere, insuredUntil: "2027-01-31", afterHours: false, capacity: 6, warranty: { laborDays: 30, partDays: 90 } },
];
