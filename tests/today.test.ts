import { beforeEach, describe, expect, it } from "vitest";
import { decideInvoice } from "@/lib/actions";
import { dayOf } from "@/lib/clock";
import { resetData } from "@/lib/db";
import { checkInvoice } from "@/lib/invoice-check";
import { lineNotes } from "@/lib/line-notes";
import { lineCents } from "@/lib/money";
import { listInvoices, listMonthTotals, listOrders } from "@/lib/views/manager";
import { billsToDecide, currentMonth, deskFigures, dueToday, openByTrade } from "@/lib/views/today";

beforeEach(resetData);

describe("the months of the year", () => {
  it("runs from January to the current month without a gap", async () => {
    const ids = [...(await listMonthTotals()), currentMonth(await listInvoices())].map((month) => month.id);
    expect(ids).toEqual(Array.from({ length: 12 }, (_, n) => `2026-${String(n + 1).padStart(2, "0")}`));
  });

  it("never shows less for a closed month than the bills we still have from it", async () => {
    const invoices = await listInvoices();
    for (const { id, billedCents, heldCents } of await listMonthTotals()) {
      const kept = invoices.filter((i) => dayOf(i.receivedAt).startsWith(id)).reduce((sum, i) => sum + i.check.invoicedCents, 0);
      expect(billedCents, id).toBeGreaterThanOrEqual(kept);
      expect(heldCents, id).toBeLessThan(billedCents);
    }
  });

  it("counts December from its bills, and following the check does not change it", async () => {
    const december = { id: "2026-12", billedCents: 971_200, heldCents: 127_550 };
    expect(currentMonth(await listInvoices())).toEqual(december);
    await decideInvoice("I-1178", { action: "approve", letGo: [], note: null });
    expect(currentMonth(await listInvoices())).toEqual(december);
  });
});

describe("the bills to decide", () => {
  it("leads with a bill that can be decided at once and ends with the clear ones", async () => {
    const bills = billsToDecide(await listInvoices());
    expect(bills.slice(0, 2).map((b) => b.id)).toEqual(["I-1178", "I-1179"]);
    expect(bills.slice(-2).every((b) => b.check.findings.length === 0)).toBe(true);
  });
});

describe("the work of today", () => {
  it("counts the open repairs, those that start today and the bills that wait", async () => {
    const figures = deskFigures(await listOrders(), billsToDecide(await listInvoices()), [{ id: "2026-11", billedCents: 20_000, heldCents: 5_000 }]);
    expect(figures).toMatchObject({ open: 11, startToday: 4, bills: 10, askedCents: 338_500, yearHeldCents: 5_000, yearShare: 0.25 });
  });

  it("puts the small kinds of work together", async () => {
    const shares = openByTrade(await listOrders());
    expect(shares.map(({ name, count }) => [name, count])).toEqual([["Plumbing", 5], ["Appliances", 2], ["Heating", 1], ["Other work", 3]]);
  });

  it("lists what must start before midnight, without the job that has begun", async () => {
    expect(dueToday(await listOrders()).map((order) => order.id)).toEqual(["W-1187", "W-1194", "W-1190", "W-1191"]);
  });
});

describe("the notes beside the lines", () => {
  const notesOf = async (id: string) => {
    const invoice = (await listInvoices()).find((i) => i.id === id)!;
    return Object.fromEntries([...lineNotes(invoice)].map(([code, note]) => [code, `${note.text}. ${note.source}`]));
  };

  it("say what was agreed and where that comes from", async () => {
    expect(await notesOf("I-1178")).toEqual({
      labor: "Agreed 2 h. Estimate, Dec 8",
      "after-hours-fee": "Work began at 1:10\u00a0PM. Work log, Dec 10",
    });
    expect((await notesOf("I-1157"))["fill-valve"]).toBe("Above the usual price. 5 jobs we paid for");
    expect((await notesOf("I-1155")).labor).toBe("Agreed $95 an hour. Rate card for 2026");
    expect((await notesOf("I-1173-2")).labor).toBe("Already billed on CP-3380. Came Dec 7");
    expect((await notesOf("I-1158")).labor).toBe("Norhaven owes us this. Installed Dec 8, 2025");
    expect((await notesOf("I-1181")).labor).toBe("They fixed this on Nov 12. Order W-1139");
  });

  it("show amounts that add up to what we pay", async () => {
    for (const invoice of billsToDecide(await listInvoices())) {
      const notes = lineNotes(invoice);
      const pay = invoice.papers.invoice.lines.reduce((sum, line) => sum + (notes.get(line.code)?.payCents ?? lineCents(line)), 0);
      expect(pay, invoice.id).toBe(invoice.check.payCents);
    }
  });

  it("stand beside every line that is in question", async () => {
    for (const invoice of billsToDecide(await listInvoices())) {
      const codes = new Set(invoice.check.findings.flatMap((f) => f.codes));
      expect([...lineNotes(invoice).keys()].sort()).toEqual([...codes].sort());
    }
  });
});

describe("a line accepted by the manager", () => {
  it("leaves the difference, and only that line does", async () => {
    const { papers } = (await listInvoices()).find((i) => i.id === "I-1178")!;
    expect(checkInvoice({ ...papers, accepted: ["labor"] })).toMatchObject({ payCents: 51_500, holdCents: 9_700, needsReason: true });
    expect(checkInvoice({ ...papers, accepted: ["labor", "after-hours-fee"] })).toMatchObject({ payCents: 61_200, holdCents: 0 });
  });

  it("works for a warranty and for a price too", async () => {
    const invoices = await listInvoices();
    const check = (id: string, accepted: string[]) => checkInvoice({ ...invoices.find((i) => i.id === id)!.papers, accepted });
    expect(check("I-1179", ["zone-valve"]).holdCents).toBe(39_300 - 11_800);
    expect(check("I-1158", ["evaporator-fan"]).claimCents).toBe(36_950 - 14_200);
    expect(check("I-1157", ["labor"]).holdCents).toBe(5_500);
  });

  it("needs a written reason on the server as well", async () => {
    await expect(decideInvoice("I-1178", { action: "approve", letGo: [], accepted: ["labor"], note: null })).rejects.toMatchObject({ status: 400 });
    await decideInvoice("I-1178", { action: "approve", letGo: [], accepted: ["labor"], note: "The wall had to be opened" });
    expect((await listInvoices()).find((i) => i.id === "I-1178")!.approvedCents).toBe(51_500);
  });
});
