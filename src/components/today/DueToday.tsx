import Link from "next/link";
import { startBy, visitTime } from "@/lib/timing";
import type { OrderRow } from "@/lib/views/manager";

/** The repairs whose work has to begin before the day ends. */
export function DueToday({ orders }: { orders: OrderRow[] }) {
  return (
    <section className="tile due">
      <header>
        <h2>Must start today</h2>
        <Link href="/orders">All repairs</Link>
      </header>
      <table>
        <thead><tr><th>Apartment</th><th>Problem</th><th>Vendor</th><th>Visit</th><th>Start by</th></tr></thead>
        <tbody>
          {orders.map((order) => (
            <tr key={order.id}>
              <td><Link href={`/orders/${order.id}`}>{order.place}</Link></td>
              <td>{order.summary}</td>
              <td>{order.vendorName ?? "No vendor"}</td>
              <td>{visitTime(order)?.replace("Today ", "") ?? "Not booked"}</td>
              <td className={order.isLate ? "red" : undefined}>{startBy(order).replace("Start by ", "")}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
