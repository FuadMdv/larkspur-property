"use client";

import { useRouter } from "next/navigation";
import { TRADES } from "@/lib/catalog";
import { URGENCY_NAME } from "@/lib/triage";
import type { OrderFilter } from "@/lib/views/manager";

type OrderFiltersProps = { filter: OrderFilter; buildings: { id: string; name: string }[]; trades: Set<string>; urgencies: Set<string> };

/** The filter lives in the address, so a filtered list can be sent to a colleague. */
export function OrderFilters({ filter, buildings, trades, urgencies }: OrderFiltersProps) {
  const router = useRouter();
  const change = (field: keyof OrderFilter, value: string) => {
    const query = Object.entries({ ...filter, [field]: value }).filter((entry): entry is [string, string] => !!entry[1]);
    router.push(`/orders?${new URLSearchParams(query)}`);
  };
  const pick = (field: keyof OrderFilter, all: string, options: [string, string][]) => (
    <select className="input" aria-label={all} value={filter[field] ?? ""} onChange={(e) => change(field, e.target.value)}>
      <option value="">{all}</option>
      {options.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
    </select>
  );
  return (
    <>
      <div className="segmented">
        <button aria-pressed={filter.show !== "done"} onClick={() => router.push("/orders")}>Open</button>
        <button aria-pressed={filter.show === "done"} onClick={() => router.push("/orders?show=done")}>Done</button>
      </div>
      {pick("building", "All buildings", buildings.map((b) => [b.id, b.name]))}
      {pick("trade", "All trades", Object.entries(TRADES).filter(([id]) => trades.has(id)))}
      {pick("urgency", "Any urgency", Object.entries(URGENCY_NAME).filter(([id]) => urgencies.has(id)))}
    </>
  );
}
