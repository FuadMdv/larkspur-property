import { Building2, FileQuestion } from "lucide-react";
import { OwnerAnswer } from "@/components/OwnerAnswer";
import { PublicPage } from "@/components/PublicPage";
import { SpendBar } from "@/components/SpendBar";
import { Facts, Figure, Figures, PageHead, Tile } from "@/components/ui";
import { dayOf, formatWhen, greeting, monthName, now } from "@/lib/clock";
import { dollars } from "@/lib/money";
import { requirePage } from "@/lib/session";
import { ownerHome } from "@/lib/views/owner";

export default async function OwnerPage() {
  const session = await requirePage("owner", "/owner");
  const { name, contact, questions, buildings } = await ownerHome(session.personId);

  const month = monthName(dayOf(now()).slice(0, 7));
  const spentCents = buildings.reduce((sum, building) => sum + building.spentCents, 0);
  const budgetCents = buildings.reduce((sum, building) => sum + building.budgetCents, 0);

  return (
    <PublicPage signedInAs={session.name} who={`${contact}, ${name}`}>
      <PageHead title={`${greeting()}, ${contact.split(" ")[0]}`} note={questions.length ? questions.length === 1 ? "One repair waits for your answer." : `${questions.length} repairs wait for your answer.` : "Nothing waits for you."} />
      <Figures>
        <Figure title="Waits for you" value={dollars(questions.reduce((sum, q) => sum + q.totalCents, 0))}>{questions.length} {questions.length === 1 ? "repair" : "repairs"}</Figure>
        <Figure title={`Spent in ${month}`} value={dollars(spentCents)}>{budgetCents ? Math.round((spentCents / budgetCents) * 100) : 0}% of the budget</Figure>
        <Figure title={`Left for ${month}`} value={dollars(budgetCents - spentCents)}>{buildings.length} buildings</Figure>
      </Figures>
      <div className="tiles owner-page">
        {questions.map((q) => (
          <Tile key={q.estimateId} icon={FileQuestion} title={`${dollars(q.totalCents)} for ${q.place}`} isMain side={<small>Answer by {formatWhen(q.dueAt)}</small>}>
            <div className="tile-body owner-question">
              <div>
                <p>{q.summary}.</p>
                <Facts facts={[["Vendor", q.vendorName], ["Start", "as soon as you say yes"], ["Your limit", `${dollars(q.limitCents)} without asking`]]} />
              </div>
              <div>
                <table className="lines">
                  <tbody>{q.lines.map((line) => <tr key={line.label}><td>{line.label}</td><td className="num">{dollars(line.cents)}</td></tr>)}</tbody>
                  <tfoot><tr><td>Total</td><td className="num">{dollars(q.totalCents)}</td></tr></tfoot>
                </table>
                <OwnerAnswer estimateId={q.estimateId} />
              </div>
            </div>
          </Tile>
        ))}
        <Tile icon={Building2} title={`Your buildings in ${month}`}>
          <ul className="tile-body owner-buildings">
            {buildings.map((building) => (
              <li key={building.id}>
                <b>{building.name}</b>
                <SpendBar building={building} />
                <span className="num">{dollars(building.spentCents)} <span className="quiet">of {dollars(building.budgetCents)}</span></span>
              </li>
            ))}
          </ul>
        </Tile>
      </div>
    </PublicPage>
  );
}
