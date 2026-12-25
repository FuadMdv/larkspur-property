import { totalCents } from "./money";
import type { Invoice } from "./types";

export type Duplicate = {
  invoiceId: string;
  number: string;
  orderId: string;
  receivedAt: string;
  cents: number;
  reason: "same_number" | "same_amount" | "same_job";
};

/** "CP-3380", "cp 3380" and "CP3380" are one number typed three ways. */
export const plainNumber = (number: string) => number.toUpperCase().replace(/[^A-Z0-9]/g, "");

const cameBefore = (a: Invoice, b: Invoice) => a.receivedAt < b.receivedAt || (a.receivedAt === b.receivedAt && a.id < b.id);

/** Earlier invoices of the same vendor that this one repeats. The first of two is never the duplicate. */
export function findDuplicates(invoice: Invoice, invoices: Invoice[]): Duplicate[] {
  const cents = totalCents(invoice.lines);
  return invoices
    .filter((other) => other.id !== invoice.id && other.vendorId === invoice.vendorId && cameBefore(other, invoice))
    .flatMap((other) => {
      const otherCents = totalCents(other.lines);
      const hasSameNumber = plainNumber(other.number) === plainNumber(invoice.number);
      if (!hasSameNumber && other.orderId !== invoice.orderId) return [];
      // One estimate covers one bill, so a second bill for the job is questioned even when the amount differs.
      const reason = hasSameNumber ? "same_number" : otherCents === cents ? "same_amount" : "same_job";
      return [{ invoiceId: other.id, number: other.number, orderId: other.orderId, receivedAt: other.receivedAt, cents: otherCents, reason } satisfies Duplicate];
    });
}
