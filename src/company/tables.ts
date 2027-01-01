import { SAMPLE_NOW, ZONE, dayOf, now } from "@/lib/clock";
import { createSampleData, type Tables } from "@/lib/seed";
import { SAMPLE_PEOPLE } from "@/lib/seed/people";
import type { Db } from "@/lib/shared-state";
import type { Equipment, Tenant, Vendor, WorkOrder } from "@/lib/types";
import { moveDates } from "./example";
import { uuidOf } from "./ids";
import { fillTables, insertRows, type CompanyTables, type Row } from "./table-state";

/** Postgres writes "2026-12-15T10:20:00-07:00". The app compares moments as texts, so they all have to end in Z. */
const instant = (value: unknown) => (value === null ? null : new Date(String(value)).toISOString());

/** How the office's data lies in the tables of supabase/migrations. */
export const companyTables: CompanyTables<Tables> = {
  timeZone: ZONE,
  tables: [
    { name: "owners", key: ["id"], rows: ({ owners }) => owners.map(({ id, name, contact, email }) => ({ id, name, contact, email })) },
    {
      name: "buildings", key: ["id"],
      rows: ({ buildings }) => buildings.map(({ id, name, street, district, ownerId, floors }) => ({ id, name, street, district, owner_id: ownerId, floors })),
    },
    {
      name: "building_terms", key: ["building_id"],
      rows: ({ buildings }) => buildings.map((one) => ({ building_id: one.id, approval_limit_cents: one.approvalLimitCents, monthly_budget_cents: one.monthlyBudgetCents })),
    },
    {
      name: "tenants", key: ["id"],
      rows: ({ tenants }) => tenants.map(({ id, name, buildingId, unit, oneBathroom }) => ({ id, name, building_id: buildingId, unit, one_bathroom: oneBathroom })),
    },
    {
      name: "vendors", key: ["id"],
      rows: ({ vendors }) => vendors.map((one) => ({
        id: one.id, name: one.name, trades: one.trades, building_ids: one.buildingIds, insured_until: one.insuredUntil, after_hours: one.afterHours,
        capacity: one.capacity, labor_warranty_days: one.warranty.laborDays, part_warranty_days: one.warranty.partDays,
      })),
    },
    {
      name: "vendor_rates", key: ["id"],
      rows: ({ rates }) => rates.map(({ id, vendorId, code, afterHours, unitCents }) => ({ id, vendor_id: vendorId, code, after_hours: afterHours, unit_cents: unitCents })),
    },
    {
      name: "orders", key: ["id"],
      rows: ({ orders }) => orders.map((one) => ({
        id: one.id, tenant_id: one.tenantId, building_id: one.buildingId, unit: one.unit, item: one.item, problem: one.problem, summary: one.summary,
        message: one.message, location: one.location, may_enter: one.mayEnter, pets: one.pets, photo: one.photo, source: one.source,
        reported_at: one.reportedAt, urgency: one.urgency, urgency_reason: one.urgencyReason, due_at: one.dueAt, tenant_caused: one.tenantCaused,
        vendor_id: one.vendorId, visit_from: one.visit?.from ?? null, visit_to: one.visit?.to ?? null,
        started_at: one.startedAt, finished_at: one.finishedAt, closed_reason: one.closedReason,
      })),
    },
    {
      name: "estimates", key: ["id"],
      rows: ({ estimates }) => estimates.map((one) => ({
        id: one.id, order_id: one.orderId, vendor_id: one.vendorId, lines: one.lines, sent_at: one.sentAt, status: one.status,
        owner_asked_at: one.ownerAskedAt, decided_at: one.decidedAt, decided_by: one.decidedBy,
      })),
    },
    {
      name: "invoices", key: ["id"],
      rows: ({ invoices }) => invoices.map((one) => ({
        id: one.id, number: one.number, order_id: one.orderId, vendor_id: one.vendorId, lines: one.lines, received_at: one.receivedAt, status: one.status,
        approved_cents: one.approvedCents, decided_at: one.decidedAt, note: one.note, flags: one.flags,
      })),
    },
    { name: "events", key: ["id"], rows: ({ events }) => events.map(({ id, orderId, at, actor, text }) => ({ id, order_id: orderId, at, actor, text })) },
    {
      name: "equipment", key: ["id"],
      rows: ({ equipment }) => equipment.map((one) => ({
        id: one.id, building_id: one.buildingId, unit: one.unit, item: one.item, maker: one.maker, model: one.model, installed_on: one.installedOn,
        labor_until: one.laborUntil, parts_until: one.partsUntil, replacement_cents: one.replacementCents, order_id: one.orderId,
      })),
    },
    { name: "month_totals", key: ["id"], rows: ({ monthTotals }) => monthTotals.map(({ id, billedCents, heldCents }) => ({ id, billed_cents: billedCents, held_cents: heldCents })) },
  ],

  open(rows) {
    const terms = new Map(rows.building_terms.map((row) => [row.building_id, row]));
    return {
      owners: rows.owners as Tables["owners"],
      buildings: rows.buildings.map((row) => ({
        id: row.id, name: row.name, street: row.street, district: row.district, floors: row.floors, ownerId: row.owner_id,
        approvalLimitCents: terms.get(row.id)?.approval_limit_cents ?? 0, monthlyBudgetCents: terms.get(row.id)?.monthly_budget_cents ?? 0,
      })) as Tables["buildings"],
      tenants: rows.tenants.map((row) => ({ id: row.id, name: row.name, buildingId: row.building_id, unit: row.unit, oneBathroom: row.one_bathroom })) as Tenant[],
      vendors: rows.vendors.map((row) => ({
        id: row.id, name: row.name, trades: row.trades, buildingIds: row.building_ids, insuredUntil: row.insured_until, afterHours: row.after_hours,
        capacity: row.capacity, warranty: { laborDays: row.labor_warranty_days, partDays: row.part_warranty_days },
      })) as Vendor[],
      rates: rows.vendor_rates.map((row) => ({ id: row.id, vendorId: row.vendor_id, code: row.code, afterHours: row.after_hours, unitCents: row.unit_cents })) as Tables["rates"],
      orders: rows.orders.map(openOrder),
      estimates: rows.estimates.map((row) => ({
        id: row.id, orderId: row.order_id, vendorId: row.vendor_id, lines: row.lines, sentAt: instant(row.sent_at), status: row.status,
        ownerAskedAt: instant(row.owner_asked_at), decidedAt: instant(row.decided_at), decidedBy: row.decided_by,
      })) as Tables["estimates"],
      invoices: rows.invoices.map((row) => ({
        id: row.id, number: row.number, orderId: row.order_id, vendorId: row.vendor_id, lines: row.lines, receivedAt: instant(row.received_at), status: row.status,
        approvedCents: row.approved_cents, decidedAt: instant(row.decided_at), note: row.note, flags: row.flags,
      })) as Tables["invoices"],
      events: rows.events.map((row) => ({ id: row.id, orderId: row.order_id, at: instant(row.at), actor: row.actor, text: row.text })) as Tables["events"],
      equipment: rows.equipment.map((row) => ({
        id: row.id, buildingId: row.building_id, unit: row.unit, item: row.item, maker: row.maker, model: row.model, installedOn: row.installed_on,
        laborUntil: row.labor_until, partsUntil: row.parts_until, replacementCents: row.replacement_cents, orderId: row.order_id,
      })) as Equipment[],
      monthTotals: rows.month_totals.map((row) => ({ id: row.id, billedCents: row.billed_cents, heldCents: row.held_cents })) as Tables["monthTotals"],
    };
  },
};

const openOrder = (row: Row) => ({
  id: row.id, tenantId: row.tenant_id, buildingId: row.building_id, unit: row.unit, item: row.item, problem: row.problem, summary: row.summary,
  message: row.message, location: row.location, mayEnter: row.may_enter, pets: row.pets, photo: row.photo, source: row.source,
  reportedAt: instant(row.reported_at), urgency: row.urgency, urgencyReason: row.urgency_reason, dueAt: instant(row.due_at), tenantCaused: row.tenant_caused,
  vendorId: row.vendor_id, visit: row.visit_from && { from: instant(row.visit_from), to: instant(row.visit_to) },
  startedAt: instant(row.started_at), finishedAt: instant(row.finished_at), closedReason: row.closed_reason,
}) as WorkOrder;

export async function addExample(db: Db) {
  const people = Object.entries(SAMPLE_PEOPLE).map(([role, { id, name }]) => ({ id: uuidOf(id), name, role, record_id: role === "manager" ? null : id }));
  await fillTables(db, companyTables, moveDates(createSampleData(), dayOf(SAMPLE_NOW), dayOf(now())));
  await insertRows(db.query, "people", people);
}
