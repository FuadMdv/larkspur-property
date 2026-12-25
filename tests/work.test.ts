import { beforeEach, describe, expect, it } from "vitest";
import { answerEstimate, askOwner, assignVendor, bookVisit, closeOrder, createOrder, decideInvoice, finishWork, sendEstimate, sendInvoice, startWork, type NewRequest } from "@/lib/actions";
import { denver } from "@/lib/clock";
import { readAll, resetData } from "@/lib/db";
import type { CostLine } from "@/lib/types";
import { readVendorToken, vendorLink } from "@/lib/vendor-link";
import { getOrder, listInvoices, listOrders, waitingInvoices } from "@/lib/views/manager";
import { listOwners, ownerHome } from "@/lib/views/owner";
import { tenantHome } from "@/lib/views/tenant";
import { vendorJob } from "@/lib/views/vendor";

beforeEach(resetData);

const labor = (dollars: number): CostLine[] => [{ code: "labor", label: "Labor", kind: "labor", quantity: 1, unitCents: dollars * 100 }];
const visit = { from: denver("2026-12-15 14:00"), to: denver("2026-12-15 16:00") };
const request: NewRequest = { tenantId: "alder-4D", message: "Lights are out in the hall", item: "lights", problem: "not_working", summary: "Hall lights are out", location: "Hall", mayEnter: true, pets: null, photo: null, source: "Phone" };

describe("an order from start to end", () => {
  it("stops above the limit until the right owner says yes, then runs to a checked invoice", async () => {
    const id = await createOrder(request);
    await assignVendor(id, "lodestar");
    await bookVisit(id, "lodestar", visit);
    await sendEstimate(id, "lodestar", labor(800));
    await expect(startWork(id, "lodestar")).rejects.toThrow(/approved/);
    await askOwner(id);

    const [question] = (await ownerHome("beckett")).questions;
    expect(question).toMatchObject({ orderId: id, totalCents: 80_000, limitCents: 75_000 });
    await expect(answerEstimate("milenine", question.estimateId, true)).rejects.toMatchObject({ status: 404 });
    await answerEstimate("beckett", question.estimateId, true);

    await startWork(id, "lodestar");
    await finishWork(id, "lodestar", "Replaced the ballast");
    await sendInvoice(id, "lodestar", "LE-1", labor(900));
    const invoice = (await listInvoices()).find((i) => i.orderId === id)!;
    expect(invoice.check).toMatchObject({ holdCents: 10_000, payCents: 80_000 });

    const spent = async () => (await listOwners()).find((o) => o.id === "beckett")!.spentCents;
    const before = await spent();
    await decideInvoice(invoice.id, { action: "approve", letGo: [], note: null });
    expect(await spent()).toBe(before + 80_000);
    await expect(decideInvoice(invoice.id, { action: "approve", letGo: [], note: null })).rejects.toMatchObject({ status: 409 });
  });

  it("asks for a reason when a finding is let go", async () => {
    await expect(decideInvoice("I-1178", { action: "approve", letGo: ["over_estimate"], note: null })).rejects.toMatchObject({ status: 400 });
    await decideInvoice("I-1178", { action: "approve", letGo: ["over_estimate"], note: "The wall had to be opened" });
    expect((await readAll()).invoices.find((i) => i.id === "I-1178")!.approvedCents).toBe(61_200);
  });

  it("refuses a vendor whose insurance ended yesterday", async () => {
    await expect(assignVendor("W-1195", "tworivers")).rejects.toThrow(/insurance ended dec 14/i);
    await expect(assignVendor("W-1195", "lodestar")).rejects.toMatchObject({ status: 400 });
  });

  it("starts over with a new vendor: the old estimate and visit no longer count", async () => {
    await assignVendor("W-1188", "lodestar");
    const { row, estimate } = await getOrder("W-1188");
    expect([row.status, estimate]).toEqual(["waiting_vendor", null]);
  });

  it("keeps closed work closed", async () => {
    await closeOrder("W-1195", "Fixed by the tenant");
    await expect(assignVendor("W-1195", "canyon")).rejects.toMatchObject({ status: 409 });
    await expect(closeOrder("W-1193", "Too late")).rejects.toMatchObject({ status: 409 });
  });
});

describe("vendor links", () => {
  it("open one job for one vendor and break when changed", async () => {
    const token = vendorLink("W-1188", "lodestar").replace("/job/", "");
    expect(readVendorToken(token)).toMatchObject({ orderId: "W-1188", vendorId: "lodestar" });
    expect(() => readVendorToken(`${token.slice(0, -2)}xx`)).toThrow(/does not work/);
    expect(() => readVendorToken("nonsense")).toThrow(/does not work/);
  });

  it("stop working when the job goes to someone else", async () => {
    await expect(vendorJob("W-1192", "canyon")).rejects.toMatchObject({ status: 404 });
    await expect(startWork("W-1194", "canyon")).rejects.toMatchObject({ status: 404 });
  });
});

describe("what each role receives", () => {
  it("gives the vendor no limit and no owner", async () => {
    const json = JSON.stringify(await vendorJob("W-1191", "brightpeak"));
    expect(json).toContain("Not approved yet");
    expect(json).not.toMatch(/limit|owner|Mile Nine|100000/i);
  });

  it("gives the tenant no prices", async () => {
    const home = await tenantHome("tejon-3B");
    expect(home.requests).toHaveLength(2);
    expect(JSON.stringify(home)).not.toMatch(/cents|\$|estimate|limit|owner/i);
  });
});

describe("the sample data tells one story", () => {
  it("has eleven open orders: two emergencies, one late, one waiting for its owner", async () => {
    const orders = await listOrders();
    expect(orders).toHaveLength(11);
    expect(orders.filter((o) => o.urgency === "emergency").map((o) => o.id).sort()).toEqual(["W-1193", "W-1194"]);
    expect(orders.filter((o) => o.isLate).map((o) => o.id)).toEqual(["W-1187"]);
    expect(orders.filter((o) => o.status === "waiting_owner")).toMatchObject([{ id: "W-1191", estimateCents: 184_000 }]);
  });

  it("has every kind of finding among the new invoices, and clean ones", async () => {
    const waiting = waitingInvoices(await listInvoices());
    const held = Object.fromEntries(waiting.map((i) => [i.id.replace("I-", "W-"), [i.check.holdCents, i.check.claimCents]]));
    expect(held).toEqual({ "W-1179": [39_300, 0], "W-1178": [19_200, 0], "W-1181": [18_000, 0], "W-1180": [0, 29_650], "W-1182": [0, 0], "W-1183": [0, 0],
      "W-1157": [19_750, 0], "W-1155": [4_500, 0], "W-1158": [0, 36_950], "W-1173-2": [26_800, 0] });
  });
});
