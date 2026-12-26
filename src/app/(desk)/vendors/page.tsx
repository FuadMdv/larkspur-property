import Link from "next/link";
import { Photo } from "@/components/Photo";
import { PageHead } from "@/components/ui";
import { TRADES } from "@/lib/catalog";
import { formatDate, formatSpan } from "@/lib/clock";
import { dollars } from "@/lib/money";
import { vendorPhoto } from "@/lib/photos";
import { requirePage } from "@/lib/session";
import { listVendors, type VendorRow } from "@/lib/views/manager";

const byAverage = (a: VendorRow, b: VendorRow) => (a.averageResponseHours ?? Infinity) - (b.averageResponseHours ?? Infinity);

/** Answers: who comes quickly, and can they be sent at all? */
export default async function VendorsPage() {
  await requirePage("manager", "/vendors");
  const vendors = (await listVendors()).sort(byAverage);

  return (
    <>
      <PageHead title="Vendors" note="The quickest first, from the report to the start of work." />
      <ul className="vendors">{vendors.map((vendor) => <li key={vendor.id}><VendorCard vendor={vendor} /></li>)}</ul>
    </>
  );
}

function VendorCard({ vendor }: { vendor: VendorRow }) {
  const { id, name, trades, averageResponseHours: average, openJobs, lateJobs, questionedCents } = vendor;
  return (
    <Link className="card vendor" href={`/orders?show=done&q=${encodeURIComponent(name)}`}>
      <Photo src={vendorPhoto(id)} width={150} height={210} />
      <div>
        <h2>{name}</h2>
        <small>{trades.map((trade) => TRADES[trade]).join(", ")}</small>
        <p className="vendor-speed"><strong>{average === null ? "New" : formatSpan(average)}</strong><small>{average === null ? "no jobs yet" : "to start"}</small></p>
        <p>{openJobs || "No"} open {openJobs === 1 ? "job" : "jobs"}{lateJobs > 0 && <span className="red">, {lateJobs} late</span>}{questionedCents > 0 && <span className="saved">, {dollars(questionedCents)} held</span>}</p>
        <Insurance vendor={vendor} />
      </div>
    </Link>
  );
}

function Insurance({ vendor: { insurance, insuredUntil } }: { vendor: VendorRow }) {
  if (insurance === "ended") return <p className="red">Insurance ended {formatDate(insuredUntil)}</p>;
  return <p className={insurance === "valid" ? "quiet" : undefined}>Insured until {formatDate(insuredUntil)}</p>;
}
