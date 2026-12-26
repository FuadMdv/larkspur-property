"use client";

import { ChartLine } from "lucide-react";
import { useState } from "react";
import { monthName } from "@/lib/clock";
import { dollars } from "@/lib/money";
import type { MonthTotal } from "@/lib/types";

type Point = { x: number; y: number };

const STEP_CENTS = 500_000;

/** What vendors billed each month of the year, and in green the part we did not pay. A press on a month shows its sums. */
export function CostChart({ months }: { months: MonthTotal[] }) {
  // The current month is not over, so the last full one is open first.
  const [chosen, setChosen] = useState(Math.max(0, months.length - 2));
  const scale = Math.ceil(Math.max(...months.map((m) => m.billedCents)) / STEP_CENTS) * STEP_CENTS;
  const steps = Array.from({ length: scale / STEP_CENTS + 1 }, (_, n) => n * STEP_CENTS);
  const x = (at: number) => ((at + 0.5) / months.length) * 100;
  const y = (cents: number) => (1 - cents / scale) * 100;
  const pointsOf = (key: "billedCents" | "heldCents") => months.map((month, at) => ({ x: x(at), y: y(month[key]) }));
  const { id, billedCents, heldCents } = months[chosen];
  const isOver = chosen < months.length - 1;

  return (
    <section className="card costs">
      <header className="card-head">
        <h2><ChartLine />Repair bills this year</h2>
        <ul><li><i />Billed</li><li><i data-held />Held back</li></ul>
      </header>
      <p className="costs-total"><strong>{dollars(Math.round(months.reduce((sum, m) => sum + m.billedCents, 0) / 100) * 100)}</strong>billed by vendors</p>
      <div className="plot">
        {steps.map((cents) => <span key={cents} className="plot-step" style={{ top: `${y(cents)}%` }}>{cents ? `$${cents / 100_000}k` : "$0"}</span>)}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <Line points={pointsOf("billedCents")} />
          <Line points={pointsOf("heldCents")} isHeld />
        </svg>
        <div className="plot-months">
          {months.map((month, at) => (
            <button key={month.id} aria-pressed={at === chosen} aria-label={`${monthName(month.id)}: ${dollars(month.billedCents)} billed, ${dollars(month.heldCents)} held back`} onClick={() => setChosen(at)}><span>{monthName(month.id)[0]}<span className="wide-only">{monthName(month.id).slice(1, 3)}</span></span></button>
          ))}
        </div>
        <i className="plot-point" style={{ left: `${x(chosen)}%`, top: `${y(billedCents)}%` }} />
        <i className="plot-point" data-held style={{ left: `${x(chosen)}%`, top: `${y(heldCents)}%` }} />
        <p className="plot-tip" role="status" data-left={chosen > months.length / 2 || undefined} style={{ left: `${x(chosen)}%` }}>
          <b>{monthName(id)}{!isOver && " so far"}</b>
          <span>Billed<b>{dollars(billedCents)}</b></span>
          <span>Held back<b>{dollars(heldCents)}</b></span>
        </p>
      </div>
    </section>
  );
}

/** The current month is not over, so its part of the line is dashed. */
function Line({ points, isHeld }: { points: Point[]; isHeld?: boolean }) {
  const path = points.map(({ x, y }, at) => `${at ? "L" : "M"}${x},${y}`);
  const [lastFull, now] = points.slice(-2);
  return (
    <g data-held={isHeld}>
      <path className="plot-area" d={`${path.join("")}L${points.at(-1)!.x},100L${points[0].x},100Z`} />
      <path className="plot-line" d={path.slice(0, -1).join("")} />
      {now && <path className="plot-line" strokeDasharray="5 5" d={`M${lastFull.x},${lastFull.y}L${now.x},${now.y}`} />}
    </g>
  );
}
