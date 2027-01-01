import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { endSession, saveAccount, signIn, staffOf } from "@/company/accounts";
import { moveDates } from "@/company/example";
import { migrate } from "@/company/migrate";
import { tableState } from "@/company/table-state";
import { addExample, companyTables } from "@/company/tables";
import { answerEstimate, assignVendor, bookVisit, createOrder, finishWork, sendEstimate, sendInvoice, startWork } from "@/lib/actions";
import { addHours, now } from "@/lib/clock";
import { currentEstimate } from "@/lib/facts";
import { readAll } from "@/lib/db";
import { createSampleData, type Tables } from "@/lib/seed";
import type { Db } from "@/lib/shared-state";
import { getOrder } from "@/lib/views/manager";
import { openEmptyDatabase } from "./empty-database";

/** Eleven weeks after the day of the sample, on the same weekday. */
const TODAY = "2027-03-02";
let db: Db;
let example: Tables;

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(`${TODAY}T17:20:00Z`) });
  db = await openEmptyDatabase();
  Object.assign(globalThis, { companyDatabase: db });
  vi.stubEnv("COMPANY_DATABASE_URL", "the database above");
  await addExample(db);
  example = moveDates(createSampleData(), "2026-12-15", TODAY);
});
afterAll(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("the office's own tables", () => {
  it("get each migration once", async () => {
    expect(await migrate(db, async (sql) => { if (sql.includes("insert into applied_migrations")) throw new Error("ran again"); })).toEqual([]);
  });

  it("give back everything the example put in, moved to this week", async () => {
    const read = await readAll();
    for (const table of Object.keys(example) as (keyof Tables)[]) expect(read[table], table).toEqual(example[table]);
  });

  it("carry a repair from the tenant's message to the vendor's invoice", async () => {
    const id = await createOrder({
      tenantId: "tejon-3B", message: "The kitchen faucet drips all day.", item: "kitchen_faucet", problem: "drip", summary: "Kitchen faucet drips",
      location: "Kitchen", mayEnter: true, pets: null, photo: null, source: "Tenant page",
    });
    const vendor = (await getOrder(id)).vendorChoices.find(({ canTake }) => canTake)!.vendorId;
    await assignVendor(id, vendor);
    await bookVisit(id, vendor, { from: addHours(now(), 2), to: addHours(now(), 4) });
    await sendEstimate(id, vendor, [{ code: "labor", label: "Labor", kind: "labor", quantity: 1, unitCents: 9_900 }]);
    expect(currentEstimate(await readAll(), id)?.status).toBe("approved");
    await startWork(id, vendor);
    await finishWork(id, vendor, "Replaced the cartridge");
    await sendInvoice(id, vendor, "T-1", [{ code: "labor", label: "Labor", kind: "labor", quantity: 1, unitCents: 9_900 }]);
    const [row] = await db.query("select status::text, lines->0->>'unitCents' as cents from invoices where order_id = $1", [id]);
    expect(row).toEqual({ status: "to_check", cents: "9900" });
  });

  it("let an owner answer only for their own building", async () => {
    const waiting = (await readAll()).estimates.find(({ status, ownerAskedAt }) => status === "waiting_owner" && ownerAskedAt)!;
    await expect(answerEstimate("somebody-else", waiting.id, true)).rejects.toThrow("This estimate does not exist.");
    await answerEstimate("milenine", waiting.id, true);
    await expect(answerEstimate("milenine", waiting.id, true)).rejects.toThrow(/not waiting/);
  });

  it("refuse to rewrite the history, whoever asks", async () => {
    await expect(tableState(db, companyTables).change((data) => { data.events[0] = { ...data.events[0], text: "Something else" }; })).rejects.toThrow(/only be added to/);
  });

  it("lose nothing when several people save at once", async () => {
    const before = (await readAll()).monthTotals.length;
    await Promise.all(["2025-01", "2025-02", "2025-03"].map((id) => tableState(db, companyTables).change((data) => void data.monthTotals.push({ id, billedCents: 1, heldCents: 0 }))));
    expect((await readAll()).monthTotals).toHaveLength(before + 3);
  });
});

describe("sign-in", () => {
  const PASSWORD = "a long test password";
  const EMAIL = "somebody@company.example";
  let staffId: string;
  beforeAll(async () => {
    staffId = String((await db.query("select id from people order by name limit 1"))[0].id);
    await saveAccount(db, staffId, "Somebody@Company.example", PASSWORD);
  });

  it("opens a session, keeps only its hash and ends it", async () => {
    const token = await signIn(db, EMAIL, PASSWORD);
    expect((await staffOf(db, token))?.id).toBe(staffId);
    expect(await db.query("select 1 from sessions where token_hash = $1", [token])).toEqual([]);
    await endSession(db, token);
    expect(await staffOf(db, token)).toBeNull();
  });

  it("answers the same to a wrong password and an unknown email, and refuses a short password", async () => {
    for (const email of [EMAIL, "nobody@company.example"]) await expect(signIn(db, email, "wrong")).rejects.toThrow("The email or the password is wrong.");
    await expect(saveAccount(db, staffId, EMAIL, "short")).rejects.toThrow(/12 characters/);
  });

  it("locks the account after five wrong tries, and a new password opens it and ends old sessions", async () => {
    const token = await signIn(db, EMAIL, PASSWORD);
    await Promise.allSettled(Array.from({ length: 8 }, () => signIn(db, EMAIL, "wrong")));
    await expect(signIn(db, EMAIL, PASSWORD)).rejects.toThrow(/Too many tries/);
    await saveAccount(db, staffId, EMAIL, PASSWORD);
    expect(await staffOf(db, token)).toBeNull();
    await signIn(db, EMAIL, PASSWORD);
  });
});
