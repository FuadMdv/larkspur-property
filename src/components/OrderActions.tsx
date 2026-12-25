"use client";

import { Ban, Check, Copy, ExternalLink, Send, UserCheck } from "lucide-react";
import { useState } from "react";
import { dollars, lineCents } from "@/lib/money";
import type { OrderDetail } from "@/lib/views/manager";
import { useSend } from "./use-send";

type ActionProps = { detail: OrderDetail; onDone?: () => void };

/** Vendors of the trade, best first, each with the reason. The ones who cannot take the job stay visible. */
export function VendorPicker({ detail, onDone }: ActionProps) {
  const { send, isSending, error } = useSend(`/api/orders/${detail.order.id}`);
  const others = detail.vendorChoices.filter((v) => v.vendorId !== detail.order.vendorId);
  const best = others.find((v) => v.canTake)?.vendorId;
  const assign = async (vendorId: string) => {
    if (await send({ action: "assign", vendorId })) onDone?.();
  };
  return (
    <>
      <ul className="choices">
        {others.map((vendor) => (
          <li key={vendor.vendorId}>
            <div>
              <b className={vendor.canTake ? undefined : "quiet"}>{vendor.name}</b>
              <small>{vendor.reason}</small>
            </div>
            {vendor.canTake && (
              <button className={vendor.vendorId === best && !detail.order.vendorId ? "button button-main" : "button"} disabled={isSending} onClick={() => assign(vendor.vendorId)}>
                <UserCheck /> Assign
              </button>
            )}
          </li>
        ))}
      </ul>
      {error && <p className="red" role="alert">{error}</p>}
    </>
  );
}

export function EstimateLines({ detail, onDone }: ActionProps) {
  const { send, isSending, error } = useSend(`/api/orders/${detail.order.id}`);
  const { estimate, limitCents, ownerName, row } = detail;
  if (!estimate) return <p className="quiet">No estimate yet.</p>;
  return (
    <>
      <table className="lines">
        <tbody>
          {estimate.lines.map((line) => <tr key={line.code}><td>{line.label}</td><td className="num">{dollars(lineCents(line))}</td></tr>)}
        </tbody>
        <tfoot>
          <tr><td>Total</td><td className="num">{dollars(row.estimateCents ?? 0)}</td></tr>
          <tr><td>Starts without asking up to</td><td className="num">{dollars(limitCents)}</td></tr>
        </tfoot>
      </table>
      {estimate.status === "waiting_owner" && !estimate.ownerAskedAt && (
        <button className="button button-main" disabled={isSending} onClick={async () => { if (await send({ action: "ask_owner" })) onDone?.(); }}><Send /> Ask {ownerName}</button>
      )}
      {estimate.status === "waiting_owner" && estimate.ownerAskedAt && <p>{ownerName} has been asked and has not answered yet.</p>}
      {estimate.status === "declined" && <p className="red">{ownerName} declined this estimate. Assign another vendor or close the order.</p>}
      {estimate.status === "approved" && <p className="quiet">{estimate.decidedBy === "owner" ? `Approved by ${ownerName}.` : "Approved by the rule."}{detail.order.tenantCaused && " The cost is billed back to the tenant."}</p>}
      {error && <p className="red" role="alert">{error}</p>}
    </>
  );
}

export function VendorLinkButtons({ href }: { href: string }) {
  const [isCopied, setIsCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(new URL(href, location.origin).href);
    setIsCopied(true);
  };
  return (
    <div className="actions">
      <button className="button" onClick={copy}>{isCopied ? <Check /> : <Copy />} {isCopied ? "Copied" : "Copy vendor link"}</button>
      <a className="button" href={href}><ExternalLink /> Open it</a>
    </div>
  );
}

/** Rare steps, kept at the end of the order page. */
export function OtherSteps({ detail }: ActionProps) {
  const { send, isSending, error } = useSend(`/api/orders/${detail.order.id}`);
  const [reason, setReason] = useState("");
  const { tenantCaused } = detail.order;
  return (
    <div className="stack">
      <label className="check">
        <input type="checkbox" checked={tenantCaused} disabled={isSending} onChange={(e) => send({ action: "tenant_caused", value: e.target.checked })} />
        Damage by the tenant, bill the cost back
      </label>
      {!detail.order.startedAt && (
        <form className="inline-form" onSubmit={(e) => { e.preventDefault(); void send({ action: "close", reason }); }}>
          <input className="input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason, such as: fixed by the tenant" aria-label="Reason for closing" required minLength={3} maxLength={140} />
          <button className="button" disabled={isSending}><Ban /> Close without work</button>
        </form>
      )}
      {error && <p className="red" role="alert">{error}</p>}
    </div>
  );
}
