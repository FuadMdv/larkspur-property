import { History, Wrench } from "lucide-react";
import Image from "next/image";
import { PublicPage } from "@/components/PublicPage";
import { ReportProblem } from "@/components/ReportProblem";
import { PageHead, Tile } from "@/components/ui";
import { SAVED_MESSAGE } from "@/lib/ai/saved";
import { greeting } from "@/lib/clock";
import { requirePage } from "@/lib/session";
import { tenantHome, type TenantRequest } from "@/lib/views/tenant";
import { acceptsPhotos } from "@/lib/db";

export default async function TenantPage() {
  const session = await requirePage("tenant", "/tenant");
  const { firstName, place, requests } = await tenantHome(session.personId);
  const open = requests.filter((r) => r.isOpen);
  const earlier = requests.filter((r) => !r.isOpen);

  return (
    <PublicPage signedInAs={session.name} who={`${firstName}, ${place}`}>
      <PageHead title={`${greeting()}, ${firstName}`} note={open[0]?.headline ?? "Nothing is broken in your apartment."} />
      <div className="tiles tenant">
        <div className="tiles">
          {open.map((request) => <OpenRequest key={request.id} request={request} />)}
          {earlier.length > 0 && (
            <Tile icon={History} title="Earlier repairs">
              <ul className="tile-body tenant-earlier">{earlier.map((r) => <li key={r.id}><b>{r.summary}</b><small>{r.detail}</small></li>)}</ul>
            </Tile>
          )}
        </div>
        <ReportProblem sampleMessage={SAVED_MESSAGE} acceptsPhotos={acceptsPhotos()} isFirst={open.length === 0} />
      </div>
    </PublicPage>
  );
}

function OpenRequest({ request }: { request: TenantRequest }) {
  return (
    <Tile icon={Wrench} title={request.summary} side={<small>Reported {request.reported}</small>}>
      <div className="tile-body tenant-request">
        <strong>{request.headline}</strong>
        <p>{request.detail}</p>
        <ol className="steps">
          {request.steps.map((step, at) => <li key={step.label} data-done={step.isDone || undefined} data-now={(step.isDone && !request.steps[at + 1]?.isDone) || undefined}>{step.label}</li>)}
        </ol>
        {/* Only what the tenant took. A stock picture says nothing about this apartment. */}
        {request.photo && !request.photo.includes("unsplash") && <Image className="photo" src={request.photo} alt={request.summary} width={900} height={560} unoptimized />}
      </div>
    </Tile>
  );
}
