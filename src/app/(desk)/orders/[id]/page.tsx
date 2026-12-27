import Link from "next/link";
import { notFound } from "next/navigation";
import { MessageSquareText, ReceiptText, Wrench } from "lucide-react";
import { DeadlineTrack } from "@/components/DeadlineTrack";
import { VendorLanes } from "@/components/VendorLanes";
import { EstimateLines, OtherSteps, VendorLinkButtons, VendorPicker } from "@/components/OrderActions";
import { Photo } from "@/components/Photo";
import { Facts, PageHead } from "@/components/ui";
import { problemName } from "@/lib/catalog";
import { formatWhen, hoursBetween, now } from "@/lib/clock";
import { DeskError } from "@/lib/errors";
import { isOpen } from "@/lib/progress";
import { requirePage } from "@/lib/session";
import { URGENCY_NAME } from "@/lib/triage";
import { getOrder, type OrderDetail } from "@/lib/views/manager";

/** Answers: will work start in time, and who does it? */
export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requirePage("manager", `/orders/${id}`);
  const detail = await getOrder(id).catch((error) => {
    if (error instanceof DeskError) notFound();
    throw error;
  });
  const { order, row, events, invoice, vendorChoices } = detail;
  const needsVendor = isOpen(order) && !order.startedAt && !order.vendorId && vendorChoices.length > 0;

  return (
    <>
      <PageHead title={order.summary} note={`${row.place}, ${detail.district}. ${row.statusName}.`}>
        {invoice && <Link className="button" href={`/invoices?id=${invoice.id}`}><ReceiptText />Invoice {invoice.number}</Link>}
        {detail.vendorLink && isOpen(order) && <VendorLinkButtons href={detail.vendorLink} />}
      </PageHead>

      <section className="card order-clock">
        <DeadlineTrack order={order} isFigureOnly={needsVendor} />
        {needsVendor && <VendorLanes orderId={order.id} choices={vendorChoices} passed={hoursBetween(order.reportedAt, now())} allowed={hoursBetween(order.reportedAt, order.dueAt)} dueText={formatWhen(order.dueAt)} />}
        <details>
          <summary>What happened, {events.length} steps</summary>
          <ol>{events.map((event) => <li key={event.id}><time>{formatWhen(event.at)}</time><span>{event.actor}</span><p>{event.text}</p></li>)}</ol>
        </details>
      </section>

      <div className="order-blocks">
        <MessageRead detail={detail} />
        <VendorBlock detail={detail} needsVendor={needsVendor} />
      </div>
    </>
  );
}

/** The tenant's own words next to the facts taken from them. The deadline comes from a rule, never from the reading. */
function MessageRead({ detail: { order, row, tenant, itemName } }: { detail: OrderDetail }) {
  const isFromTenant = order.source === "Tenant page";
  return (
    <section className="card order-message">
      <h2><MessageSquareText />{order.source === "Phone" ? `Notes from the call with ${tenant.name}` : `${tenant.name} wrote`}</h2>
      <blockquote>{order.message}</blockquote>
      <div className="order-reading">
        {row.photo && <Photo src={row.photo} alt={order.summary} width={250} height={210} />}
        <Facts facts={[
          ["Broken", itemName],
          ["Problem", problemName(order.problem)],
          ["Where", order.location ?? "Not named"],
          ["Entry", order.mayEnter ? "May enter if nobody is home" : "Call first"],
          ["Pets", order.pets ?? "None named"],
        ]} />
      </div>
      <p className="quiet">Read from the {order.source === "Phone" ? "notes" : "message"}, checked by {isFromTenant ? "the tenant" : "the manager"}. {URGENCY_NAME[order.urgency]} by our rule: {order.urgencyReason.charAt(0).toLowerCase() + order.urgencyReason.slice(1)}.</p>
    </section>
  );
}

function VendorBlock({ detail, needsVendor }: { detail: OrderDetail; needsVendor: boolean }) {
  const { order, row, warrantyNote } = detail;
  // The lanes above already ask who takes it.
  if (needsVendor) return <section className="card order-vendor"><h2><Wrench />Other steps</h2>{warrantyNote && <p>{warrantyNote}</p>}<OtherSteps detail={detail} /></section>;
  const canChangeVendor = isOpen(order) && !order.startedAt;
  return (
    <section className="card order-vendor">
      <h2><Wrench />{row.vendorName ?? "Who can take it"}</h2>
      {warrantyNote && <p>{warrantyNote}</p>}
      {order.vendorId ? <EstimateLines detail={detail} /> : canChangeVendor ? <VendorPicker detail={detail} /> : <p className="quiet">Done by our own staff, so there is no estimate and no invoice.</p>}
      {canChangeVendor && order.vendorId && <details><summary>Change the vendor</summary><VendorPicker detail={detail} /></details>}
      {isOpen(order) && <details><summary>Other steps</summary><OtherSteps detail={detail} /></details>}
    </section>
  );
}
