import Link from "next/link";
import { TradeIcon } from "@/components/TradeIcon";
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
  const slowest = Math.max(1, ...vendors.map((v) => v.averageResponseHours ?? 0));

  return (
    <>
      <PageHead title="How fast each vendor starts" />
      <section className="card">
        <table className="table vendors">
          <thead><tr><th>Vendor</th><th>From the report to the start, on average</th><th className="num wide-only">Late</th><th className="num wide-only">Insured until</th><th className="num wide-only">Open jobs</th></tr></thead>
          <tbody>{vendors.map((vendor) => <VendorLine key={vendor.id} vendor={vendor} slowest={slowest} />)}</tbody>
        </table>
      </section>
    </>
  );
}

function VendorLine({ vendor, slowest }: { vendor: VendorRow; slowest: number }) {
  const { averageResponseHours: average, insurance } = vendor;
  return (
    <tr>
      <td>
        <div className="with-trade">
          <TradeIcon trade={vendor.trades[0]} />
          <div>
            <Link href={`/orders?show=done&q=${encodeURIComponent(vendor.name)}`}>{vendor.name}</Link>
            <small>{vendor.trades.map((trade) => TRADES[trade]).join(", ")}{vendor.questionedCents > 0 && <>, <span className="saved">{dollars(vendor.questionedCents)} held</span></>}</small>
            <small className="narrow-only">Insured until <span className={insurance === "ended" ? "red" : undefined}>{formatDate(vendor.insuredUntil)}</span>, {vendor.openJobs} open, {vendor.lateJobs} late</small>
          </div>
        </div>
      </td>
      <td><div className="vendor-average"><div className="bar" aria-hidden="true"><i style={{ width: `${((average ?? 0) / slowest) * 100}%` }} /></div><span>{average === null ? "No jobs yet" : formatSpan(average)}</span></div></td>
      <td className={vendor.lateJobs ? "num wide-only red" : "num wide-only"}>{vendor.lateJobs}</td>
      <td className={insurance === "ended" ? "num wide-only red" : "num wide-only"}>{formatDate(vendor.insuredUntil)}{insurance !== "valid" && <small>{insurance === "ended" ? "Ended" : "Ends soon"}</small>}</td>
      <td className="num wide-only">{vendor.openJobs}<small>{vendor.jobsThisMonth} done in Dec</small></td>
    </tr>
  );
}
