import Link from "next/link";
import { InvoiceCheck } from "@/components/InvoiceCheck";
import { Photo } from "@/components/Photo";
import { CostChart } from "@/components/CostChart";
import { PageHead } from "@/components/ui";
import { dollars } from "@/lib/money";
import { requirePage } from "@/lib/session";
import type { MonthTotal } from "@/lib/types";
import { listInvoices, listMonthTotals, waitingInvoices, type InvoiceRow } from "@/lib/views/manager";
import { currentMonth } from "@/lib/views/today";

/** Answers: what exactly is wrong with this invoice, and what proves it? */
export default async function InvoicesPage({ searchParams }: { searchParams: Promise<{ id?: string; show?: string }> }) {
  const { id, show } = await searchParams;
  await requirePage("manager", "/invoices", { id, show });
  const all = await listInvoices();
  const waiting = waitingInvoices(all);
  const asked = all.find((invoice) => invoice.id === id);
  const isApproved = show === "approved" || asked?.status === "approved";
  const list = isApproved ? all.filter((i) => i.status === "approved") : waiting;
  const open = asked ?? list[0];

  if (show === "year") return <Year months={[...(await listMonthTotals()), currentMonth(all)]} />;
  return (
    <>
      <PageHead title="Invoices">
        <InvoiceTabs current={isApproved ? "approved" : "waiting"} />
      </PageHead>
      <div className="invoices">
        <ul className="invoice-list">
          {list.map((invoice) => (
            <li key={invoice.id}>
              <Link href={`/invoices?id=${invoice.id}`} aria-current={invoice.id === open?.id || undefined} scroll={false}>
                <Photo src={invoice.photo} width={52} height={52} />
                <b>{invoice.vendorName}</b><span>{dollars(invoice.check.invoicedCents)}</span>
                <small>{invoice.place}</small><InvoiceMark invoice={invoice} />
              </Link>
            </li>
          ))}
          {list.length === 0 && <li className="quiet">Every invoice is decided. New ones appear here when a vendor sends them.</li>}
        </ul>
        {/* A decided invoice is mounted again, so its choices do not carry over. */}
        {open && <InvoiceCheck key={open.id + open.status} invoice={open} />}
      </div>
    </>
  );
}

const TABS = { waiting: ["To decide", "/invoices"], approved: ["Approved", "/invoices?show=approved"], year: ["This year", "/invoices?show=year"] } as const;

function InvoiceTabs({ current }: { current: keyof typeof TABS }) {
  return (
    <nav className="segmented" aria-label="Which invoices">
      {Object.entries(TABS).map(([id, [name, href]]) => <Link key={id} href={href} aria-current={id === current || undefined}>{name}</Link>)}
    </nav>
  );
}

function Year({ months }: { months: MonthTotal[] }) {
  return (
    <>
      <PageHead title="Invoices"><InvoiceTabs current="year" /></PageHead>
      <CostChart months={months} />
    </>
  );
}

function InvoiceMark({ invoice: { status, check, approvedCents } }: { invoice: InvoiceRow }) {
  if (status === "approved") return approvedCents === check.invoicedCents ? null : <small>Approved {dollars(approvedCents ?? 0)}</small>;
  if (status === "held") return <small>On hold</small>;
  if (check.holdCents) return <small className="saved">Hold {dollars(check.holdCents)}</small>;
  if (check.claimCents) return <small className="saved">Claim {dollars(check.claimCents)}</small>;
  return <small>Clear</small>;
}
