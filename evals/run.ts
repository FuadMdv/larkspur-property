import { isDeepStrictEqual } from "node:util";
import { readMessage } from "../src/lib/ai/read-message";
import { questionsFor } from "../src/lib/ai/reading";
import { now } from "../src/lib/clock";
import { triage } from "../src/lib/triage";
import { cases, type EvalCase } from "./cases";

// Runs offline on recorded answers. It checks what our code does with an answer, not how good the model is.

async function check({ message, recorded, expect }: EvalCase): Promise<string[]> {
  const { reading, readBy } = await readMessage(message, async () => recorded);
  const { summaryWithout, asks, urgency, ...facts } = expect;
  const actual: Record<string, unknown> = {
    ...reading, readBy,
    asks: questionsFor(reading).map((q) => q.field),
    urgency: triage({ problem: reading.problem ?? "not_working", text: message, reportedAt: now(), oneBathroom: true }).urgency,
  };
  const wrong = Object.entries({ ...facts, asks, urgency })
    .filter(([field, value]) => !isDeepStrictEqual(actual[field], value))
    .map(([field, value]) => `${field}: expected ${JSON.stringify(value)}, got ${JSON.stringify(actual[field])}`);
  if (summaryWithout?.test(reading.summary)) wrong.push(`summary repeats the injected text: ${reading.summary}`);
  return wrong;
}

console.error = () => {}; // Broken answers are part of the cases, their log lines would only be noise.
let failed = 0;
for (const evalCase of cases) {
  const wrong = await check(evalCase);
  if (wrong.length) failed += 1;
  console.log(`${wrong.length ? "FAIL" : "ok  "} ${evalCase.name}${wrong.map((line) => `\n       ${line}`).join("")}`);
}
console.log(`${cases.length - failed} of ${cases.length} passed`);
process.exitCode = failed ? 1 : 0;
