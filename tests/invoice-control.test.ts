import { beforeEach, describe, expect, it } from "vitest";
import { decideInvoice, recordInvoice } from "@/lib/actions";
import { InvoiceLines, CostLines } from "@/lib/api";
import { denver } from "@/lib/clock";
import { readAll, resetData } from "@/lib/db";
import { findDuplicates } from "@/lib/duplicates";
import type { PastRepair } from "@/lib/history";
import { checkInvoice, type CheckInput } from "@/lib/invoice-check";
import { checkPrices, median, type PaidJob } from "@/lib/price-check";
import { chainCost, repairChain } from "@/lib/repeats";
import type { CostLine, Equipment, Estimate, Invoice, Rate, WorkOrder } from "@/lib/types";
import { endsWithin, equipmentFor, liveWarranties } from "@/lib/warranties";
import { listRepeats, listWarranties } from "@/lib/views/control";
import { getOrder, listInvoices } from "@/lib/views/manager";

const line = (code: string, kind: CostLine["kind"], cents: number, quantity = 1): CostLine => ({ code, label: code, kind, quantity, unitCents: cents });
const labor = (cents: number, hours = 1) => line("labor", "labor", cents, hours);
const valve = (cents: number) => line("valve", "part", cents);
const credit = (cents: number) => line("credit", "fee", -cents);

describe("usual prices", () => {
  const job = { orderId: "W-9", item: "toilet" as const, isAfterHours: false };
  const paid = (cents: number, i: number, over: Partial<PaidJob> = {}): PaidJob => ({ ...job, orderId: `W-${i}`, paidAt: denver(`2026-0${i + 1}-01 09:00`), lines: [labor(cents), valve(2_000)], ...over });
  const history = (...prices: number[]) => prices.map((cents, i) => paid(cents, i));
  const check = (cents: number, paidJobs: PaidJob[], rates: Rate[] = [], acceptedByOwner?: CostLine[]) =>
    checkPrices({ lines: [labor(cents), valve(2_000)], job, receivedAt: denver("2026-12-01 09:00"), paidJobs, rates, acceptedByOwner })[0];

  it("needs four comparable jobs and says so below that", () => {
    const three = check(90_000, history(10_000, 10_000, 10_000));
    expect(three).toMatchObject({ usual: null, overCents: 0 });
    expect(three.comparables).toHaveLength(3);
    expect(check(90_000, history(8_000, 9_000, 11_000, 14_000))).toMatchObject({ usual: { medianCents: 10_000, lowCents: 8_000, highCents: 14_000 }, overCents: 80_000 });
  });

  it("allows exactly 15% above the median and not a cent more", () => {
    const jobs = history(10_000, 10_000, 10_000, 10_000);
    expect(check(11_500, jobs).overCents).toBe(0);
    expect(check(11_501, jobs).overCents).toBe(1_501);
  });

  it("compares only the same work, at the same time of day, paid before this invoice came", () => {
    const jobs = history(10_000, 10_000, 10_000, 10_000);
    const with4th = (over: Partial<PaidJob>) => check(90_000, [...jobs.slice(0, 3), { ...jobs[3], ...over }]).comparables.length;
    expect(with4th({})).toBe(4);
    expect(with4th({ item: "shower" })).toBe(3);
    expect(with4th({ isAfterHours: true })).toBe(3);
    expect(with4th({ lines: [labor(10_000), line("flange", "part", 2_000)] })).toBe(3);
    expect(with4th({ paidAt: denver("2026-12-01 09:00") })).toBe(3);
    expect(with4th({ orderId: "W-9" })).toBe(3);
  });

  it("does not take free work or credits for a price", () => {
    const jobs = history(10_000, 10_000, 10_000, 0);
    expect(check(90_000, jobs)).toMatchObject({ usual: null, overCents: 0 });
    const prices = checkPrices({ lines: [labor(0), credit(5_000)], job, receivedAt: denver("2026-12-01 09:00"), paidJobs: jobs, rates: [] });
    expect(prices).toEqual([]);
  });

  it("holds a vendor to the rate card, unless the owner accepted the price", () => {
    const rates: Rate[] = [{ id: "r", vendorId: "canyon", code: "labor", afterHours: false, unitCents: 9_500 }];
    expect(check(9_501, [], rates)).toMatchObject({ agreedUnitCents: 9_500, overCents: 1 });
    expect(check(9_500, [], rates).overCents).toBe(0);
    expect(check(12_000, [], rates, [labor(12_000)]).overCents).toBe(0);
    expect(check(9_501, [], [{ ...rates[0], afterHours: true }])).toMatchObject({ agreedUnitCents: null, overCents: 0 });
  });

  it("counts the larger of the two differences, not both", () => {
    const rates: Rate[] = [{ id: "r", vendorId: "canyon", code: "labor", afterHours: false, unitCents: 9_000 }];
    expect(check(20_000, history(10_000, 10_000, 10_000, 10_000), rates).overCents).toBe(11_000);
  });

  it("finds the middle of an odd and an even list", () => {
    expect([median([3, 1, 2]), median([10, 1, 4, 5])]).toEqual([2, 5]);
  });
});

