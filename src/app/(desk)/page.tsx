import { NewRequest } from "@/components/NewRequest";
import { BillsToCheck } from "@/components/today/BillsToCheck";
import { CostChart } from "@/components/today/CostChart";
import { Figures } from "@/components/today/Figures";
import { RepairList } from "@/components/today/RepairList";
import { SAVED_MESSAGE } from "@/lib/ai/saved";
import { dayOf, formatLongDay, now } from "@/lib/clock";
import { requirePage } from "@/lib/session";
import { listInvoices, listMonthTotals, listOrders, listPlaces } from "@/lib/views/manager";
import { billsToDecide, currentMonth } from "@/lib/views/today";
import { acceptsPhotos } from "@/lib/db";

/** Answers: what is open, what is late, and which bill should not be paid as it came? */
export default async function TodayPage() {
  await requirePage("manager", "/");
  const [open, invoices, closedMonths, { tenants }] = await Promise.all([listOrders(), listInvoices(), listMonthTotals(), listPlaces()]);
  const month = currentMonth(invoices);

  return (
    <div className="today">
      <header className="today-head">
        <div><h1>Good morning, Maya</h1><p>{formatLongDay(dayOf(now()))}</p></div>
        <NewRequest tenants={tenants} sampleMessage={SAVED_MESSAGE} acceptsPhotos={acceptsPhotos()} />
      </header>
      <Figures open={open} month={month} />
      <CostChart months={[...closedMonths, month]} />
      <BillsToCheck bills={billsToDecide(invoices)} />
      <RepairList orders={open} />
    </div>
  );
}
