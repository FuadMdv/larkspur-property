import { NewRequest } from "@/components/NewRequest";
import { BillsOverview } from "@/components/today/BillsOverview";
import { BillsToCheck } from "@/components/today/BillsToCheck";
import { DayFigures } from "@/components/today/DayFigures";
import { OpenRepairs } from "@/components/today/OpenRepairs";
import { SAVED_MESSAGE } from "@/lib/ai/saved";
import { dayOf, formatLongDay, now } from "@/lib/clock";
import { acceptsPhotos } from "@/lib/db";
import { requirePage } from "@/lib/session";
import { listInvoices, listMonthTotals, listOrders, listPlaces } from "@/lib/views/manager";
import { billsToDecide, currentMonth, deskFigures, dueToday, openByTrade } from "@/lib/views/today";

/** Answers: what has to start today, and which bill should not be paid as it came? */
export default async function TodayPage() {
  await requirePage("manager", "/");
  const [open, invoices, closedMonths, { tenants }] = await Promise.all([listOrders(), listInvoices(), listMonthTotals(), listPlaces()]);
  const bills = billsToDecide(invoices);
  const months = [...closedMonths, currentMonth(invoices)];

  return (
    <div className="today">
      <header className="today-head">
        <div>
          <h1>Good morning, Maya</h1>
          <p>{formatLongDay(dayOf(now()))}. {dueToday(open).length} repairs must start today.</p>
        </div>
        <NewRequest tenants={tenants} sampleMessage={SAVED_MESSAGE} acceptsPhotos={acceptsPhotos()} />
      </header>
      <DayFigures figures={deskFigures(open, bills, months)} />
      <BillsOverview months={months} />
      <OpenRepairs trades={openByTrade(open)} due={dueToday(open)} />
      <BillsToCheck bills={bills} />
    </div>
  );
}
