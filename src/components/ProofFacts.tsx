import type { ProofFact } from "@/lib/proof";

/** The proof of one finding: what this bill is compared with, side by side. */
export function ProofFacts({ facts }: { facts: ProofFact[] }) {
  return (
    <dl className="proof">
      {facts.map(({ label, note, isThisBill }) => <div key={label}><dt>{label}</dt><dd className={isThisBill && "found"}>{note}</dd></div>)}
    </dl>
  );
}