describe("billed twice", () => {
  const bill = (id: string, over: Partial<Invoice> = {}) => ({ id, number: id, orderId: "W-1", vendorId: "canyon", lines: [labor(10_000)], receivedAt: denver("2026-12-01 09:00"), ...over }) as Invoice;
  const later = { receivedAt: denver("2026-12-08 09:00") };
  const reasons = (second: Partial<Invoice>) => findDuplicates(bill("B", { ...later, ...second }), [bill("A"), bill("B")]).map((d) => d.reason);

  it("finds the same job, the same amount and the same number, however it is typed", () => {
    expect(reasons({})).toEqual(["same_amount"]);
    expect(reasons({ lines: [labor(12_000)] })).toEqual(["same_job"]);
    expect(findDuplicates(bill("B", { ...later, number: "cp 3380", orderId: "W-2" }), [bill("A", { number: "CP-3380" })])).toMatchObject([{ reason: "same_number", orderId: "W-1" }]);
  });

  it("leaves another vendor, another job and the first of the two alone", () => {
    expect(reasons({ vendorId: "foothill" })).toEqual([]);
    expect(reasons({ orderId: "W-2" })).toEqual([]);
    expect(findDuplicates(bill("A"), [bill("A"), bill("B", later)])).toEqual([]);
  });

  it("names only one of two bills that came in the same minute", () => {
    const [a, b] = [bill("A"), bill("B")];
    expect([findDuplicates(a, [a, b]).length, findDuplicates(b, [a, b]).length]).toEqual([0, 1]);
  });
});

const order = { id: "W-9", buildingId: "alder", unit: "2B", item: "fridge", reportedAt: denver("2026-12-08 09:00"), startedAt: null, finishedAt: null } as WorkOrder;
const repair = (orderId: string, reported: string, finished: string, over: Partial<PastRepair> = {}): PastRepair => ({
  orderId, vendorId: "cedar", buildingId: "alder", unit: "2B", item: "fridge", summary: "Fixed", reportedAt: denver(`${reported} 09:00`), finishedAt: denver(`${finished} 12:00`),
  lines: [labor(10_000)], paidCents: 10_000, warranty: { laborDays: 0, partDays: 0 }, ...over,
});
const fridge: Equipment = { id: "e", buildingId: "alder", unit: "2B", item: "fridge", maker: "Norhaven", model: "NR-18", installedOn: "2025-12-08", laborUntil: "2026-12-08", partsUntil: "2030-12-08", replacementCents: 40_000, orderId: null };

