"use client";

import { Plus, Send, Trash2 } from "lucide-react";
import { useState } from "react";
import { dollars, lineCode } from "@/lib/money";
import type { CostLine, LineKind } from "@/lib/types";

type Row = { id: number; label: string; kind: LineKind; quantity: string; price: string; fixedCode?: string };
type CostFormProps = {
  start: CostLine[];
  /** On an invoice the agreed lines keep their names, so they can be compared with the estimate. */
  areNamesFixed?: boolean;
  button: string;
  isSending: boolean;
  onSend: (lines: CostLine[]) => void;
};

const KINDS: Record<LineKind, string> = { labor: "Labor", part: "Part", fee: "Fee" };
const cents = (row: Row) => Math.round(Number(row.quantity) * Math.round(Number(row.price) * 100)) || 0;

export function CostForm({ start, areNamesFixed, button, isSending, onSend }: CostFormProps) {
  const [rows, setRows] = useState<Row[]>(start.map((line, id) => ({
    id, label: line.label, kind: line.kind, quantity: String(line.quantity), price: line.unitCents ? String(line.unitCents / 100) : "", fixedCode: areNamesFixed ? line.code : undefined,
  })));
  const change = (id: number, part: Partial<Row>) => setRows(rows.map((row) => (row.id === id ? { ...row, ...part } : row)));
  const add = () => setRows([...rows, { id: Math.max(-1, ...rows.map((r) => r.id)) + 1, label: "", kind: "part", quantity: "1", price: "" }]);
  const submit = () => onSend(rows.map((row) => ({
    code: row.fixedCode ?? lineCode(row.label), label: row.label.trim(), kind: row.kind, quantity: Number(row.quantity), unitCents: Math.round(Number(row.price) * 100),
  })));

  return (
    <form className="stack" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <div className="cost-rows">
        <div className="cost-row" aria-hidden="true"><span>Line</span><span>Kind</span><span>Hours or pieces</span><span>Price each, $</span><span /></div>
        {rows.map((row) => (
          <div className="cost-row" key={row.id}>
            <input className="input" aria-label="Line" value={row.label} readOnly={!!row.fixedCode} placeholder="Part or work" required minLength={2} maxLength={80} onChange={(e) => change(row.id, { label: e.target.value })} />
            <select className="input" aria-label="Kind" value={row.kind} disabled={!!row.fixedCode} onChange={(e) => change(row.id, { kind: e.target.value as LineKind })}>
              {Object.entries(KINDS).map(([kind, name]) => <option key={kind} value={kind}>{name}</option>)}
            </select>
            <label><small className="narrow-only">Hours or pieces</small><input className="input num" aria-label="Hours or pieces" type="number" min="0.25" step="0.25" value={row.quantity} required onChange={(e) => change(row.id, { quantity: e.target.value })} /></label>
            <label><small className="narrow-only">Price each, $</small><input className="input num" aria-label="Price each in dollars" type="number" min="0" step="0.01" value={row.price} placeholder="0" required onChange={(e) => change(row.id, { price: e.target.value })} /></label>
            <button type="button" className="button" aria-label={`Remove ${row.label || "line"}`} disabled={rows.length === 1} onClick={() => setRows(rows.filter((r) => r.id !== row.id))}><Trash2 /></button>
          </div>
        ))}
      </div>
      <div className="cost-total">
        <button type="button" className="button" onClick={add}><Plus /> Add a line</button>
        <p>Total <strong>{dollars(rows.reduce((sum, row) => sum + cents(row), 0))}</strong></p>
      </div>
      <button className="button button-main" disabled={isSending}><Send /> {button}</button>
    </form>
  );
}
