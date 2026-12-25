"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { RequestForm } from "./RequestForm";

/** On the tenant's page. The new request appears beside it as soon as it is sent. */
export function ReportProblem({ sampleMessage, isFirst, acceptsPhotos }: { sampleMessage: string; isFirst: boolean; acceptsPhotos: boolean }) {
  const [isSent, setIsSent] = useState(false);
  if (isSent) {
    return (
      <section className="card public-task">
        <h2>We have it</h2>
        <p>Your request is on this page now, with the time work must start.</p>
        <button className="button" onClick={() => setIsSent(false)}><Plus /> Report another</button>
      </section>
    );
  }
  return (
    <section className="card public-task">
      <h2>{isFirst ? "Report a problem" : "Something else broken?"}</h2>
      <RequestForm acceptsPhotos={acceptsPhotos} sampleMessage={sampleMessage} onDone={() => setIsSent(true)} />
    </section>
  );
}
