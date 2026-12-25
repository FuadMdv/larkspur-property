"use client";

import { ChevronLeft, ChevronRight, CircleCheck, ReceiptText } from "lucide-react";
import { useState } from "react";
import type { InvoiceRow } from "@/lib/views/manager";
import { BillCheck } from "./BillCheck";

/** The bills that wait for a decision, one at a time. */
export function BillsToCheck({ bills }: { bills: InvoiceRow[] }) {
  const [position, setPosition] = useState(0);
  const [lastDecision, setLastDecision] = useState<string | null>(null);
  // A decided bill leaves the list, and the next one moves into its place.
  const at = Math.min(position, bills.length - 1);
  const bill = bills[at];

  const turn = (step: number) => {
    setPosition((at + step + bills.length) % bills.length);
    setLastDecision(null);
  };

  return (
    <section className="card bills">
      <header className="card-head">
        <h2 role="status">{lastDecision ? <><CircleCheck />{lastDecision}</> : <><ReceiptText />Bill to check</>}</h2>
        {bills.length > 1 && (
          <nav aria-label="Other bills">
            <button aria-label="Previous bill" onClick={() => turn(-1)}><ChevronLeft /></button>
            <span>{at + 1} of {bills.length}</span>
            <button aria-label="Next bill" onClick={() => turn(1)}><ChevronRight /></button>
          </nav>
        )}
      </header>
      {bill ? <BillCheck key={bill.id} invoice={bill} onDecided={(what) => { setPosition(at); setLastDecision(what); }} /> : <p className="quiet">Every bill is decided.</p>}
    </section>
  );
}
