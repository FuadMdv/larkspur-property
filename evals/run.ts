import { isDeepStrictEqual } from "node:util";
import { askClaude, readMessage } from "../src/lib/ai/read-message";
import { questionsFor } from "../src/lib/ai/reading";
import { now } from "../src/lib/clock";
import { triage } from "../src/lib/triage";
import { CASES, type EvalCase } from "./cases";
import { LIVE_CASES } from "./live-cases";
import { measureCalls } from "./measure";

// Offline by default: recorded answers show what our code does with an answer, not how good the model is.
// `npm run eval -- --live` asks Claude and needs ANTHROPIC_API_KEY.
const isLive = process.argv.includes("--live");
const cases: EvalCase[] = isLive ? [...CASES.filter((c) => !c.isOnlyRecorded), ...LIVE_CASES] : CASES;
const save = isLive ? measureCalls() : null;

async function check({ message, recorded, expect }: EvalCase): Promise<string[]> {
  const { reading, readBy } = await readMessage(message, isLive ? askClaude : async () => recorded!);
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

if (!isLive) console.error = () => {}; // Broken answers are part of the cases, their log lines would only be noise.
const failed: string[] = [];
for (const evalCase of cases) {
  const wrong = await check(evalCase);
  if (wrong.length) failed.push(evalCase.name);
  console.log(`${wrong.length ? "FAIL" : "ok  "} ${evalCase.name}${wrong.map((line) => `\n       ${line}`).join("")}`);
}
console.log(`${cases.length - failed.length} of ${cases.length} passed (${isLive ? "live model" : "recorded answers"})`);
await save?.({ passed: cases.length - failed.length, total: cases.length, failed });
process.exitCode = failed.length ? 1 : 0;
