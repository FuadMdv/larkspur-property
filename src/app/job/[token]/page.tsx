import Image from "next/image";
import { PublicPage } from "@/components/PublicPage";
import { Facts } from "@/components/ui";
import { VendorStep } from "@/components/VendorStep";
import { formatWindow } from "@/lib/clock";
import { DeskError } from "@/lib/errors";
import { readVendorToken } from "@/lib/vendor-link";
import { vendorJob } from "@/lib/views/vendor";

/** The token is checked before anything is read. A wrong one shows a sentence, not a stack trace. */
async function openJob(token: string) {
  try {
    const { orderId, vendorId } = readVendorToken(token);
    return { job: await vendorJob(orderId, vendorId) };
  } catch (error) {
    if (error instanceof DeskError) return { refusal: error.message };
    throw error;
  }
}

export default async function VendorJobPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { job, refusal } = await openJob(token);
  if (!job) return <PublicPage who="Vendor link"><h1>{refusal}</h1></PublicPage>;

  return (
    <PublicPage who={job.vendorName} credit={job.photo?.includes("unsplash") ? "Photo: Unsplash" : undefined}>
      <div className="job">
        <div>
          <p className="quiet">Job {job.orderId}</p>
          <h1>{job.summary}</h1>
          {job.photo && <Image className="photo" src={job.photo} alt={job.summary} width={900} height={560} unoptimized />}
          <blockquote>{job.message}</blockquote>
          <Facts facts={[
            ["Where", `${job.place}, ${job.address}`],
            ["Room", job.location ?? "Ask the tenant"],
            ["Tenant", job.tenantName],
            ["Entry", job.mayEnter ? "You may enter if nobody is home" : "Call first"],
            ["Pets", job.pets ?? "None named"],
            ["Start by", `${job.startBy}, ${job.urgency.toLowerCase()}`],
            ["Visit", job.visit ? formatWindow(job.visit.from, job.visit.to) : "Not booked"],
          ]} />
        </div>
        <VendorStep token={token} job={job} />
      </div>
    </PublicPage>
  );
}
