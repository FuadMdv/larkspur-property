import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

// The real migration in a real Postgres that runs inside the test.
const db = new PGlite();
type Claims = { app_role?: string; person_id?: string; order_id?: string };

/** Runs one query as a signed-in person, the way Supabase does it. */
const rowsFor = (claims: Claims, query: string) =>
  db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(claims)]);
    await tx.exec("set local role authenticated");
    return (await tx.query<Record<string, unknown>>(query)).rows;
  });
const idsFor = async (claims: Claims, table: string) => (await rowsFor(claims, `select id from ${table} order by id`)).map((row) => row.id);

const manager = { app_role: "manager", person_id: "maya" };
const tenant = { app_role: "tenant", person_id: "alder-4D" };
const owner = { app_role: "owner", person_id: "beckett" };
const vendor = { app_role: "vendor", person_id: "canyon", order_id: "W-1" };

beforeAll(async () => {
  await db.exec("create role authenticated nologin");
  for (const file of ["0001_maintenance", "0002_invoice_control", "0003_month_totals"]) await db.exec(readFileSync(new URL(`../supabase/migrations/${file}.sql`, import.meta.url), "utf8"));
  await db.exec(`
    insert into owners values ('beckett', 'Beckett', 'Dana', 'dana@beckett.example'), ('nakagawa', 'Nakagawa', 'Iris', 'iris@nakagawa.example');
    insert into buildings values ('alder', 'Alder Court', 'Pearl Street', 'Capitol Hill', 'beckett', '{13,13}'), ('tejon', 'Tejon Flats', 'Tejon Street', 'Highland', 'nakagawa', '{10,12}');
    insert into building_terms values ('alder', 75000, 160000), ('tejon', 50000, 140000);
    insert into tenants values ('alder-4D', 'Rowan', 'alder', '4D'), ('alder-2B', 'Nadia', 'alder', '2B'), ('tejon-3B', 'Elena', 'tejon', '3B');
    insert into vendors values ('canyon', 'Canyon', '{plumbing}', '{alder,tejon}', '2027-03-31', true, 5, 90, 365), ('foothill', 'Foothill', '{heating}', '{tejon}', '2027-03-31', true, 5, 90, 365);
    insert into orders (id, tenant_id, building_id, unit, item, problem, summary, message, may_enter, source, reported_at, urgency, urgency_reason, due_at, vendor_id)
    select o.id, o.tenant, o.building, o.unit, 'pipe', 'active_leak', 'Leak', 'Leak', true, 'Phone', '2026-12-15 15:00Z', 'emergency', 'leak', '2026-12-15 19:00Z', o.vendor
    from (values ('W-1', 'alder-4D', 'alder', '4D', 'canyon'), ('W-2', 'alder-2B', 'alder', '2B', 'canyon'), ('W-3', 'tejon-3B', 'tejon', '3B', 'foothill')) as o (id, tenant, building, unit, vendor);
    insert into estimates (id, order_id, vendor_id, lines, sent_at, status) values
      ('Q-1', 'W-1', 'canyon', '[{"code":"labor"}]', '2026-12-15 16:00Z', 'approved'), ('Q-2', 'W-2', 'canyon', '[{"code":"labor"}]', '2026-12-15 16:00Z', 'waiting_owner'), ('Q-3', 'W-3', 'foothill', '[{"code":"labor"}]', '2026-12-15 16:00Z', 'approved');
    insert into vendor_rates values ('R-1', 'canyon', 'labor', false, 9500), ('R-2', 'foothill', 'labor', false, 9000);
    insert into equipment values ('A-1', 'alder', '4D', 'fridge', 'Norhaven', 'NR-18', '2025-12-08', '2026-12-08', '2026-12-08', 89000, null), ('A-2', 'tejon', '3B', 'fridge', 'Norhaven', 'NR-18', '2025-12-08', '2026-12-08', '2026-12-08', 89000, null);
    insert into month_totals values ('2026-11', 1694000, 278000);
    insert into events values ('E-1', 'W-1', '2026-12-15 15:00Z', 'Tenant', 'Reported');
  `);
}, 60_000);

