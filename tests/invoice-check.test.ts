import { describe, expect, it } from "vitest";
import { denver } from "@/lib/clock";
import type { PastRepair } from "@/lib/history";
import { checkInvoice } from "@/lib/invoice-check";
import type { CostLine, Estimate, Invoice, WorkOrder } from "@/lib/types";

const labor = (hours: number, cents = 10_000): CostLine => ({ code: "labor", label: "Labor", kind: "labor", quantity: hours, unitCents: cents });
const valve = (cents: number): CostLine => ({ code: "valve", label: "Valve", kind: "part", quantity: 1, unitCents: cents });
const travel: CostLine = { code: "travel", label: "Travel", kind: "fee", quantity: 1, unitCents: 4_000 };

const order = { id: "W-9", buildingId: "alder", unit: "2B", item: "shower", reportedAt: denver("2026-12-01 09:00"), startedAt: null, finishedAt: null } as WorkOrder;
const estimateOf = (...lines: CostLine[]) => ({ lines, status: "approved" }) as Estimate;
const invoiceOf = (...lines: CostLine[]) => ({ vendorId: "canyon", lines }) as Invoice;
const repair = (over: Partial<PastRepair> = {}): PastRepair => ({
  orderId: "W-1", vendorId: "canyon", buildingId: "alder", unit: "2B", item: "shower", summary: "Replaced the valve", reportedAt: denver("2026-08-31 09:00"), finishedAt: denver("2026-09-02 12:00"),
  lines: [labor(1), valve(8_000)], paidCents: 18_000, warranty: { laborDays: 90, partDays: 365 }, ...over,
});
const check = (invoice: Invoice, estimate: Estimate | undefined, repairs: PastRepair[] = []) => checkInvoice({ invoice, order, estimate, repairs });

describe("invoice check", () => {
  it("passes an invoice that matches or stays below the estimate", () => {
    const result = check(invoiceOf(labor(1)), estimateOf(labor(1.5)));
    expect(result).toMatchObject({ findings: [], holdCents: 0, payCents: 10_000 });
    expect(result.lines[0].note).toBe("1 h instead of 1.5 h");
  });

  it("holds exactly the amount above the estimate and names the added line", () => {
    const result = check(invoiceOf(labor(3), travel), estimateOf(labor(2)));
    expect(result).toMatchObject({ holdCents: 14_000, payCents: 20_000 });
    expect(result.findings[0]).toMatchObject({ kind: "over_estimate", cents: 14_000 });
    expect(result.lines[1].note).toBe("Not in the estimate");
  });

  it("lets a cheaper line make up for a more expensive one", () => {
    expect(check(invoiceOf(labor(1), valve(9_000)), estimateOf(labor(1.1), valve(8_000))).findings).toEqual([]);
  });

  it("questions the whole invoice when nobody approved an estimate", () => {
    const waiting = { ...estimateOf(labor(1)), status: "waiting_owner" } as Estimate;
    expect(check(invoiceOf(labor(1)), waiting)).toMatchObject({ holdCents: 10_000, payCents: 0 });
    expect(check(invoiceOf(labor(1)), undefined).holdCents).toBe(10_000);
  });

  it("covers labor through the last day of the warranty and not a day longer", () => {
    // September 2 plus 90 days is December 1, the day the problem was reported.
    expect(check(invoiceOf(labor(1)), estimateOf(labor(1)), [repair()]).holdCents).toBe(10_000);
    const dayEarlier = repair({ finishedAt: denver("2026-09-01 12:00") });
    expect(check(invoiceOf(labor(1)), estimateOf(labor(1)), [dayEarlier]).holdCents).toBe(0);
  });

  it("covers a part only when the same part was fitted before", () => {
    const old = repair({ finishedAt: denver("2026-02-01 12:00") });
    expect(check(invoiceOf(labor(1), valve(8_000)), estimateOf(labor(1), valve(8_000)), [old]).holdCents).toBe(8_000);
    const other = { ...valve(8_000), code: "gasket" };
    expect(check(invoiceOf(other), estimateOf(other), [old]).holdCents).toBe(0);
  });

  it("ignores repairs of another thing or in another apartment", () => {
    const others = [repair({ item: "toilet" }), repair({ unit: "2C" })];
    expect(check(invoiceOf(labor(1)), estimateOf(labor(1)), others).findings).toEqual([]);
  });

  it("claims from the earlier vendor instead of holding the new vendor's money", () => {
    const result = check(invoiceOf(labor(1), travel), estimateOf(labor(1), travel), [repair({ vendorId: "foothill" })]);
    expect(result).toMatchObject({ holdCents: 0, claimCents: 10_000, payCents: 14_000 });
    expect(result.findings[0].claimFromVendorId).toBe("foothill");
  });

  it("questions labor on a repeat repair, and only for the vendor whose fix did not hold", () => {
    const noWarranty = { warranty: { laborDays: 0, partDays: 0 }, finishedAt: denver("2026-11-10 12:00") };
    const same = check(invoiceOf(labor(1), valve(8_000)), estimateOf(labor(1), valve(8_000)), [repair(noWarranty)]);
    expect(same).toMatchObject({ holdCents: 10_000, payCents: 8_000 });
    const other = check(invoiceOf(labor(1)), estimateOf(labor(1)), [repair({ ...noWarranty, vendorId: "foothill" })]);
    expect(other.findings).toMatchObject([{ kind: "repeat", cents: 0 }]);
    expect(other.holdCents).toBe(0);
  });

  it("counts a line once when several checks question it", () => {
    // Labor is under warranty, a repeat and over the estimate at the same time; travel was never approved.
    const recent = repair({ finishedAt: denver("2026-11-10 12:00") });
    const result = check(invoiceOf(labor(3), travel), estimateOf(labor(2)), [recent]);
    expect(result.findings.map((f) => f.kind)).toEqual(["warranty", "repeat", "over_estimate"]);
    expect(result).toMatchObject({ holdCents: 34_000, payCents: 0 });
  });

  it("frees only the money of a finding the manager lets go", () => {
    const recent = repair({ finishedAt: denver("2026-11-10 12:00") });
    const papers = { invoice: invoiceOf(labor(2), travel), order, estimate: estimateOf(labor(2)), repairs: [recent] };
    // Labor stays held by the warranty; the travel fee is let go.
    expect(checkInvoice({ ...papers, letGo: ["over_estimate"] })).toMatchObject({ holdCents: 20_000, payCents: 4_000 });
    expect(checkInvoice({ ...papers, letGo: ["warranty", "repeat", "over_estimate"] })).toMatchObject({ holdCents: 0, payCents: 24_000 });
  });
});