describe("repeat repairs", () => {
  it("links repairs up to 60 days apart, each to the one before it", () => {
    // October 9 to December 8 is 60 days, July 20 to September 18 as well.
    const near = repair("W-2", "2026-09-18", "2026-10-09");
    const first = repair("W-1", "2026-07-19", "2026-07-20");
    expect(repairChain(order, [first, near]).map((r) => r.orderId)).toEqual(["W-2", "W-1"]);
    expect(repairChain(order, [first, { ...near, finishedAt: denver("2026-10-08 12:00") }])).toEqual([]);
    expect(repairChain(order, [{ ...first, finishedAt: denver("2026-07-19 12:00") }, near])).toHaveLength(1);
    expect(repairChain(order, [{ ...near, unit: "2C" }, { ...near, item: "stove" }])).toEqual([]);
  });

  it("compares the money with a new one only when its price is known", () => {
    expect(chainCost([18_000, 18_000, 0], 22_100, 31_000)).toMatchObject({ spentCents: 36_000, pendingCents: 22_100, shareOfReplacement: 58_100 / 31_000 });
    expect(chainCost([18_000], 0, null).shareOfReplacement).toBeNull();
  });
});

describe("warranties", () => {
  it("runs through the last day, which counts as zero days left", () => {
    const fixed = repair("W-1", "2026-10-01", "2026-10-02", { warranty: { laborDays: 30, partDays: 0 } });
    expect(liveWarranties([fixed], [], "2026-11-01")).toMatchObject([{ covers: "labor", until: "2026-11-01", daysLeft: 0 }]);
    expect(liveWarranties([fixed], [], "2026-11-02")).toEqual([]);
    expect(liveWarranties([fixed], [], "2026-10-01")).toEqual([]);
  });

  it("lists parts only when a part was fitted, and both of the maker's promises", () => {
    const partless = repair("W-1", "2026-12-01", "2026-12-02", { warranty: { laborDays: 0, partDays: 365 } });
    expect(liveWarranties([partless], [], "2026-12-08")).toEqual([]);
    expect(liveWarranties([], [fridge], "2026-12-08").map((w) => [w.covers, w.daysLeft])).toEqual([["labor", 0], ["parts", 1461]]);
  });

  it("cuts the list of the ones that end soon after the last asked day", () => {
    const live = liveWarranties([], [fridge], "2026-12-01");
    expect(endsWithin(live, "2026-12-01", 7)).toHaveLength(1);
    expect(endsWithin(live, "2026-12-01", 6)).toHaveLength(0);
  });

  it("looks at the appliance that stood there on that day", () => {
    const newer = { ...fridge, id: "new", installedOn: "2026-12-09" };
    expect(equipmentFor(order, [newer, fridge])?.id).toBe("e");
    expect(equipmentFor({ ...order, reportedAt: denver("2026-12-09 09:00") }, [fridge, newer])?.id).toBe("new");
  });
});

