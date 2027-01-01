"use client";

import { ReceiptText } from "lucide-react";
import { useState } from "react";
import { monthName } from "@/lib/clock";
import { smoothLine, type Point } from "@/lib/curve";
import { dollars } from "@/lib/money";
import type { MonthTotal } from "@/lib/types";

const WIDTH = 1200;
const HEIGHT = 200;
/** The band shows a difference, so the scale starts at the smallest month and not at zero. */
const ROOM = 18;

/** Two lines over the year: what vendors billed and what we pay. The band between them is the money held back. */
export function BillsOverview({ months }: { months: MonthTotal[] }) {
  const [pickedAt, setPickedAt] = useState(months.length - 1);
  const picked = months[pickedAt];
  const paidOf = ({ billedCents, heldCents }: MonthTotal) => billedCents - heldCents;

  const low = Math.min(...months.map(paidOf));
  const high = Math.max(...months.map((month) => month.billedCents));
  const xAt = (index: number) => ((index + 0.5) / months.length) * WIDTH;
  // On a company's first day every month is the same height.
  const yOf = (cents: number) => HEIGHT - ROOM - ((cents - low) / (high - low || 1)) * (HEIGHT - 2 * ROOM);
  // The lines run flat to both edges of the card.
  const lineOf = (centsOf: (month: MonthTotal) => number): Point[] => {
    const inner = months.map((month, index): Point => [xAt(index), yOf(centsOf(month))]);
    return [[0, inner[0][1]], ...inner, [WIDTH, inner.at(-1)![1]]];
  };
  const billed = smoothLine(lineOf((month) => month.billedCents));
  const paid = smoothLine(lineOf(paidOf));
  const paidBack = smoothLine(lineOf(paidOf).reverse()).replace("M", "L");

  const at = (index: number, cents: number) => ({ left: `${(xAt(index) / WIDTH) * 100}%`, top: `${(yOf(cents) / HEIGHT) * 100}%` });

  return (
    <section className="tile overview">
      <header>
        <i className="tile-icon"><ReceiptText /></i>
        <h2>Repair bills</h2>
        <ul><li>Billed</li><li data-line="paid">We pay</li><li data-line="held">Held back</li></ul>
      </header>
      <dl>
        <div><dt>Billed in {monthName(picked.id)}</dt><dd>{dollars(picked.billedCents)}</dd></div>
        <div><dt>We pay</dt><dd>{dollars(paidOf(picked))}</dd></div>
        <div><dt>Held back</dt><dd>{dollars(picked.heldCents)}</dd></div>
        <div><dt>Share held back</dt><dd>{picked.billedCents ? Math.round((picked.heldCents / picked.billedCents) * 100) : 0}%</dd></div>
      </dl>
      <div className="overview-plot">
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" aria-hidden="true">
          <clipPath id="picked-month"><rect x={xAt(pickedAt) - WIDTH / months.length / 2} width={WIDTH / months.length} height={HEIGHT} /></clipPath>
          <path className="band" d={`${billed} ${paidBack} Z`} />
          <path className="band" data-picked d={`${billed} ${paidBack} Z`} clipPath="url(#picked-month)" />
          <path className="line" d={billed} />
          <path className="line" data-line="paid" d={paid} />
        </svg>
        {months.map((month, index) => (
          <button
            key={month.id} aria-pressed={index === pickedAt} onClick={() => setPickedAt(index)} onMouseEnter={() => setPickedAt(index)}
            aria-label={`${monthName(month.id)}: ${dollars(month.billedCents)} billed, ${dollars(month.heldCents)} held back`}
          >
            {monthName(month.id).slice(0, 3)}
          </button>
        ))}
        <span className="dot" style={at(pickedAt, picked.billedCents)} />
        <span className="dot" data-line="paid" style={at(pickedAt, paidOf(picked))} />
      </div>
    </section>
  );
}
