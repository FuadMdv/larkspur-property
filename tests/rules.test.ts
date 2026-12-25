import { describe, expect, it } from "vitest";
import { decideApproval } from "@/lib/approval";
import { isAfterHours, rankVendors } from "@/lib/assign";
import { clockTime, dayOf, denver, formatDay, now } from "@/lib/clock";
import { readAll } from "@/lib/db";
import { apartmentsIn, locateUnit } from "@/lib/facts";
import { isLate, willBeLate } from "@/lib/progress";
import type { PastRepair } from "@/lib/history";
import type { CostLine, Vendor, WorkOrder } from "@/lib/types";
import { dangersIn, triage } from "@/lib/triage";

const line = (cents: number): CostLine => ({ code: "labor", label: "Labor", kind: "labor", quantity: 1, unitCents: cents });
const report = (over: Partial<Parameters<typeof triage>[0]>) => triage({ problem: "not_working", text: "", reportedAt: now(), oneBathroom: true, ...over });

describe("clock", () => {
  it("handles winter and summer time in Denver", () => {
    expect(denver("2026-12-15 10:20")).toBe("2026-12-15T17:20:00.000Z");
    expect(denver("2026-09-22 09:00")).toBe("2026-09-22T15:00:00.000Z");
    expect(formatDay(dayOf(now()))).toBe("Tue, Dec 15");
  });
});

describe("urgency", () => {
  it("gives a leak reported at 11:58 PM four hours, into the next day", () => {
    const { urgency, dueAt } = report({ problem: "active_leak", reportedAt: denver("2026-12-15 23:58") });
    expect(urgency).toBe("emergency");
    expect([dayOf(dueAt), clockTime(dueAt)]).toEqual(["2026-12-16", "03:58"]);
  });

  it("treats no heat as an emergency in winter only", () => {
    expect(report({ problem: "no_heat", reportedAt: denver("2026-04-30 23:30") }).urgency).toBe("emergency");
    expect(report({ problem: "no_heat", reportedAt: denver("2026-05-01 00:30") }).urgency).toBe("routine");
  });

  it("looks at the apartment: a blocked toilet is urgent when it is the only one", () => {
    expect(report({ problem: "toilet_blocked" }).urgency).toBe("urgent");
    expect(report({ problem: "toilet_blocked", oneBathroom: false }).urgency).toBe("routine");
  });

  it("catches danger in the tenant's own words even when the reading missed it", () => {
    expect(report({ problem: "drip", text: "small drip, and the ceiling is flooding" }).urgency).toBe("emergency");
    expect(dangersIn("There is no gas smell, the stove just will not light")).toEqual([]);
  });

  it("does not listen to a tenant who only calls it an emergency", () => {
    expect(report({ text: "THIS IS AN EMERGENCY, send someone now" }).urgency).toBe("routine");
  });
});

describe("owner's limit", () => {
  it("lets work at the limit start and stops one cent above it", () => {
    expect(decideApproval([line(50_000)], 50_000, false).status).toBe("approved");
    expect(decideApproval([line(50_001)], 50_000, false).status).toBe("waiting_owner");
  });

  it("bills tenant damage back and still asks the owner about the full price", () => {
    expect(decideApproval([line(60_000)], 50_000, true)).toEqual({ status: "waiting_owner", totalCents: 60_000, chargebackCents: 60_000 });
  });
});

