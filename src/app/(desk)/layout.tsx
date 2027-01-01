import { Building2, HardHat, House, Landmark, ListChecks, ReceiptText, Repeat, ShieldCheck, Smartphone, UserRound, Wrench } from "lucide-react";
import { SignOut } from "@/components/sign-in/SignOut";
import { Person, Shell } from "@/components/Shell";
import { isDemo, requirePage } from "@/lib/session";
import { vendorLink } from "@/lib/vendor-link";
import { listInvoices, listOrders, waitingInvoices } from "@/lib/views/manager";

/** The manager's side. Each page checks the role itself; the layout only counts work for the menu. */
export default async function DeskLayout({ children }: { children: React.ReactNode }) {
  const manager = await requirePage("manager", "/");
  const [orders, invoices] = await Promise.all([listOrders(), listInvoices()]);
  return (
    <Shell
      company="Larkspur"
      mark={<Building2 />}
      groups={[
        { title: "Work", items: [
          { href: "/", label: "Today", tab: "Today", icon: <House /> },
          { href: "/orders", label: "Work orders", tab: "Orders", icon: <ListChecks />, count: orders.length },
          { href: "/invoices", label: "Invoices", tab: "Invoices", icon: <ReceiptText />, count: waitingInvoices(invoices).length },
          { href: "/repeats", label: "Repeat repairs", icon: <Repeat /> },
          { href: "/warranties", label: "Warranties", icon: <ShieldCheck /> },
        ] },
        { title: "People", items: [
          { href: "/vendors", label: "Vendors", tab: "Vendors", icon: <Wrench /> },
          { href: "/owners", label: "Owners", icon: <Landmark /> },
        ] },
      ]}
      otherSides={isDemo() ? [
        { href: "/tenant", label: "Tenant's phone", icon: <Smartphone /> },
        { href: "/owner", label: "Owner's page", icon: <UserRound /> },
        // The bathroom outlet: the vendor has booked a visit and still owes the estimate.
        { href: vendorLink("W-1188", "lodestar"), label: "Vendor's link", icon: <HardHat /> },
      ] : []}
      person={isDemo() ? <Person name={manager.name} role="Maintenance manager" /> : <SignOut name={manager.name} />}
      signOut={isDemo() ? null : <SignOut name={manager.name} />}
    >
      {children}
    </Shell>
  );
}
