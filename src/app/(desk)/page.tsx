import { NewRequest } from "@/components/NewRequest";
import { BillsByMonth } from "@/components/today/BillsByMonth";
import { BillsToCheck } from "@/components/today/BillsToCheck";
import { DueToday } from "@/components/today/DueToday";
import { Figures } from "@/components/today/Figures";
import { SAVED_MESSAGE } from "@/lib/ai/saved";
import { dayOf, formatLongDay, now } from "@/lib/clock";
import { acceptsPhotos } from "@/lib/db";
import { requirePage } from "@/lib/session";
import { listInvoices, listMonthTotals, listOrders, listPlaces } from "@/lib/views/manager";
import { billsToDecide, currentMonth, deskFigures, dueToday } from "@/lib/views/today";

/** Answers: what has to start today, and which bill should not be paid as it came? */
export default async function TodayPage() {
  await requirePage("manager", "/");
  const [open, invoices, closedMonths, { tenants }] = await Promise.all([listOrders(), listInvoices(), listMonthTotals(), listPlaces()]);
  const bills = billsToDecide(invoices);
  const month = currentMonth(invoices);

  return (
    <div className="today">
      <header className="today-head">
        <div>
          <h1>{dueToday(open).length} repairs must start today</h1>
          <p>{formatLongDay(dayOf(now()))}</p>
        </div>
        <NewRequest tenants={tenants} sampleMessage={SAVED_MESSAGE} acceptsPhotos={acceptsPhotos()} />
      </header>
      <Figures figures={deskFigures(open, bills)} month={month} />
      <BillsByMonth months={[...closedMonths, month]} />
      <BillsToCheck bills={bills} />
      <DueToday orders={dueToday(open)} />
    </div>
  );
}
