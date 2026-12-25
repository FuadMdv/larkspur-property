import Link from "next/link";
import { FinishedWork } from "@/components/FinishedWork";
import { OrderFilters } from "@/components/OrderFilters";
import { Queue } from "@/components/Queue";
import { PageHead } from "@/components/ui";
import { requirePage } from "@/lib/session";
import { listOrders, listPlaces, type OrderFilter } from "@/lib/views/manager";

const FIELDS = ["building", "trade", "urgency", "show", "q"] as const;
const PAGE = 20;

/** Answers: which job runs out of time first? Finished work shows how much of its time each job took. */
export default async function OrdersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  await requirePage("manager", "/orders", query);
  const filter: OrderFilter = Object.fromEntries(FIELDS.flatMap((field) => (typeof query[field] === "string" ? [[field, query[field]]] : [])));
  const [orders, all, { buildings }] = await Promise.all([listOrders(filter), listOrders({ show: filter.show }), listPlaces()]);
  const isDone = filter.show === "done";
  const waiting = orders.filter((o) => o.needsYou).length;
  const openNote = `${orders.length} open, the nearest deadline first.${waiting ? ` ${waiting} ${waiting === 1 ? "needs" : "need"} you.` : ""}`;
  const shown = Math.max(PAGE, Number(query.shown) || 0);
  const more = new URLSearchParams({ ...filter, shown: String(shown + PAGE) });

  return (
    <>
      <PageHead title="Work orders" note={orders.length > 0 && (isDone ? `${orders.length} finished, the newest first.` : openNote)}>
        {/* Only what is in the list can be chosen, so no single choice leads to an empty page. */}
        <OrderFilters filter={filter} buildings={buildings.filter((b) => all.some((o) => o.buildingId === b.id))} trades={new Set(all.map((o) => o.trade))} urgencies={new Set(all.map((o) => o.urgency))} />
      </PageHead>
      {filter.q && <p className="search-note">Results for &ldquo;{filter.q}&rdquo;.</p>}
      {orders.length === 0 ? <p className="card empty">No work order fits these choices. <Link href={isDone ? "/orders?show=done" : "/orders"}>Show all</Link></p> : isDone ? <FinishedWork orders={orders.slice(0, shown)} /> : <Queue orders={orders} />}
      {isDone && shown < orders.length && <Link className="button more-rows" href={`/orders?${more}`} scroll={false}>Show {Math.min(PAGE, orders.length - shown)} more</Link>}
    </>
  );
}