describe("vendor choice", () => {
  const vendor = (id: string, over: Partial<Vendor> = {}): Vendor => ({
    id, name: id, trades: ["plumbing"], buildingIds: ["alder"], insuredUntil: "2027-01-31", afterHours: true, capacity: 2,
    warranty: { laborDays: 30, partDays: 90 }, ...over,
  });
  const order = { buildingId: "alder", unit: "4D", item: "toilet", urgency: "urgent", reportedAt: now() } as const;
  const rank = (vendors: Vendor[], over = {}) => rankVendors({ order, vendors, openJobs: {}, averageHours: { fast: 2, slow: 30 }, repairs: [], ...over });

  it("puts the fastest first, vendors without a record last, and leaves other trades out", () => {
    const names = rank([vendor("new"), vendor("slow"), vendor("fast"), vendor("electrician", { trades: ["electrical"] })]).map((v) => v.vendorId);
    expect(names).toEqual(["fast", "slow", "new"]);
  });

  it("refuses insurance that ended yesterday and accepts insurance that ends today", () => {
    const [today, yesterday] = rank([vendor("yesterday", { insuredUntil: "2026-12-14" }), vendor("today", { insuredUntil: "2026-12-15" })]);
    expect([today.vendorId, today.canTake]).toEqual(["today", true]);
    expect(yesterday).toMatchObject({ canTake: false, reason: "Insurance ended Dec 14" });
  });

  it("refuses the wrong building and a full schedule", () => {
    const reasons = rank([vendor("far", { buildingIds: ["evans"] }), vendor("full")], { openJobs: { full: 2 } }).map((v) => v.reason);
    expect(reasons).toEqual(expect.arrayContaining(["Does not serve this building", "Full, 2 open jobs"]));
  });

  it("needs an after-hours line for an emergency at night, not for an urgent job", () => {
    const at = denver("2026-12-15 23:58");
    const day = [vendor("day", { afterHours: false })];
    expect(rank(day, { at, order: { ...order, urgency: "emergency" } })[0].canTake).toBe(false);
    expect(rank(day, { at })[0].canTake).toBe(true);
    expect([isAfterHours(denver("2026-12-12 12:00")), isAfterHours(now())]).toEqual([true, false]);
  });

  it("sends the job back to the vendor whose warranty still covers it", () => {
    const repair: PastRepair = { orderId: "W-1", vendorId: "slow", buildingId: "alder", unit: "4D", item: "toilet", summary: "", reportedAt: denver("2026-11-19 09:00"), finishedAt: denver("2026-11-20 12:00"), lines: [], paidCents: 0, warranty: { laborDays: 30, partDays: 0 } };
    const [first] = rank([vendor("fast"), vendor("slow")], { repairs: [repair] });
    expect(first.vendorId).toBe("slow");
    expect(first.reason).toContain("under warranty until Dec 20");
  });
});

describe("apartment numbers", () => {
  it("finds the floor and the door in every way buildings number them", () => {
    expect([locateUnit("3B"), locateUnit("512"), locateUnit("8")]).toEqual([{ floor: 3, door: 2 }, { floor: 5, door: 12 }, { floor: 1, door: 8 }]);
  });
  it("adds up to 600 apartments, and every request is at a door that exists", async () => {
    const data = await readAll();
    expect(data.buildings).toHaveLength(14);
    expect(data.buildings.reduce((sum, b) => sum + apartmentsIn(b), 0)).toBe(600);
    for (const tenant of data.tenants) {
      const { floor, door } = locateUnit(tenant.unit);
      expect(data.buildings.find((b) => b.id === tenant.buildingId)!.floors[floor - 1], tenant.id).toBeGreaterThanOrEqual(door);
    }
  });
});

describe("deadlines", () => {
  const order = { dueAt: denver("2026-12-15 12:00"), startedAt: null, finishedAt: null, closedReason: null, visit: null } as WorkOrder;
  it("is late only after the deadline and only while work has not started", () => {
    expect(isLate(order, denver("2026-12-15 12:00"))).toBe(false);
    expect(isLate(order, denver("2026-12-15 12:01"))).toBe(true);
    expect(isLate({ ...order, startedAt: denver("2026-12-15 11:59") }, denver("2026-12-16 09:00"))).toBe(false);
  });
  it("warns when the visit is booked after the deadline", () => {
    expect(willBeLate({ ...order, visit: { from: denver("2026-12-15 13:00"), to: denver("2026-12-15 14:00") } }, now())).toBe(true);
  });
});
