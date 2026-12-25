import { beforeEach, describe, expect, it } from "vitest";
import { resetData } from "@/lib/db";
import { proofsOf } from "@/lib/proof";
import { listInvoices } from "@/lib/views/manager";

beforeEach(resetData);

describe("the proof of a finding", () => {
  it("names this bill once, for every invoice in the sample", async () => {
    for (const { number, check, papers } of await listInvoices()) {
      for (const finding of check.findings.filter((f) => f.kind !== "over_estimate")) {
        const proofs = proofsOf(finding, papers);
        expect(proofs.length, `${number}, ${finding.kind}`).toBeGreaterThan(0);
        for (const facts of proofs) expect(facts.filter((fact) => fact.isThisBill)).toHaveLength(1);
      }
    }
  });

  it("shows a warranty from the repair to its last day, with the new failure inside", async () => {
    const invoice = (await listInvoices()).find((i) => i.number === "FH-2207")!;
    const finding = invoice.check.findings.find((f) => f.kind === "warranty")!;
    const [facts] = proofsOf(finding, invoice.papers);
    expect(facts.map((fact) => `${fact.label} ${fact.note}`)).toEqual(["Repaired Sep 22", "Broke again Dec 8", "Covered until Dec 21"]);
  });

  it("leaves an overrun to the lines of the bill, where agreed and asked stand side by side", async () => {
    const invoice = (await listInvoices()).find((i) => i.number === "CP-3391")!;
    expect(proofsOf(invoice.check.findings.find((f) => f.kind === "over_estimate")!, invoice.papers)).toEqual([]);
  });
});
