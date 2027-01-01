import { ArrowRight, Clock, Droplets, Flame, Hammer, KeyRound, Refrigerator, ShieldAlert, ShieldCheck, Zap, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { Figure, Figures, PageHead, Tile } from "@/components/ui";
import { TRADES, type Trade } from "@/lib/catalog";
import { dayOf, daysBetween, formatDate, formatSpan, now } from "@/lib/clock";
import { dollars } from "@/lib/money";
import { requirePage } from "@/lib/session";
import { listVendors, type VendorRow } from "@/lib/views/manager";
import "./vendors.css";

const TRADE_ICON: Record<Trade, LucideIcon> = { plumbing: Droplets, heating: Flame, electrical: Zap, appliance: Refrigerator, locks: KeyRound, general: Hammer };

const mayGo = ({ insurance }: VendorRow) => insurance !== "ended";
/** Who may be sent comes first, and among them the quickest. */
const byChoice = (a: VendorRow, b: VendorRow) =>
  Number(mayGo(b)) - Number(mayGo(a)) || (a.averageResponseHours ?? Infinity) - (b.averageResponseHours ?? Infinity);
const speedOf = ({ averageResponseHours: hours }: VendorRow) => (hours === null ? "No jobs yet" : formatSpan(hours));

/** Answers: who do we send for each kind of work, and who cannot go at all? */
export default async function VendorsPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams;
  await requirePage("manager", "/vendors", { id });
  const vendors = (await listVendors()).sort(byChoice);
  const barred = vendors.filter((vendor) => !mayGo(vendor));
  const chosen = vendors.find((vendor) => vendor.id === id) ?? barred[0] ?? vendors[0];
  const trades = (Object.keys(TRADES) as Trade[]).filter((trade) => vendors.some((vendor) => vendor.trades.includes(trade)));

  if (!chosen) return <PageHead title="No vendors yet" note="The first one shows up here with its trade, its insurance and how fast it starts." />;

  const slowest = Math.max(1, ...vendors.map((vendor) => vendor.averageResponseHours ?? 0));
  const quickest = vendors.find((vendor) => vendor.averageResponseHours !== null);

  return (
    <>
      <PageHead title={headline(barred)} note="Who to send first for each kind of work." />
      <Figures>
        <Figure title="Ready to go" value={vendors.length - barred.length}>of {vendors.length} vendors</Figure>
        {quickest && <Figure title="Quickest start" value={speedOf(quickest)}>{quickest.name}</Figure>}
        <Figure title="Finished this month" value={vendors.reduce((sum, vendor) => sum + vendor.jobsThisMonth, 0)}>{vendors.reduce((sum, vendor) => sum + vendor.openJobs, 0)} still open</Figure>
      </Figures>
      <div className="tiles crew">
        <Tile icon={Clock} title="From the report to the start of work">
          <ul className="speeds">
            {trades.map((trade) => <TradeRow key={trade} trade={trade} vendors={vendors.filter((vendor) => vendor.trades.includes(trade))} chosen={chosen} slowest={slowest} />)}
          </ul>
        </Tile>
        <VendorCard vendor={chosen} />
      </div>
    </>
  );
}

function headline(barred: VendorRow[]) {
  if (barred.length === 0) return "Every vendor can be sent";
  return barred.length === 1 ? `${barred[0].name} cannot be sent` : `${barred.length} vendors cannot be sent`;
}

type TradeRowProps = { trade: Trade; vendors: VendorRow[]; chosen: VendorRow; /** The hours that fill the whole row. */ slowest: number };

/** One kind of work: a bar for everyone who does it, the first choice on top. */
function TradeRow({ trade, vendors, chosen, slowest }: TradeRowProps) {
  const Icon = TRADE_ICON[trade];
  return (
    <li>
      <h3><Icon /> {TRADES[trade]}</h3>
      <div>
        {vendors.map((vendor, at) => (
          <Link key={vendor.id} href={`/vendors?id=${vendor.id}`} scroll={false} aria-current={vendor === chosen || undefined} data-first={at === 0 || undefined} data-out={!mayGo(vendor) || undefined}>
            <span>{vendor.name}</span>
            <i style={{ width: `${((vendor.averageResponseHours ?? 0) / slowest) * 100}%` }} />
            <b>{mayGo(vendor) ? speedOf(vendor) : "Not insured"}</b>
          </Link>
        ))}
      </div>
    </li>
  );
}

function VendorCard({ vendor }: { vendor: VendorRow }) {
  const { name, trades, buildings, openJobs, lateJobs, jobsThisMonth, questionedCents, insuredUntil, insurance } = vendor;
  const daysLeft = daysBetween(dayOf(now()), insuredUntil);
  return (
    <Tile icon={insurance === "ended" ? ShieldAlert : ShieldCheck} title={name} isMain className="crew-vendor">
      <p>{trades.map((trade) => TRADES[trade]).join(", ")}, {buildings} {buildings === 1 ? "building" : "buildings"}</p>
      <strong>{speedOf(vendor)}</strong>
      <p>from the report to the start, on average</p>
      <dl className="facts">
        <div className={insurance === "ended" ? "red" : undefined}>
          <dt>Insurance</dt>
          <dd>{insurance === "ended" ? `ended ${formatDate(insuredUntil)}` : `until ${formatDate(insuredUntil)}`}{insurance === "ends soon" && `, ${daysLeft} days left`}</dd>
        </div>
        <div><dt>Open jobs</dt><dd>{openJobs || "none"}</dd></div>
        <div><dt>This month</dt><dd>{jobsThisMonth || "none"} finished</dd></div>
        <div><dt>Began late</dt><dd>{lateJobs ? `${lateJobs} ${lateJobs === 1 ? "job" : "jobs"}` : "never"}</dd></div>
        <div><dt>Held back</dt><dd>{questionedCents > 0 ? dollars(questionedCents) : "nothing"}</dd></div>
      </dl>
      <Link className="button" href={`/orders?show=done&q=${encodeURIComponent(name)}`}>See the finished jobs <ArrowRight /></Link>
    </Tile>
  );
}
