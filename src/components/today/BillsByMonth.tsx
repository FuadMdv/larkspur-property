"use client";

import { useState } from "react";
import { monthName } from "@/lib/clock";
import { dollars } from "@/lib/money";
import type { MonthTotal } from "@/lib/types";

const STEP_CENTS = 500_000;
const TOP_CENTS = 4 * STEP_CENTS;
const STEPS = [4, 3, 2, 1, 0];
const share = (cents: number) => `${(cents / TOP_CENTS) * 100}%`;

/** What vendors billed in each month, the part we hold back on top. The picked month is lit and named. */
export function BillsByMonth({ months }: { months: MonthTotal[] }) {
  const [pickedId, setPickedId] = useState(months.at(-1)!.id);
  return (
    <section className="tile months">
      <header>
        <h2>Repair bills by month</h2>
        <ul><li>We pay</li><li data-held>Held back</li></ul>
      </header>
      <div className="month-plot">
        {STEPS.map((step) => <span key={step} className="month-step" style={{ bottom: share(step * STEP_CENTS) }}>{step ? `$${step * 5}k` : "$0"}</span>)}
        <div className="month-columns">
          {months.map(({ id, billedCents, heldCents }) => (
            <button key={id} aria-pressed={id === pickedId} aria-label={`${monthName(id)}: ${dollars(billedCents)} billed, ${dollars(heldCents)} held back`} onClick={() => setPickedId(id)} onMouseEnter={() => setPickedId(id)}>
              <span className="month-column" style={{ height: share(billedCents) }}>
                {id === pickedId && <span className="month-tip"><b>{dollars(billedCents)}</b>{dollars(heldCents)} held back</span>}
                <i data-held style={{ flexGrow: heldCents }} />
                <i style={{ flexGrow: billedCents - heldCents }} />
              </span>
              <small>{monthName(id).slice(0, 3)}</small>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
