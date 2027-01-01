# Larkspur Property

[![Checks](https://github.com/FuadMdv/larkspur-property/actions/workflows/checks.yml/badge.svg)](https://github.com/FuadMdv/larkspur-property/actions/workflows/checks.yml)

A maintenance desk for a property manager with 600 apartments in 14 buildings. A tenant's message becomes a work order
with a deadline, a vendor and a price check before work starts. When the invoice arrives, it is laid against the agreed
estimate and the past repairs of the same thing. Larkspur and everyone in it are made up.

Next.js 16, React 19, TypeScript, Zod, Vitest. Data lives in memory, or in one Postgres
row for the public demo. The manager's own tables with row level security are ready and tested.

![Three figures, the repair bills of the year, a bill to check, and what must start today](docs/home.png)

## Screens

| Screen | What it does |
| --- | --- |
| `/` Today | Three figures, the repair bills by month with the part held back, and the repairs that must start today. Beside the chart the bill to check: a wrong amount is struck out, the right one stands next to it with the reason, and accepting a line redoes the sum |
| `/orders` | Open work as a board, from needing a vendor to work started. Filters offer only what is in the list. Finished work shows how much of its time each job used |
| `/orders/W-1194` | One order. Without a vendor: everyone who does this work on one clock, up to the deadline, by how soon they usually start. With one: the time left as a line and the estimate. Below, the tenant's words next to the facts read from them |
| `/invoices` | One bill with the dates or prices that prove each finding. The manager lets a finding go, holds the bill or approves it, with a written reason. Another tab holds the year of bills with the part that was not paid |
| `/repeats` | Things that keep breaking: the money spent on repairs against the price of a new one |
| `/warranties` | The next 30 days as a calendar of last days: what to have checked while someone else still pays |
| `/vendors` | Who to send first for each trade, and one vendor with its insurance, open and late jobs and money held |
| `/owners` | The buildings of each owner with December spend against the budget, and the estimates that wait for a yes |
| `/tenant` | The tenant's phone page: what happens next, and a form that reads a message and asks to check the facts |
| `/owner` | The owner approves or declines an estimate above the limit |
| `/job/<signed link>` | The vendor books a visit, sends an estimate, starts, finishes and invoices. No account |

## Run it

```
npm install
npm run dev        # http://localhost:3000
npm test           # rules, invoice check, work flow, database rights
npm run eval       # AI reading on recorded answers
npm run typecheck && npm run lint && npm run build
```

No keys are needed. `.env.example` lists the optional ones. In the demo "today" is always December 15, 2026.

## Routes for the manager

| Route | Answer |
| --- | --- |
| `GET /api/invoices`, `GET /api/invoices/:id` | Invoices with their check, compared prices, duplicates, repair chain and warranties |
| `POST /api/invoices` | Types in a paper bill: `{ orderId, number, lines }` |
| `POST /api/invoices/:id` | `{ action: "approve" or "hold", letGo: [finding kinds], accepted: [line codes], note }` |
| `GET /api/repeats` | Chains of repeat repairs, closest to the price of a new one first |
| `GET /api/warranties?days=30` | How many warranties run now and which of them end soon |

## The rules

- **Urgency** is a table in `src/lib/triage.ts`. No heat is an emergency from October to April and routine in July.
  Emergencies must start in 4 hours, urgent work in 24 hours, the rest in 5 days.
- **Vendor**: right trade, right building, valid insurance, free capacity, an after-hours line when needed. A vendor whose
  warranty still covers the repair comes first.
- **Owner's limit**: an estimate at the limit goes ahead, one cent above it waits. The vendor never sees the limit.
- **Invoice check** (`src/lib/invoice-check.ts`) puts everything below into one sum. Each finding shows its evidence and its
  dollars, and a dollar questioned twice is counted once.
  - *Above the approved estimate*, as a net figure.
  - *Usual price* (`price-check.ts`): each line against what earlier paid jobs cost: same item, same part, same time of day. More
    than 15% above the median is questioned. With fewer than 4 such jobs it says there is not enough history. The vendor's rate
    card is checked as well, to the cent, unless the owner accepted the price.
  - *Billed twice* (`duplicates.ts`): the same invoice number, or a second bill for the same job.
  - *Repeat repair* (`repeats.ts`): the same thing again within 60 days, with the money spent so far and the price of a new one.
  - *Warranty* (`warranties.ts`): the vendor's own work, another vendor's work, or the maker of the appliance. Money that someone
    else owes is a claim against them, not a cut from this invoice.
- **A written reason** is needed to approve anything questioned, even when the questioned money is held back. Only a plain overrun
  that is cut to the estimate goes through without one. The server checks it, and the database refuses such a row without it.

## How the AI is kept honest

Claude (`claude-opus-5-6`) does one thing: it reads a tenant's message in any language and picks the item and the problem from
our lists. Its answer has no field for urgency, price, vendor or date, and an answer with extra fields is thrown away. Words
such as "smells like gas" are also searched for in the raw text, so a wrong reading cannot hide a danger. Missing facts
become questions with our own wording. A person checks the form before anything is saved.

Without a key, the form shows one saved example, and any other text goes through a plain word search. The page says which.

The 8 evals run on **recorded answers written by hand**. They prove what the code does with good, bad and hostile answers. They do not measure
the model. `npm run eval -- --live` asks Claude eleven messages, needs a key, and writes accuracy, time and cost to `evals/RESULTS.md`.
It has not been run yet.

## For an office: its own tables and accounts

The demo needs no sign-in, and a visitor can look at it as a sample person of each side. With `COMPANY_DATABASE_URL` set, the
switch between people is gone: everybody signs in with an email and a password, "today" is the real day, and everything is
kept in the tables of `supabase/migrations`. Any Postgres works; on a plain one the setup adds the few parts of Supabase the
tables expect.

```
export COMPANY_DATABASE_URL=postgres://...
npm run db:setup -- --example     # tables, example people and their records, moved to this week
npm run account -- maya@larkspur.example "Maya Lindholm"
npm run build && npm start
```

Leave out `-- --example` for an empty office, and add a role after the name to create the first person.

- Passwords are saved as scrypt hashes, session tokens as SHA-256 hashes. A session lasts 12 hours, and a new password ends all of them.
- After five wrong passwords the account waits 15 minutes. Whoever knows an email can cause that wait on purpose.
- There is no screen for accounts and no "forgot password": both go through `npm run account`.
- One change is saved at a time, and a page reads all the tables. That fits one office, not a chain of them.
- `tests/company.test.ts` runs in memory with PGlite, and in GitHub Actions on a Postgres 17 server with an ordinary user.
- No real company has worked on it yet.
- Owners and tenants have accounts too: `npm run account -- elena@home.example "Elena Ortiz" tenant <id in tenants>`. Everybody sees their own side only.
- Set `APP_SECRET`, or the links of vendors stop working with every build.
- There is no screen for buildings, owners, tenants and vendors. They are added with SQL.

## The public demo

On a host with several servers the demo needs one Postgres database, or each server would show its own data.

1. Run `supabase/migrations/0004_public_demo.sql` in the database. The demo needs no other table.
2. Set `DATABASE_URL` on the host, and `ANTHROPIC_API_KEY` for live answers. Without `APP_SECRET` vendor links and sign-ins last until
   the next release.

The whole state is one row (`src/lib/shared-state.ts`), and it starts over every day at 8:00 UTC and with every release. One change is
saved at a time. That is enough for a demo. A real customer gets the tables described above.

All visitors together get `AI_CALLS_PER_DAY` calls to Claude, 40 by default (`src/lib/claude-limit.ts`). After that the app works as it
does without a key.

The public demo takes no photos, because every visitor would see them.

## Limits

- Nothing is sent. "Ask the owner" puts the question on the owner's page; the vendor link has to be copied.
- "Approve" records a decision. It does not pay anyone.
- The price, repeat and warranty checks compare apartment, item and line names. Two names for one part will not match.
- January to November in the chart of the year are stored totals (`src/lib/seed/months.ts`). Only December is counted from its bills.
- After a partial payment we do not know which line was cut, so those invoices teach the price check nothing.
