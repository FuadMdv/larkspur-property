import type { CostLine } from "./types";

// Money is whole cents everywhere. Hours can be a fraction, so a line is rounded once, here.
export const lineCents = (line: CostLine) => Math.round(line.quantity * line.unitCents);
export const totalCents = (lines: CostLine[]) => lines.reduce((sum, line) => sum + lineCents(line), 0);

/** "$1,840" or "$96.50" */
export function dollars(cents: number) {
  const digits = cents % 100 === 0 ? 0 : 2;
  return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/** "Zone valve" becomes "zone-valve", so the same part is recognized on another paper months later. */
export const lineCode = (label: string) => label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
