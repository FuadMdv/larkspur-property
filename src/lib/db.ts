import { companyDatabase } from "@/company/database";
import { tableState } from "@/company/table-state";
import { companyTables } from "@/company/tables";
import { createSampleData, type Tables } from "./seed";
import { database, isPublicDemo, postgresState, type SharedState } from "./shared-state";

// The only file that touches stored data. With a company database the same four functions work on the tables in
// supabase/migrations, see src/company. The data sits on globalThis because Next loads this module once for pages and once for API routes.
const shared = globalThis as typeof globalThis & { larkspurTables?: Tables; larkspurState?: SharedState<Tables> };

/** The state all servers share, or null when everything stays in this server's memory. */
function sharedTables(): SharedState<Tables> | null {
  const company = companyDatabase();
  if (company) return (shared.larkspurState ??= tableState(company, companyTables));
  const db = database();
  return db && (shared.larkspurState ??= postgresState(db, createSampleData));
}

/** The public demo is open to strangers, so nobody can put a photo there for others to see. */
export const acceptsPhotos = () => !isPublicDemo();

const inMemory = () => (shared.larkspurTables ??= createSampleData());

async function change(work: (tables: Tables) => void): Promise<void> {
  const state = sharedTables();
  if (state) await state.change(work);
  else work(inMemory());
}

export type Snapshot = Tables;

/** Everything, copied, so a caller cannot change stored rows by accident. */
export async function readAll(): Promise<Snapshot> {
  return sharedTables()?.read() ?? structuredClone(inMemory());
}

export async function insert<T extends keyof Tables>(table: T, row: Tables[T][number]): Promise<void> {
  await change((tables) => void (tables[table] as (typeof row)[]).push(structuredClone(row)));
}

/** The history is only ever added to, so events cannot be updated. */
export async function update<T extends Exclude<keyof Tables, "events">>(table: T, id: string, changed: Partial<Tables[T][number]>): Promise<void> {
  await change((tables) => {
    const row = tables[table].find((r) => r.id === id);
    if (!row) throw new Error(`No ${table} row ${id}`);
    Object.assign(row, structuredClone(changed));
  });
}

/** Puts the sample data back. Tests use it. */
export async function resetData(): Promise<void> {
  shared.larkspurTables = createSampleData();
}
