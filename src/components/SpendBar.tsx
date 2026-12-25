import { dollars } from "@/lib/money";
import type { BuildingSpend } from "@/lib/views/owner";

/** A building's budget as one line: spent, waiting for the owner, and what went over. */
export function SpendBar({ building: { spentCents, budgetCents, waitingCents } }: { building: BuildingSpend }) {
  const scaleCents = Math.max(budgetCents, spentCents + waitingCents);
  const part = (cents: number) => ({ width: `${(cents / scaleCents) * 100}%` });
  const overCents = Math.max(0, spentCents - budgetCents);
  return (
    <div className="bar" role="img" aria-label={`${dollars(spentCents)} of ${dollars(budgetCents)}${waitingCents ? `, ${dollars(waitingCents)} waits for an answer` : ""}`}>
      <i style={part(spentCents - overCents)} />
      {overCents > 0 && <i data-state="over" style={part(overCents)} />}
      {waitingCents > 0 && <i data-state="waiting" style={part(waitingCents)} />}
    </div>
  );
}
