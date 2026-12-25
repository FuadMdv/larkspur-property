import Image from "next/image";
import { PublicPage } from "@/components/PublicPage";
import { ReportProblem } from "@/components/ReportProblem";
import { SAVED_MESSAGE } from "@/lib/ai/saved";
import { requirePage } from "@/lib/session";
import { tenantHome, type TenantRequest } from "@/lib/views/tenant";
import { acceptsPhotos } from "@/lib/db";

export default async function TenantPage() {
  const { personId } = await requirePage("tenant", "/tenant");
  const { firstName, place, requests } = await tenantHome(personId);
  const open = requests.filter((r) => r.isOpen);
  const earlier = requests.filter((r) => !r.isOpen);

  return (
    <PublicPage who={`${firstName}, ${place}`} credit={requests.some((r) => r.photo?.includes("unsplash")) ? "Photo: Unsplash" : undefined}>
      <div className="tenant">
        <div>
          {open.map((request, i) => <OpenRequest key={request.id} request={request} isFirst={i === 0} />)}
          {open.length === 0 && <h1>Nothing is broken</h1>}
          {earlier.length > 0 && (
            <section className="tenant-earlier">
              <h2>Earlier</h2>
              {earlier.map((r) => <p key={r.id}><b>{r.summary}</b><small>{r.detail}</small></p>)}
            </section>
          )}
        </div>
        <ReportProblem sampleMessage={SAVED_MESSAGE} acceptsPhotos={acceptsPhotos()} isFirst={open.length === 0} />
      </div>
    </PublicPage>
  );
}

function OpenRequest({ request, isFirst }: { request: TenantRequest; isFirst: boolean }) {
  const Heading = isFirst ? "h1" : "h2";
  return (
    <section className="tenant-request">
      <Heading>{request.headline}</Heading>
      <p>{request.detail}</p>
      <ol className="steps">
        {request.steps.map((step) => <li key={step.label} data-done={step.isDone || undefined}>{step.label}</li>)}
      </ol>
      {request.photo && <Image className="photo" src={request.photo} alt={request.summary} width={900} height={560} unoptimized />}
      <p><b>{request.summary}</b><small>Reported {request.reported}</small></p>
    </section>
  );
}
