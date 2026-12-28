import Link from "next/link";
import { FinishedWork } from "@/components/FinishedWork";
import { OrderFilters } from "@/components/OrderFilters";
import { Board } from "@/components/Board";
import { Figure, Figures, PageHead } from "@/components/ui";
import { requirePage } from "@/lib/session";
import { listOrders, listPlaces, type OrderFilter, type OrderRow } from "@/lib/views/manager";

const FIELDS = ["building", "trade", "urgency", "show", "q"] as const;
const PAGE = 20;

/** Answers: which job runs out of time first? Finished work shows how much of its time each job took. */
export default async function OrdersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  await requirePage("manager", "/orders", query);
  const filter: OrderFilter = Object.fromEntries(FIELDS.flatMap((field) => (typeof query[field] === "string" ? [[field, query[field]]] : [])));
  const [orders, all, { buildings }] = await Promise.all([listOrders(filter), listOrders({ show: filter.show }), listPlaces()]);
  const isDone = filter.show === "done";
  const count = (test: (order: OrderRow) => unknown) => orders.filter(test).length;
  const shown = Math.max(PAGE, Number(query.shown) || 0);
  const more = new URLSearchParams({ ...filter, shown: String(shown + PAGE) });

  return (
    <>
      <PageHead title="Work orders" note={isDone ? "Finished work, the newest first." : "Every repair by what it waits for."}>
        {/* Only what is in the list can be chosen, so no single choice leads to an empty page. */}
        <OrderFilters filter={filter} buildings={buildings.filter((b) => all.some((o) => o.buildingId === b.id))} trades={new Set(all.map((o) => o.trade))} urgencies={new Set(all.map((o) => o.urgency))} />
      </PageHead>
      {orders.length > 0 && (isDone ? (
        <Figures>
          <Figure title="Finished" value={orders.length} />
          <Figure title="Began in time" value={count((o) => !o.isLate)}>{Math.round((count((o) => !o.isLate) / orders.length) * 100)}%</Figure>
          <Figure title="Began late" value={count((o) => o.isLate)} />
        </Figures>
      ) : (
        <Figures>
          <Figure title="Open" value={orders.length}>{count((o) => o.startedAt)} started</Figure>
          <Figure title="Need you" value={count((o) => o.needsYou)}>no vendor yet</Figure>
          <Figure title="Late" value={count((o) => !o.startedAt && (o.isLate || o.willBeLate))} isUrgent>past the deadline</Figure>
        </Figures>
      ))}
      {filter.q && <p className="search-note">Results for &ldquo;{filter.q}&rdquo;.</p>}
      {orders.length === 0 ? <p className="tile empty">No work order fits these choices. <Link href={isDone ? "/orders?show=done" : "/orders"}>Show all</Link></p> : isDone ? <FinishedWork orders={orders.slice(0, shown)} /> : <Board orders={orders} />}
      {isDone && shown < orders.length && <Link className="button more-rows" href={`/orders?${more}`} scroll={false}>Show {Math.min(PAGE, orders.length - shown)} more</Link>}
    </>
  );
}
