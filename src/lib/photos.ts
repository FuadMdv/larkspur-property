import type { Item } from "./catalog";

// Photos from Unsplash, linked and not copied, as its license asks.

const BUILDINGS: Record<string, string> = {
  garfield: "1680434307292-374628581210",
  josephine: "1696769032220-3873c6928af9",
  birch: "1621070659899-40b6b6f6731d",
  marion: "1722491945496-a287743ba221",
  alder: "1460317442991-0ec209397118",
  emerson: "1543071293-d91175a68672",
  sherman: "1784853879843-f3c5aacf2569",
  downing: "1676680071181-0a0b45968d23",
  wynkoop: "1690747307941-9f4eb7525f8f",
  larimer: "1516501312919-d0cb0b7b60b8",
  platt: "1515263487990-61b07816b324",
  tejon: "1481479763098-d8fda86b4bf9",
  santafe: "1620418028350-c335d6765483",
  evans: "1577593980495-6e7f66a54ee6",
};

const ITEMS: Partial<Record<Item, string>> = {
  kitchen_sink: "1676210134188-4c05dd172f89",
  kitchen_faucet: "1629078692818-c5a0443f4ae3",
  bathroom_faucet: "1553265381-674034b34554",
  shower: "1576678433413-202829a1ab98",
  toilet: "1656646523723-b660b32dbaaf",
  drain: "1654440122140-f1fc995ddb34",
  pipe: "1650551182991-b07558247564",
  water_heater: "1620653713380-7a34b773fef8",
  heating: "1545259741-2ea3ebf61fa3",
  thermostat: "1545259741-2ea3ebf61fa3",
  cooling: "1545259741-2ea3ebf61fa3",
  outlet: "1565049981953-379c9c2a5d48",
  lights: "1549884784-d66096288100",
  panel: "1758101755915-462eddc23f57",
  fridge: "1629042306548-1bfb25a3ff78",
  stove: "1770063817031-f3b98dff347f",
  dishwasher: "1620568400263-6f1cf95b9e30",
  disposal: "1700174542278-4f8fc5ab6565",
  front_door: "1734094151911-803ee718a921",
  window: "1630699376106-d550afb865bd",
  smoke_alarm: "1665655034446-1536f6de3fe6",
};

const VENDORS: Record<string, string> = {
  canyon: "1749532125405-70950966b0e5",
  tworivers: "1676210134190-3f2c0d5cf58d",
  foothill: "1770625467384-304e461ef1be",
  brightpeak: "1642749776312-aa42ce20c9f5",
  lodestar: "1660330589693-99889d60181e",
  cedar: "1645651964715-d200ce0939cc",
  highline: "1683115099413-5b7d85c2950c",
  mesa: "1579728866437-6397f3d89ec3",
  kestrel: "1625148230889-8195e85aae6b",
};

const address = (id: string) => `https://images.unsplash.com/photo-${id}`;

export const buildingPhoto = (buildingId: string) => address(BUILDINGS[buildingId]);
export const vendorPhoto = (vendorId: string) => address(VENDORS[vendorId]);
/** The thing that broke. What we have no photo of is shown by its building. */
export const itemPhoto = (item: Item, buildingId: string) => (ITEMS[item] ? address(ITEMS[item]) : buildingPhoto(buildingId));