describe("who sees what in the database", () => {
  it("shows a tenant only their own requests, not the neighbor's", async () => {
    expect(await idsFor(tenant, "orders")).toEqual(["W-1"]);
    expect(await idsFor(tenant, "tenants")).toEqual(["alder-4D"]);
  });

  it("shows a tenant no money, limits or history", async () => {
    for (const table of ["estimates", "invoices", "events", "vendors", "owners", "equipment", "vendor_rates"]) expect(await idsFor(tenant, table), table).toEqual([]);
    expect(await rowsFor(tenant, "select * from building_terms")).toEqual([]);
  });

  it("shows an owner only their own buildings", async () => {
    expect(await idsFor(owner, "buildings")).toEqual(["alder"]);
    expect(await idsFor(owner, "orders")).toEqual(["W-1", "W-2"]);
    expect(await rowsFor(owner, "select building_id from building_terms")).toEqual([{ building_id: "alder" }]);
  });

  it("opens one job to a vendor link and hides the owner's limit", async () => {
    expect(await idsFor(vendor, "orders")).toEqual(["W-1"]);
    expect(await idsFor(vendor, "estimates")).toEqual(["Q-1"]);
    expect(await idsFor(vendor, "tenants")).toEqual(["alder-4D"]);
    expect(await rowsFor(vendor, "select * from building_terms")).toEqual([]);
    expect(await idsFor({ ...vendor, order_id: "W-3" }, "orders")).toEqual([]);
  });

  it("shows the manager everything and a token without a role nothing", async () => {
    expect(await idsFor(manager, "orders")).toEqual(["W-1", "W-2", "W-3"]);
    expect(await idsFor({}, "orders")).toEqual([]);
    expect(await idsFor({}, "buildings")).toEqual([]);
  });

  it("shows a vendor only their own rates, and an owner none", async () => {
    expect(await idsFor(vendor, "vendor_rates")).toEqual(["R-1"]);
    expect(await idsFor(owner, "vendor_rates")).toEqual([]);
    expect(await idsFor(manager, "vendor_rates")).toEqual(["R-1", "R-2"]);
  });

  it("shows equipment to the owner of the building, not to vendors or strangers", async () => {
    expect(await idsFor(owner, "equipment")).toEqual(["A-1"]);
    expect(await idsFor(vendor, "equipment")).toEqual([]);
    expect(await idsFor({}, "equipment")).toEqual([]);
    expect(await idsFor(manager, "equipment")).toEqual(["A-1", "A-2"]);
  });

  it("shows the totals of the company to the manager only", async () => {
    expect(await idsFor(manager, "month_totals")).toEqual(["2026-11"]);
    for (const claims of [owner, tenant, vendor, {}]) expect(await idsFor(claims, "month_totals")).toEqual([]);
  });

  it("lets nobody write past the server", async () => {
    await expect(rowsFor(manager, "update orders set summary = 'Changed'")).rejects.toThrow(/permission denied/);
    await expect(rowsFor(manager, "update vendor_rates set unit_cents = 1")).rejects.toThrow(/permission denied/);
    await expect(rowsFor(manager, "delete from equipment")).rejects.toThrow(/permission denied/);
  });
});

describe("rules the database keeps", () => {
  it("never changes or deletes history", async () => {
    await expect(db.exec("update events set text = 'Other'")).rejects.toThrow(/only be added/);
    await expect(db.exec("delete from events")).rejects.toThrow(/only be added/);
  });

  it("refuses to start work before the estimate is approved", async () => {
    await expect(db.exec("update orders set started_at = now() where id = 'W-2'")).rejects.toThrow(/approved estimate/);
    await db.exec("update orders set started_at = '2026-12-15 17:00Z' where id = 'W-1'");
  });

  it("keeps one current estimate per order", async () => {
    await expect(db.exec(`insert into estimates (id, order_id, vendor_id, lines, sent_at, status) values ('Q-4', 'W-1', 'canyon', '[{"code":"labor"}]', now(), 'approved')`)).rejects.toThrow(/one_current_estimate/);
  });

  it("approves a questioned invoice only with a written reason", async () => {
    const add = (id: string, flags: string, note: string | null) =>
      db.query("insert into invoices (id, number, order_id, vendor_id, lines, received_at, status, approved_cents, decided_at, flags, note) values ($1, $1, 'W-1', 'canyon', '[{\"code\":\"labor\"}]', now(), 'approved', 100, now(), $2, $3)", [id, flags, note]);
    await expect(add("I-1", "{warranty}", null)).rejects.toThrow(/questioned_needs_reason/);
    await expect(add("I-1", "{over_estimate,price}", "   ")).rejects.toThrow(/questioned_needs_reason/);
    await expect(add("I-1", "{made_up}", "A reason")).rejects.toThrow(/flags/);
    await add("I-1", "{warranty}", "Another part had failed");
    await add("I-2", "{over_estimate}", null);
  });

  it("stores a second bill for one job, so it can be questioned", async () => {
    await db.exec(`insert into invoices (id, number, order_id, vendor_id, lines, received_at) values ('I-3', 'I-1', 'W-1', 'canyon', '[{"code":"labor"}]', now())`);
    expect(await idsFor(vendor, "invoices")).toEqual(["I-1", "I-2", "I-3"]);
  });
});
