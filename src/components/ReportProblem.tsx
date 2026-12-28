"use client";

import { MessageSquarePlus, Plus } from "lucide-react";
import { useState } from "react";
import { RequestForm } from "./RequestForm";
import { Tile } from "./ui";

/** On the tenant's page. The new request appears beside it as soon as it is sent. */
export function ReportProblem({ sampleMessage, isFirst, acceptsPhotos }: { sampleMessage: string; isFirst: boolean; acceptsPhotos: boolean }) {
  const [isSent, setIsSent] = useState(false);
  if (isSent) {
    return (
      <Tile icon={MessageSquarePlus} title="We have it" isMain className="public-task">
        <p>Your request is on this page now, with the time work must start.</p>
        <button className="button" onClick={() => setIsSent(false)}><Plus /> Report another</button>
      </Tile>
    );
  }
  return (
    <Tile icon={MessageSquarePlus} title={isFirst ? "Report a problem" : "Something else broken?"} isMain className="public-task">
      <RequestForm acceptsPhotos={acceptsPhotos} sampleMessage={sampleMessage} onDone={() => setIsSent(true)} />
    </Tile>
  );
}
