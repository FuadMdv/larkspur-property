import { formatDate, formatWhen, formatWindow, dayOf } from "../clock";
import { readAll } from "../db";
import { currentEstimate, find, placeName } from "../facts";
import { isOpen, statusOf } from "../progress";
import type { WorkOrder } from "../types";

export type TenantStep = { label: string; isDone: boolean };
/** No prices, no limits and no word about the owner: a tenant only needs to know what happens next. */
export type TenantRequest = { id: string; summary: string; reported: string; headline: string; detail: string; photo: string | null; steps: TenantStep[]; isOpen: boolean };

function describe(order: WorkOrder, status: ReturnType<typeof statusOf>, vendorName: string | null): { headline: string; detail: string } {
  const visit = order.visit ? `${vendorName} comes ${formatWindow(order.visit.from, order.visit.to)}` : "";
  switch (status) {
    case "done": return { headline: "Fixed", detail: `${vendorName} finished on ${formatDate(dayOf(order.finishedAt!))}` };
    case "closed": return { headline: "Closed", detail: order.closedReason! };
    case "working": return { headline: `${vendorName} is working on it`, detail: `Started ${formatWhen(order.startedAt!)}` };
    case "needs_vendor": return { headline: "We are choosing who comes", detail: `Work starts by ${formatWhen(order.dueAt)}` };
    case "waiting_vendor": return { headline: `${vendorName} is picking a time`, detail: `Work starts by ${formatWhen(order.dueAt)}` };
    case "waiting_owner":
    case "owner_declined": return { headline: "We are agreeing on the work", detail: visit ? `The visit may move. For now ${visit}` : `Work starts by ${formatWhen(order.dueAt)}` };
    default: return { headline: visit, detail: order.mayEnter ? "They may come in if you are not home" : "Please be at home" };
  }
}

export async function tenantHome(tenantId: string) {
  const data = await readAll();
  const tenant = find(data.tenants, tenantId, "apartment");
  const requests = data.orders.filter((o) => o.tenantId === tenantId).sort((a, b) => b.reportedAt.localeCompare(a.reportedAt)).map((order): TenantRequest => {
    const status = statusOf(order, currentEstimate(data, order.id));
    const vendor = data.vendors.find((v) => v.id === order.vendorId);
    return {
      id: order.id, summary: order.summary, reported: formatWhen(order.reportedAt), ...describe(order, status, vendor?.name ?? null), isOpen: isOpen(order), photo: order.photo,
      steps: [
        { label: "Reported", isDone: true },
        { label: "Visit booked", isDone: !!order.visit },
        { label: "Work started", isDone: !!order.startedAt },
        { label: "Fixed", isDone: !!order.finishedAt },
      ],
    };
  });
  return { firstName: tenant.name.split(" ")[0], place: placeName(find(data.buildings, tenant.buildingId, "building"), tenant.unit), requests };
}
export type TenantHome = Awaited<ReturnType<typeof tenantHome>>;
