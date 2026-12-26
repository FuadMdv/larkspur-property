import { NewRequest } from "@/components/NewRequest";
import { BillsToCheck } from "@/components/today/BillsToCheck";
import { Buildings } from "@/components/today/Buildings";
import { SAVED_MESSAGE } from "@/lib/ai/saved";
import { dayOf, formatLongDay, now } from "@/lib/clock";
import { acceptsPhotos } from "@/lib/db";
import { requirePage } from "@/lib/session";
import { listInvoices, listOrders, listPlaces } from "@/lib/views/manager";
import { billsToDecide, currentMonth, listHomeBuildings } from "@/lib/views/today";

/** Answers: which building needs me now, and which bill should not be paid as it came? */
export default async function TodayPage() {
  await requirePage("manager", "/");
  const [open, invoices, { tenants }] = await Promise.all([listOrders(), listInvoices(), listPlaces()]);
  const late = open.filter((order) => order.isLate && !order.startedAt).length;

  return (
    <div className="today">
      <header className="today-head">
        <div>
          <h1>Good morning, Maya</h1>
          <p>{formatLongDay(dayOf(now()))}. {open.length} open repairs, {late ? <b className="red">{late} late to start</b> : "none late"}.</p>
        </div>
        <NewRequest tenants={tenants} sampleMessage={SAVED_MESSAGE} acceptsPhotos={acceptsPhotos()} />
      </header>
      <Buildings buildings={await listHomeBuildings(open, invoices)} month={currentMonth(invoices)} />
      <BillsToCheck bills={billsToDecide(invoices)} />
    </div>
  );
}