describe("the check at the moment of approval", () => {
  const estimate = (...lines: CostLine[]) => ({ lines, status: "approved", decidedBy: "rule" }) as Estimate;
  const check = (lines: CostLine[], over: Partial<CheckInput> = {}) =>
    checkInvoice({ invoice: { vendorId: "canyon", lines } as Invoice, order, estimate: estimate(...lines), repairs: [], ...over });
  const over = (code: string, cents: number, overCents: number) => ({ code, label: code, cents, usual: { medianCents: cents - overCents, lowCents: 0, highCents: 0 }, comparables: [], agreedUnitCents: null, overCents });
  const twice = [{ invoiceId: "A", number: "A", orderId: "W-9", receivedAt: denver("2026-12-01 09:00"), cents: 10_000, reason: "same_amount" as const }];

  it("claims from the maker through the last day of the warranty", () => {
    expect(check([labor(10_000), valve(5_000)], { equipment: fridge })).toMatchObject({ holdCents: 0, claimCents: 15_000, payCents: 15_000, needsReason: true, findings: [{ claimFromMaker: "Norhaven", warranty: { until: "2026-12-08", daysLeft: 0 } }] });
    const dayLater = { ...order, reportedAt: denver("2026-12-09 09:00") };
    expect(check([labor(10_000), valve(5_000)], { equipment: fridge, order: dayLater }).claimCents).toBe(5_000);
  });

  it("names the original job and the days left", () => {
    const covered = repair("W-1", "2026-09-28", "2026-09-29", { vendorId: "canyon", warranty: { laborDays: 90, partDays: 0 } });
    const result = check([labor(10_000)], { repairs: [covered] });
    expect(result.findings[0]).toMatchObject({ kind: "warranty", warranty: { orderId: "W-1", until: "2026-12-28", daysLeft: 20 } });
    expect(result.holdCents).toBe(10_000);
  });

  it("does not hold the same overcharge twice when it is also above the estimate", () => {
    const prices = [over("labor", 28_500, 9_500)];
    expect(check([labor(28_500)], { estimate: estimate(labor(19_000)), prices })).toMatchObject({ holdCents: 9_500, payCents: 19_000 });
    // An unapproved fee on top is still questioned in full.
    expect(check([labor(28_500), line("fee", "fee", 4_000)], { estimate: estimate(labor(28_500)), prices })).toMatchObject({ holdCents: 13_500, payCents: 19_000 });
  });

  it("frees an overcharge the manager lets go, but not the estimate", () => {
    const input = { estimate: estimate(labor(19_000)), prices: [over("labor", 28_500, 19_500)] };
    expect(check([labor(28_500)], input).payCents).toBe(9_000);
    expect(check([labor(28_500)], { ...input, letGo: ["price"] }).payCents).toBe(19_000);
    expect(check([labor(28_500)], { ...input, letGo: ["price", "over_estimate"] }).payCents).toBe(28_500);
  });

  it("pays nothing on a second bill, and never less than nothing after a credit", () => {
    expect(check([labor(10_000)], { duplicates: twice })).toMatchObject({ holdCents: 10_000, payCents: 0 });
    const withCredit = check([labor(10_000), credit(4_000)], { duplicates: twice });
    expect(withCredit).toMatchObject({ invoicedCents: 6_000, holdCents: 6_000, payCents: 0 });
    expect(withCredit.findings[0].cents).toBe(6_000);
  });

  it("lets a credit lower the bill without questioning it", () => {
    expect(check([labor(10_000), credit(4_000)], { estimate: estimate(labor(6_000)) })).toMatchObject({ findings: [], holdCents: 0, payCents: 6_000, needsReason: false });
  });

  it("passes an invoice for nothing", () => {
    expect(check([labor(0)])).toMatchObject({ findings: [], holdCents: 0, payCents: 0 });
  });
});

