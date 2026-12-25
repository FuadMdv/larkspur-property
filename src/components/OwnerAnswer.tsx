"use client";

import { Check, X } from "lucide-react";
import { useSend } from "./use-send";

export function OwnerAnswer({ estimateId }: { estimateId: string }) {
  const { send, isSending, error } = useSend(`/api/estimates/${estimateId}`);
  return (
    <>
      <div className="actions">
        <button className="button button-main" disabled={isSending} onClick={() => send({ approve: true })}><Check /> Approve</button>
        <button className="button" disabled={isSending} onClick={() => send({ approve: false })}><X /> Decline</button>
      </div>
      {error && <p className="red" role="alert">{error}</p>}
    </>
  );
}
