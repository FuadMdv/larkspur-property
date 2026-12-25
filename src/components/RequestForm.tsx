"use client";

import { ArrowRight, Camera, FileText, Pencil, Send } from "lucide-react";
import { useState } from "react";
import type { Question, Reading } from "@/lib/ai/reading";
import type { ReadBy } from "@/lib/ai/read-message";
import { itemName, ITEMS, PROBLEMS, problemName, SAFETY_NOTES, type Problem } from "@/lib/catalog";
import { useSend } from "./use-send";

type Tenant = { id: string; name: string; place: string };
type RequestFormProps = {
  /** Off in the public demo, where strangers would see the photo. */
  acceptsPhotos: boolean;
  /** Given when the manager types in a call, a text or an email for someone else. */
  tenants?: Tenant[];
  sampleMessage: string;
  onDone: (orderId: string) => void;
};
type ReadAnswer = { reading: Reading; readBy: ReadBy; questions: Question[] };

const READ_BY: Record<ReadBy, string> = {
  ai: "Read by AI. Check the facts below.",
  "saved example": "A saved example of an AI reading. Check the facts below.",
  "word search": "Read by a simple word search. Check the facts below.",
};

/** Two steps: the message in the person's own words, then the facts to check. Missing facts are asked for. */
export function RequestForm({ acceptsPhotos, tenants, sampleMessage, onDone }: RequestFormProps) {
  const [message, setMessage] = useState("");
  const [photo, setPhoto] = useState<{ name: string; data: string } | null>(null);
  const [answer, setAnswer] = useState<ReadAnswer | null>(null);
  const reader = useSend("/api/requests/read");

  if (answer) return <CheckFacts {...{ answer, message, tenants, onDone }} photo={photo?.data ?? null} onBack={() => setAnswer(null)} />;

  const addPhoto = (file: File | undefined) => {
    if (!file) return setPhoto(null);
    const file64 = new FileReader();
    file64.onload = () => setPhoto({ name: file.name, data: String(file64.result) });
    file64.readAsDataURL(file);
  };

  return (
    <form className="stack" onSubmit={async (e) => { e.preventDefault(); setAnswer(await reader.send<ReadAnswer>({ message })); }}>
      <label className="field">
        {tenants && "Message or notes from the call"}
        <textarea aria-label={tenants ? undefined : "What is wrong?"} className="input" rows={5} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Write it in your own words, in any language" required minLength={5} maxLength={2000} />
      </label>
      <div className="actions">
        {acceptsPhotos && <label className="button file"><Camera /> {photo ? "Change photo" : "Add photo"}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => addPhoto(e.target.files?.[0])} /></label>}
        <button type="button" className="button" onClick={() => setMessage(sampleMessage)}><FileText /> Use a sample</button>
      </div>
      {photo && <small>{photo.name}</small>}
      {reader.error && <p className="red" role="alert">{reader.error}</p>}
      <button className="button button-main" disabled={reader.isSending}><ArrowRight /> {reader.isSending ? "Reading" : "Next"}</button>
    </form>
  );
}

type CheckFactsProps = { answer: ReadAnswer; message: string; photo: string | null; tenants?: Tenant[]; onBack: () => void; onDone: (orderId: string) => void };

function CheckFacts({ answer: { reading, readBy, questions }, message, photo, tenants, onBack, onDone }: CheckFactsProps) {
  const [problem, setProblem] = useState<Problem | "">(reading.problem ?? "");
  const { send, isSending, error } = useSend("/api/requests");
  /** A missing fact is asked as a question, a known one is shown under its short name. */
  const label = (field: Question["field"], name: string) => {
    const question = questions.find((q) => q.field === field);
    return question ? <span className="red">{question.text}</span> : name;
  };

  const submit = async (form: FormData) => {
    const text = (name: string) => String(form.get(name) ?? "").trim();
    const saved = await send<{ id: string }>({
      message, photo, problem, item: text("item"), summary: text("summary"), location: text("location"), mayEnter: text("mayEnter") === "yes", pets: text("pets") || null,
      ...(tenants && { tenantId: text("tenantId"), source: text("source") }),
    });
    if (saved) onDone(saved.id);
  };

  return (
    <form className="stack" onSubmit={(e) => { e.preventDefault(); void submit(new FormData(e.currentTarget)); }}>
      <div className="message-read"><blockquote>{message}</blockquote><small>{READ_BY[readBy]}</small></div>
      {tenants && (
        <div className="field-pair">
          <label className="field">Apartment
            <select className="input" name="tenantId" required defaultValue=""><option value="" disabled>Choose</option>{tenants.map((t) => <option key={t.id} value={t.id}>{t.place}, {t.name}</option>)}</select>
          </label>
          <label className="field">Came in by
            <select className="input" name="source" defaultValue="Phone"><option>Phone</option><option>Text</option><option>Email</option></select>
          </label>
        </div>
      )}
      <label className="field">In short<textarea className="input" rows={2} name="summary" defaultValue={reading.summary} required minLength={3} maxLength={140} /></label>
      <div className="field-pair">
        <label className="field">{label("item", "What")}
          <select className="input" name="item" required defaultValue={reading.item ?? ""}><option value="" disabled>Choose</option>{ITEMS.map((id) => <option key={id} value={id}>{itemName(id)}</option>)}</select>
        </label>
        <label className="field">{label("location", "Where")}<input className="input" name="location" defaultValue={reading.location ?? ""} required minLength={2} maxLength={60} /></label>
      </div>
      <label className="field">{label("problem", "Problem")}
        <select className="input" value={problem} onChange={(e) => setProblem(e.target.value as Problem)} required><option value="" disabled>Choose</option>{PROBLEMS.map((id) => <option key={id} value={id}>{problemName(id)}</option>)}</select>
      </label>
      {problem && SAFETY_NOTES[problem] && <p className="red" role="alert">{SAFETY_NOTES[problem]}</p>}
      <label className="field">Pets<input className="input" name="pets" defaultValue={reading.pets ?? ""} placeholder="None" maxLength={80} /></label>
      <fieldset className="field">
        <legend>{label("mayEnter", "Can we come in if nobody is home?")}</legend>
        <label className="check"><input type="radio" name="mayEnter" value="yes" required defaultChecked={reading.mayEnter === true} /> Yes</label>
        <label className="check"><input type="radio" name="mayEnter" value="no" defaultChecked={reading.mayEnter === false} /> No, call first</label>
      </fieldset>
      {error && <p className="red" role="alert">{error}</p>}
      <div className="actions">
        <button className="button button-main" disabled={isSending}><Send /> {tenants ? "Create work order" : "Send"}</button>
        <button type="button" className="button" onClick={onBack}><Pencil /> Change the message</button>
      </div>
    </form>
  );
}
