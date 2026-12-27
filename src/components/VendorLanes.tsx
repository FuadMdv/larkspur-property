"use client";

import { UserCheck } from "lucide-react";
import type { CSSProperties } from "react";
import type { VendorChoice } from "@/lib/assign";
import { formatSpan } from "@/lib/clock";
import { useSend } from "./use-send";

type VendorLanesProps = { orderId: string; choices: VendorChoice[]; /** Hours from the report to now and to the deadline. */ passed: number; allowed: number; dueText: string };

const place = (share: number) => `${(Math.min(1, share) * 100).toFixed(2)}%`;

/** Everyone who does this kind of work, each on the same clock: who usually starts before the deadline? */
export function VendorLanes({ orderId, choices, passed, allowed, dueText }: VendorLanesProps) {
  const { send, isSending, error } = useSend(`/api/orders/${orderId}`);
  const whole = Math.max(allowed, passed, ...choices.map(({ startsInHours }) => startsInHours ?? 0)) * 1.06;
  const best = choices.find(({ canTake }) => canTake)?.vendorId;

  return (
    <div className="lanes" style={{ "--due": place(allowed / whole) } as CSSProperties}>
      <ul>
        {choices.map(({ vendorId, name, canTake, reason, openJobs, startsInHours }, i) => {
          const isLate = startsInHours !== null && startsInHours > allowed;
          return (
            <li key={vendorId} data-out={canTake ? undefined : true} data-late={isLate || undefined} style={{ "--turn": i } as CSSProperties}>
              <div><b>{name}</b><small>{canTake ? `${openJobs} open ${openJobs === 1 ? "job" : "jobs"}` : reason}</small></div>
              <span className="lane">
                {i === 0 && <small>Start by {dueText}</small>}
                {canTake && startsInHours !== null && (
                  // A short bar has its words next to it, so its length stays true.
                  <i style={{ width: place(Math.max(startsInHours, passed) / whole) }} data-short={startsInHours / whole < 0.4 || undefined}><span>Usually starts in {formatSpan(startsInHours)}</span></i>
                )}
              </span>
              {canTake && <button className={vendorId === best ? "button button-main" : "button"} title={reason} disabled={isSending} onClick={() => send({ action: "assign", vendorId })}><UserCheck /> Assign</button>}
            </li>
          );
        })}
      </ul>
      {error && <p className="red" role="alert">{error}</p>}
    </div>
  );
}
