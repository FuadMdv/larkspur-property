import Link from "next/link";
import { PageHead } from "@/components/ui";
import { TRADES } from "@/lib/catalog";
import { formatDate, formatSpan } from "@/lib/clock";
import { dollars } from "@/lib/money";
import { requirePage } from "@/lib/session";
import { listVendors, type VendorRow } from "@/lib/views/manager";

const byAverage = (a: VendorRow, b: VendorRow) => (a.averageResponseHours ?? Infinity) - (b.averageResponseHours ?? Infinity);

/** Answers: who comes quickly, and can they be sent at all? */
export default async function VendorsPage() {
  await requirePage("manager", "/vendors");
  const vendors = (await listVendors()).sort(byAverage);
  const slowest = Math.max(...vendors.map((vendor) => vendor.averageResponseHours ?? 0));

  return (
    <>
      <PageHead title="Vendors" note="The quickest first, from the report to the start of work." />
      <section className="card vendors">
        <table className="table">
          <thead><tr><th>Vendor</th><th className="vendor-speed">Time to start</th><th className="wide-only">Open jobs</th><th className="wide-only">Held back</th><th>Insured until</th></tr></thead>
          <tbody>{vendors.map((vendor) => <VendorRowView key={vendor.id} vendor={vendor} slowest={slowest} />)}</tbody>
        </table>
      </section>
    </>
  );
}

function VendorRowView({ vendor, slowest }: { vendor: VendorRow; slowest: number }) {
  const { name, trades, averageResponseHours: average, openJobs, lateJobs, questionedCents, insurance, insuredUntil } = vendor;
  return (
    <tr>
      <td><Link href={`/orders?show=done&q=${encodeURIComponent(name)}`}>{name}</Link><small>{trades.map((trade) => TRADES[trade]).join(", ")}</small></td>
      <td className="vendor-speed">
        {average === null ? <span className="quiet">No jobs yet</span> : <div><i style={{ width: `${(average / slowest) * 100}%` }} /><b>{formatSpan(average)}</b></div>}
      </td>
      <td className="wide-only">{openJobs || <span className="quiet">None</span>}{lateJobs > 0 && <span className="red">, {lateJobs} late</span>}</td>
      <td className="wide-only">{questionedCents > 0 ? dollars(questionedCents) : <span className="quiet">None</span>}</td>
      <td className={insurance === "ended" ? "red" : undefined}>{insurance === "ended" && "Ended "}{formatDate(insuredUntil)}</td>
    </tr>
  );
}