describe("the desk", () => {
  beforeEach(resetData);
  const invoice = async (id: string) => (await listInvoices()).find((i) => i.id === id)!;
  const approve = (id: string, note: string | null, letGo: Parameters<typeof decideInvoice>[1]["letGo"] = []) => decideInvoice(id, { action: "approve", letGo, note });

  it("shows an overpriced repair with the five jobs it is compared with", async () => {
    const { papers, check } = await invoice("I-1157");
    expect(papers.prices!.map((p) => [p.code, p.cents, p.usual?.medianCents, p.overCents])).toEqual([["service-call", 8_500, 8_500, 0], ["labor", 23_750, 9_500, 14_250], ["fill-valve", 7_900, 2_400, 5_500]]);
    expect(papers.prices![2].comparables.map((c) => c.orderId)).toEqual(["W-1161", "W-1042", "W-978", "W-931", "W-874"]);
    expect(check).toMatchObject({ holdCents: 19_750, payCents: 20_400 });
  });

  it("holds a rate above the card even without enough history", async () => {
    const [, hours] = (await invoice("I-1155")).papers.prices!;
    expect(hours).toMatchObject({ usual: null, comparables: [{ orderId: "W-1160" }], agreedUnitCents: 9_500, overCents: 4_500 });
  });

  it("approves a questioned invoice only with a reason, even when the money is held back", async () => {
    for (const id of ["I-1157", "I-1179", "I-1180", "I-1158", "I-1173-2"]) {
      await expect(approve(id, null), id).rejects.toMatchObject({ status: 400 });
      await expect(approve(id, "   "), id).rejects.toMatchObject({ status: 400 });
    }
    await approve("I-1157", "Paid at the usual price, the vendor agreed");
    expect(await invoice("I-1157")).toMatchObject({ status: "approved", approvedCents: 20_400, flags: ["price"], note: "Paid at the usual price, the vendor agreed" });
    await approve("I-1182", null);
    await decideInvoice("I-1158", { action: "hold", letGo: [], note: null });
  });

  it("takes in a paper bill and questions it at once", async () => {
    const id = await recordInvoice({ orderId: "W-1182", number: "LE 5120", lines: [labor(9_500)] });
    expect((await invoice(id)).check).toMatchObject({ holdCents: 9_500, payCents: 0 });
    expect((await invoice(id)).papers.duplicates).toMatchObject([{ invoiceId: "I-1182", reason: "same_number" }]);
    await expect(recordInvoice({ orderId: "W-1185", number: "X", lines: [labor(100)] })).rejects.toMatchObject({ status: 409 });
  });

  it("does not learn prices from an invoice that was paid in part", async () => {
    await approve("I-1155", "Paid at the agreed rate");
    await recordInvoice({ orderId: "W-1160", number: "CA-500", lines: [labor(9_500), line("drain-pump", "part", 9_600)] });
    const again = (await listInvoices()).find((i) => i.number === "CA-500")!;
    expect(again.papers.prices![0].comparables).toEqual([]);
  });

  it("puts the disposal that cost more than a new one first", async () => {
    const chains = await listRepeats();
    expect(chains[0]).toMatchObject({ orderId: "W-1181", spentCents: 36_000, pendingCents: 22_100, replacementCents: 31_000, sameVendorCameBack: true });
    expect(chains[0].repairs.map((r) => r.orderId)).toEqual(["W-1101", "W-1139", "W-1181"]);
    expect(chains.map((c) => c.orderId).sort()).toEqual(["W-1180", "W-1181", "W-1192"]);
    expect(chains.find((c) => c.orderId === "W-1180")).toMatchObject({ sameVendorCameBack: false });
  });

  it("lists warranties that end within the asked days", async () => {
    const { endingSoon } = await listWarranties(30);
    expect(endingSoon[0]).toMatchObject({ orderId: "W-1064", byName: "Foothill Heating", place: "Sherman House 310", until: "2026-12-21", daysLeft: 6 });
    expect(endingSoon.some((w) => w.source === "maker" && w.place === "Larimer Row 207")).toBe(true);
    expect(endingSoon.every((w) => w.daysLeft <= 30)).toBe(true);
    expect((await listWarranties(5)).endingSoon).toEqual([]);
  });

  it("warns about a warranty while the order is still open", async () => {
    expect((await getOrder("W-1185")).warranties).toMatchObject([{ source: "maker", covers: "labor", until: "2027-01-10", daysLeft: 30 }, { source: "maker", covers: "parts" }]);
    expect((await getOrder("W-1192")).warranties.map((w) => [w.orderId, w.covers])).toEqual([["W-1131", "labor"], ["W-1131", "parts"]]);
  });

  it("starts from a sample that follows the same rules", async () => {
    const approved = (await listInvoices()).filter((i) => i.status === "approved");
    expect(approved.filter((i) => i.check.needsReason && !i.note).map((i) => i.id)).toEqual([]);
    const { equipment, orders, buildings } = await readAll();
    for (const e of equipment) {
      expect(buildings.some((b) => b.id === e.buildingId)).toBe(true);
      if (e.orderId) expect(orders.some((o) => o.id === e.orderId && o.unit === e.unit && o.item === e.item)).toBe(true);
    }
  });
});

describe("what the routes accept", () => {
  it("takes a credit on an invoice, not on an estimate, and no total below zero", () => {
    expect(InvoiceLines.safeParse([labor(10_000), credit(4_000)].map((l) => ({ ...l, label: "Some line" }))).success).toBe(true);
    expect(InvoiceLines.safeParse([labor(1_000), credit(4_000)].map((l) => ({ ...l, label: "Some line" }))).success).toBe(false);
    expect(CostLines.safeParse([labor(10_000), credit(4_000)].map((l) => ({ ...l, label: "Some line" }))).success).toBe(false);
  });
});
