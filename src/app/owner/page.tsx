import { OwnerAnswer } from "@/components/OwnerAnswer";
import { Photo } from "@/components/Photo";
import { PublicPage } from "@/components/PublicPage";
import { SpendBar } from "@/components/SpendBar";
import { formatWhen } from "@/lib/clock";
import { dollars } from "@/lib/money";
import { buildingPhoto } from "@/lib/photos";
import { requirePage } from "@/lib/session";
import { ownerHome } from "@/lib/views/owner";

export default async function OwnerPage() {
  const { personId } = await requirePage("owner", "/owner");
  const { name, contact, questions, buildings } = await ownerHome(personId);

  return (
    <PublicPage who={`${contact}, ${name}`}>
      {questions.length === 0 && <h1>Nothing waits for you</h1>}
      {questions.map((q) => (
        <section key={q.estimateId} className="owner-question">
          <div>
            <h1>{dollars(q.totalCents)} for {q.place}</h1>
            <Photo src={q.photo} alt={q.place} width={560} height={300} isFirst />
            <p>{q.summary}. {q.vendorName} can start as soon as you say yes. The work should start by {formatWhen(q.dueAt)}.</p>
          </div>
          <div className="card public-task">
            <table className="lines">
              <tbody>{q.lines.map((line) => <tr key={line.label}><td>{line.label}</td><td className="num">{dollars(line.cents)}</td></tr>)}</tbody>
              <tfoot>
                <tr><td>Total</td><td className="num">{dollars(q.totalCents)}</td></tr>
                <tr><td>Your limit without asking</td><td className="num">{dollars(q.limitCents)}</td></tr>
              </tfoot>
            </table>
            <OwnerAnswer estimateId={q.estimateId} />
          </div>
        </section>
      ))}
      <section className="owner-buildings">
        <h2>Spent in December</h2>
        <ul>
          {buildings.map((building) => (
            <li key={building.id}>
              <span className="with-trade"><Photo src={buildingPhoto(building.id)} width={60} height={44} /><b>{building.name}</b></span>
              <SpendBar building={building} />
              <span className="num">{dollars(building.spentCents)} <span className="quiet">of {dollars(building.budgetCents)}</span></span>
            </li>
          ))}
        </ul>
      </section>
    </PublicPage>
  );
}
